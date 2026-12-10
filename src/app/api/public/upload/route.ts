import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

const UPLOAD_DIR = path.join(process.cwd(), "data", "uploads");
const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File lampiran tidak ditemukan." }, { status: 400 });
    }

    if (file.size === 0) {
      return NextResponse.json({ error: "File lampiran kosong." }, { status: 400 });
    }

    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Ukuran file maksimal 10 MB." },
        { status: 400 }
      );
    }

    const ext = path.extname(file.name).replace(/[^a-zA-Z0-9.]/g, "").slice(0, 12);
    const safeName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`;
    await fs.mkdir(UPLOAD_DIR, { recursive: true });

    const arrayBuffer = await file.arrayBuffer();
    await fs.writeFile(path.join(UPLOAD_DIR, safeName), Buffer.from(arrayBuffer));

    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") || new URL(req.url).origin;

    return NextResponse.json({
      filename: safeName,
      original_name: file.name,
      url: `${origin}/api/uploads/${encodeURIComponent(safeName)}`,
      path: `/api/uploads/${encodeURIComponent(safeName)}`,
    });
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json({ error: "Gagal mengunggah file lampiran." }, { status: 500 });
  }
}
