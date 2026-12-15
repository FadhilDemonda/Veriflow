import { google, type drive_v3 } from "googleapis";
import { Readable } from "stream";
import {
  buildDriveFileName,
  extractDriveFileIdFromUrl,
  parseAttachments,
} from "@/lib/upload-validation";

export class DriveConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DriveConfigError";
  }
}

interface DriveConfig {
  email: string;
  privateKey: string;
  folderId: string;
}

const DRIVE_FOLDER_MIME = "application/vnd.google-apps.folder";

let cachedDriveKey = "";
let cachedDriveApi: drive_v3.Drive | null = null;
let cachedRequestFolderRootKey = "";
let cachedRequestFolderId = "";

function getDriveConfig(): DriveConfig {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() ?? "";
  const rawKey = process.env.GOOGLE_PRIVATE_KEY ?? "";
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID?.trim() ?? "";

  if (!email || !rawKey.trim() || !folderId) {
    throw new DriveConfigError(
      "Google Shared Drive belum dikonfigurasi (GOOGLE_DRIVE_FOLDER_ID / Service Account belum lengkap)."
    );
  }

  return {
    email,
    privateKey: rawKey.replace(/\\n/g, "\n"),
    folderId,
  };
}

function getDriveApi(config: DriveConfig): drive_v3.Drive {
  const cacheKey = `${config.email}::${config.privateKey}`;
  if (cachedDriveApi && cachedDriveKey === cacheKey) {
    return cachedDriveApi;
  }

  const auth = new google.auth.JWT({
    email: config.email,
    key: config.privateKey,
    scopes: ["https://www.googleapis.com/auth/drive"],
  });

  cachedDriveKey = cacheKey;
  cachedDriveApi = google.drive({ version: "v3", auth });
  return cachedDriveApi;
}

async function findOrCreateSubfolder(
  drive: drive_v3.Drive,
  parentId: string,
  folderName: string
): Promise<string> {
  const escaped = folderName.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  const existing = await drive.files.list({
    q: `'${parentId}' in parents and name = '${escaped}' and mimeType = '${DRIVE_FOLDER_MIME}' and trashed = false`,
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
    fields: "files(id, name)",
    pageSize: 1,
  });

  const existingId = existing.data.files?.[0]?.id;
  if (existingId) {
    return existingId;
  }

  const created = await drive.files.create({
    supportsAllDrives: true,
    requestBody: {
      name: folderName,
      mimeType: DRIVE_FOLDER_MIME,
      parents: [parentId],
    },
    fields: "id",
  });

  const createdId = created.data.id;
  if (!createdId) {
    throw new Error(`Gagal membuat folder '${folderName}' di Google Shared Drive.`);
  }
  return createdId;
}

async function getOrCreateRequestFolderId(
  drive: drive_v3.Drive,
  rootFolderId: string
): Promise<string> {
  if (cachedRequestFolderId && cachedRequestFolderRootKey === rootFolderId) {
    return cachedRequestFolderId;
  }
  const folderId = await findOrCreateSubfolder(drive, rootFolderId, "request");
  cachedRequestFolderRootKey = rootFolderId;
  cachedRequestFolderId = folderId;
  return folderId;
}

async function getOrCreateTicketFolderId(
  drive: drive_v3.Drive,
  rootFolderId: string,
  ticketId: string
): Promise<string> {
  const safeTicketId = ticketId.trim().replace(/[\\/]/g, "-");
  const requestFolderId = await getOrCreateRequestFolderId(drive, rootFolderId);
  return findOrCreateSubfolder(drive, requestFolderId, safeTicketId);
}

export interface SharedDriveUploadResult {
  fileId: string;
  filename: string;
  url: string;
  permissionShared: boolean;
}

/** Upload a file buffer to request/ (or request/<ticket_id>/ when ticketId is known) in Google Shared Drive. */
export async function uploadBufferToSharedDrive(params: {
  buffer: Buffer;
  originalName: string;
  mimeType: string;
  ticketId?: string;
}): Promise<SharedDriveUploadResult> {
  const config = getDriveConfig();
  const drive = getDriveApi(config);
  const driveFileName = buildDriveFileName(params.originalName);

  const targetFolderId = params.ticketId?.trim()
    ? await getOrCreateTicketFolderId(drive, config.folderId, params.ticketId)
    : await getOrCreateRequestFolderId(drive, config.folderId);

  const created = await drive.files.create({
    supportsAllDrives: true,
    requestBody: {
      name: driveFileName,
      parents: [targetFolderId],
      mimeType: params.mimeType,
    },
    media: {
      mimeType: params.mimeType,
      body: Readable.from(params.buffer),
    },
    fields: "id, name, webViewLink",
  });

  const fileId = created.data.id;
  if (!fileId) {
    throw new Error("Google Drive tidak mengembalikan fileId setelah upload.");
  }

  let permissionShared = false;
  try {
    await drive.permissions.create({
      fileId,
      supportsAllDrives: true,
      requestBody: { type: "anyone", role: "reader" },
    });
    permissionShared = true;
  } catch (permErr) {
    console.warn(
      "Gagal set permission publik Google Drive (fallback ke permission Shared Drive):",
      permErr
    );
  }

  const url =
    created.data.webViewLink || `https://drive.google.com/file/d/${fileId}/view`;

  return {
    fileId,
    filename: created.data.name || driveFileName,
    url,
    permissionShared,
  };
}

/** Move all newly uploaded attachments from request/ into request/<ticket_id>/ after ticket creation. */
export async function moveAttachmentsToTicketFolder(
  attachmentUrlField: string,
  ticketId: string
): Promise<number> {
  if (!ticketId.trim()) return 0;

  const items = parseAttachments(attachmentUrlField);
  const uniqueFileIds = Array.from(
    new Set(
      items
        .map((item) => extractDriveFileIdFromUrl(item.url))
        .filter((id): id is string => Boolean(id))
    )
  );
  if (uniqueFileIds.length === 0) return 0;

  const config = getDriveConfig();
  const drive = getDriveApi(config);
  const requestFolderId = await getOrCreateRequestFolderId(drive, config.folderId);
  const ticketFolderId = await getOrCreateTicketFolderId(
    drive,
    config.folderId,
    ticketId
  );

  let movedCount = 0;
  for (const fileId of uniqueFileIds) {
    try {
      const fileMeta = await drive.files.get({
        fileId,
        supportsAllDrives: true,
        fields: "id, parents, trashed",
      });

      const parents = fileMeta.data.parents ?? [];
      if (fileMeta.data.trashed || !parents.includes(requestFolderId)) {
        continue;
      }

      await drive.files.update({
        fileId,
        supportsAllDrives: true,
        addParents: ticketFolderId,
        removeParents: requestFolderId,
        fields: "id, parents",
      });
      movedCount += 1;
    } catch (err) {
      console.warn(`Gagal memindahkan file ${fileId} ke folder ${ticketId}:`, err);
    }
  }

  return movedCount;
}

/** Move a single newly uploaded attachment from request/ into request/<ticket_id>/ after ticket creation. */
export async function moveAttachmentToTicketFolder(
  attachmentUrl: string,
  ticketId: string
): Promise<boolean> {
  const moved = await moveAttachmentsToTicketFolder(attachmentUrl, ticketId);
  return moved > 0;
}
