import { NextResponse } from "next/server";
import { DriveConfigError, uploadBufferToSharedDrive } from "@/lib/drive-client";
import { validateUploadMeta } from "@/lib/upload-validation";

export const dynamic = "force-dynamic";

// Simple in-memory rate limiter (30 uploads per minute per IP)
const ipHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const windowMs = 60_000;
  const recent = (ipHits.get(ip) ?? []).filter((ts) => now - ts < windowMs);
  if (recent.length >= 30) {
    ipHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  return false;
}

function getGoogleApiStatusCode(err: unknown): number {
  if (typeof err !== "object" || err === null) return 0;
  if ("code" in err && typeof (err as { code?: unknown }).code === "number") {
    return (err as { code: number }).code;
  }
  if ("status" in err && typeof (err as { status?: unknown }).status === "number") {
    return (err as { status: number }).status;
  }
  return 0;
}

export async function POST(req: Request) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "local";

    if (isRateLimited(ip)) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan upload. Coba lagi sebentar." },
        { status: 429 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const rawTicketId = formData.get("ticket_id");
    const ticketId =
      typeof rawTicketId === "string" && rawTicketId.trim() ? rawTicketId.trim() : undefined;

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File lampiran tidak ditemukan." },
        { status: 400 }
      );
    }

    const check = validateUploadMeta({
      name: file.name,
      size: file.size,
      mimeType: file.type,
    });
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const result = await uploadBufferToSharedDrive({
      buffer: Buffer.from(arrayBuffer),
      originalName: file.name,
      mimeType: check.safeMimeType,
      ticketId,
    });

    return NextResponse.json({
      fileId: result.fileId,
      filename: result.filename,
      original_name: file.name,
      url: result.url,
      path: result.url,
      permissionShared: result.permissionShared,
    });
  } catch (err) {
    if (err instanceof DriveConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }

    const status = getGoogleApiStatusCode(err);
    if (status === 403 || status === 404) {
      console.error("Google Drive permission/folder error:", err);
      return NextResponse.json(
        {
          error:
            "Akses Google Shared Drive ditolak atau folder tidak ditemukan. Pastikan Service Account menjadi Content Manager di Shared Drive dan GOOGLE_DRIVE_FOLDER_ID benar.",
        },
        { status: 502 }
      );
    }

    console.error("Upload error:", err);
    return NextResponse.json(
      { error: "Gagal mengunggah file lampiran ke Google Shared Drive." },
      { status: 500 }
    );
  }
}
