import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getRepo } from "@/lib/repo";

const updateRecapSchema = z.object({
  source_ticket_id: z.string().trim().optional(),
  period_month: z.string().trim().optional(),
  work_scope: z.string().trim().optional(),
  unit: z.string().trim().optional(),
  work_type: z.string().trim().optional(),
  title: z.string().trim().optional(),
  description: z.string().trim().optional(),
  pillar: z.string().trim().optional(),
  platform: z.string().trim().optional(),
  analytics_type: z.string().trim().optional(),
  query_doc_url: z.string().trim().optional(),
  deliverable_url: z.string().trim().optional(),
  executor_nik: z.string().trim().optional(),
  date_str: z.string().trim().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateRecapSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Payload update rekapan tidak valid." }, { status: 400 });
    }

    const repo = getRepo();
    const entry = await repo.updateRecapEntry(id, parsed.data);
    if (!entry) {
      return NextResponse.json({ error: "Data rekapan tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ entry });
  } catch (err) {
    console.error("Update recap error:", err);
    return NextResponse.json({ error: "Gagal memperbarui rekapan." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const repo = getRepo();
  const ok = await repo.deleteRecapEntry(id);
  if (!ok) {
    return NextResponse.json({ error: "Data rekapan tidak ditemukan." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
