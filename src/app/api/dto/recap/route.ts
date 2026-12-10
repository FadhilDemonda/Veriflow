import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getRepo } from "@/lib/repo";

const createRecapSchema = z.object({
  source_ticket_id: z.string().trim().optional().default(""),
  period_month: z.string().trim().optional().default(""),
  work_scope: z.string().trim().optional().default(""),
  unit: z.string().trim().min(1, "Unit wajib diisi"),
  work_type: z.string().trim().min(1, "Jenis wajib diisi"),
  title: z.string().trim().min(2, "Judul wajib diisi"),
  description: z.string().trim().optional().default(""),
  pillar: z.string().trim().optional().default(""),
  platform: z.string().trim().optional().default(""),
  analytics_type: z.string().trim().optional().default(""),
  query_doc_url: z.string().trim().optional().default(""),
  deliverable_url: z.string().trim().optional().default(""),
  executor_nik: z.string().trim().optional().default(""),
  date_str: z.string().trim().optional().default(""),
});

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const repo = getRepo();
  const entries = await repo.listRecapEntries();
  return NextResponse.json({ entries });
}

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = createRecapSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data rekapan tidak valid." },
        { status: 400 }
      );
    }

    const repo = getRepo();
    const entry = await repo.createRecapEntry(parsed.data);
    return NextResponse.json({ entry }, { status: 201 });
  } catch (err) {
    console.error("Create recap error:", err);
    return NextResponse.json({ error: "Gagal menyimpan rekapan." }, { status: 500 });
  }
}
