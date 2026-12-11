import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getMasterRecapOptions, saveMasterRecapOptions } from "@/lib/master-data";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const options = await getMasterRecapOptions();
  return NextResponse.json(options, {
    headers: { "Cache-Control": "no-store" },
  });
}

const updateMasterRecapSchema = z.object({
  ruang_lingkup: z.array(z.string()).optional(),
  jenis_kegiatan: z.array(z.string()).optional(),
  digitalisasi: z.array(z.string()).optional(),
  jenis_digital: z.array(z.string()).optional(),
  analisis: z.array(z.string()).optional(),
});

export async function PUT(req: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = updateMasterRecapSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Payload master rekapan tidak valid." }, { status: 400 });
    }

    const updated = await saveMasterRecapOptions(parsed.data);
    return NextResponse.json(updated, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("Update master recap error:", err);
    return NextResponse.json({ error: "Gagal menyimpan master rekapan." }, { status: 500 });
  }
}
