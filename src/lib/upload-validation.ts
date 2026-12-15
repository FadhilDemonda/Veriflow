export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB (safe under Netlify 6 MB limit)
export const MAX_ATTACHMENTS_PER_TICKET = 10;

export const ALLOWED_UPLOAD_EXTENSIONS = [
  ".pdf",
  ".xlsx",
  ".xls",
  ".csv",
  ".docx",
  ".doc",
  ".pptx",
  ".ppt",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".zip",
] as const;

export const UPLOAD_ACCEPT_ATTR = ALLOWED_UPLOAD_EXTENSIONS.join(",");

const EXTENSION_MIME_MAP: Record<string, string> = {
  ".pdf": "application/pdf",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".xls": "application/vnd.ms-excel",
  ".csv": "text/csv",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".doc": "application/msword",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".ppt": "application/vnd.ms-powerpoint",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".zip": "application/zip",
};

const BLOCKED_MIME_TYPES = new Set([
  "application/x-msdownload",
  "application/x-dosexec",
  "application/x-sh",
  "application/x-bat",
  "text/javascript",
  "application/javascript",
  "application/x-httpd-php",
  "text/html",
]);

function getBaseName(rawName: string): string {
  const parts = rawName.split(/[\\/]/);
  return (parts[parts.length - 1] ?? "").trim();
}

function extractExtension(baseName: string): string {
  const dotIdx = baseName.lastIndexOf(".");
  if (dotIdx <= 0) return "";
  return baseName.slice(dotIdx).toLowerCase();
}

export type UploadValidationResult =
  | { ok: true; ext: string; safeMimeType: string }
  | { ok: false; error: string };

/** Validate attachment metadata against size, extension whitelist, and blocked MIME types. */
export function validateUploadMeta(input: {
  name: string;
  size: number;
  mimeType?: string;
}): UploadValidationResult {
  const baseName = getBaseName(input.name);
  if (!baseName) {
    return { ok: false, error: "Nama file lampiran tidak valid." };
  }

  if (!Number.isFinite(input.size) || input.size <= 0) {
    return { ok: false, error: "File lampiran kosong." };
  }

  if (input.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "Ukuran file maksimal 5 MB." };
  }

  const ext = extractExtension(baseName);
  const allowedSet = new Set<string>(ALLOWED_UPLOAD_EXTENSIONS);
  if (!ext || !allowedSet.has(ext)) {
    return {
      ok: false,
      error:
        "Tipe file tidak didukung. Gunakan PDF, Excel/CSV, Word, PPT, gambar (PNG/JPG/WEBP), atau ZIP.",
    };
  }

  const normalizedMime = (input.mimeType ?? "").split(";")[0].trim().toLowerCase();
  if (normalizedMime && BLOCKED_MIME_TYPES.has(normalizedMime)) {
    return {
      ok: false,
      error: "Tipe konten file tidak diizinkan.",
    };
  }

  const safeMimeType =
    normalizedMime && normalizedMime !== "application/octet-stream"
      ? normalizedMime
      : EXTENSION_MIME_MAP[ext] ?? "application/octet-stream";

  return { ok: true, ext, safeMimeType };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Build a sanitized Shared Drive filename prefixed with WIB timestamp (YYYYMMDD-HHmmss_name.ext). */
export function buildDriveFileName(originalName: string, now: Date = new Date()): string {
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const timestamp =
    `${wib.getUTCFullYear()}${pad2(wib.getUTCMonth() + 1)}${pad2(wib.getUTCDate())}` +
    `-${pad2(wib.getUTCHours())}${pad2(wib.getUTCMinutes())}${pad2(wib.getUTCSeconds())}`;

  const baseName = getBaseName(originalName);
  const ext = extractExtension(baseName);
  const rawStem = ext ? baseName.slice(0, baseName.length - ext.length) : baseName;

  const sanitizedStem = rawStem
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^[._]+|[._]+$/g, "")
    .slice(0, 100);

  const finalStem = sanitizedStem || "lampiran";
  return `${timestamp}_${finalStem}${ext}`;
}

/** Extract a Google Drive fileId from common Drive/Docs file URLs, or return null if not a Drive file URL. */
export function extractDriveFileIdFromUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname !== "drive.google.com" && parsed.hostname !== "docs.google.com") {
      return null;
    }

    const pathMatch = parsed.pathname.match(
      /\/(?:file|spreadsheets|document|presentation|forms)\/d\/([a-zA-Z0-9_-]+)/
    );
    if (pathMatch?.[1]) return pathMatch[1];

    const idParam = parsed.searchParams.get("id");
    if (idParam && /^[a-zA-Z0-9_-]+$/.test(idParam)) return idParam;

    return null;
  } catch {
    return null;
  }
}

export interface AttachmentItem {
  url: string;
  name: string;
}

/** Parse newline-separated attachment_url and attachment_name fields into paired items. */
export function parseAttachments(
  attachmentUrl?: string,
  attachmentName?: string
): AttachmentItem[] {
  const urls = (attachmentUrl ?? "")
    .split(/\r?\n/)
    .map((u) => u.trim())
    .filter(Boolean);

  if (urls.length === 0) return [];

  const names = (attachmentName ?? "")
    .split(/\r?\n/)
    .map((n) => n.trim());

  return urls.map((url, idx) => ({
    url,
    name: names[idx] || (urls.length > 1 ? `Lampiran ${idx + 1}` : "Lihat Lampiran"),
  }));
}

/** Serialize attachment items into deduplicated newline-separated url and name strings. */
export function serializeAttachments(items: AttachmentItem[]): {
  attachment_url: string;
  attachment_name: string;
} {
  const seen = new Set<string>();
  const cleaned: AttachmentItem[] = [];

  for (const item of items) {
    const url = item.url.trim();
    if (!url || seen.has(url)) continue;
    seen.add(url);
    cleaned.push({
      url,
      name: item.name.trim() || "Lampiran",
    });
  }

  return {
    attachment_url: cleaned.map((i) => i.url).join("\n"),
    attachment_name: cleaned.map((i) => i.name).join("\n"),
  };
}
