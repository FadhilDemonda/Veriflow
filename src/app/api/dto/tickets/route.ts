import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getRepo } from "@/lib/repo";

const createDtoTaskSchema = z.object({
  title: z.string().trim().min(3, "Judul tugas wajib diisi"),
  unit: z.string().trim().min(1, "Unit wajib dipilih"),
  work_type: z.string().trim().min(1, "Jenis kegiatan wajib dipilih"),
  description: z.string().trim().optional().default(""),
  period_month: z.string().trim().optional().default(""),
  work_scope: z.string().trim().optional().default(""),
  pillar: z.string().trim().optional().default(""),
  platform: z.string().trim().optional().default(""),
  analytics_type: z.string().trim().optional().default(""),
  query_doc_url: z.string().trim().optional().default(""),
  deliverable_url: z.string().trim().optional().default(""),
  executor_nik: z.string().trim().optional().default(""),
  date_str: z.string().trim().optional().default(""),
  status: z.enum(["SUBMITTED", "IN_PROGRESS", "DONE"]).optional().default("IN_PROGRESS"),
});

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const repo = getRepo();
  const [tickets, users] = await Promise.all([repo.listTickets(), repo.listUsers()]);
  return NextResponse.json({ tickets, users, session });
}

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = createDtoTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data tugas tidak valid." },
        { status: 400 }
      );
    }

    const repo = getRepo();
    const ticket = await repo.createTicket({
      source_type: "INTERNAL_TASK",
      requester_name: "Internal DTO",
      requester_wa: "",
      title: parsed.data.title,
      unit: parsed.data.unit,
      work_type: parsed.data.work_type,
      description: parsed.data.description,
      period_month: parsed.data.period_month,
      work_scope: parsed.data.work_scope,
      pillar: parsed.data.pillar,
      platform: parsed.data.platform,
      analytics_type: parsed.data.analytics_type,
      query_doc_url: parsed.data.query_doc_url,
      deliverable_url: parsed.data.deliverable_url,
      executor_nik: parsed.data.executor_nik || session.nik,
      date_str: parsed.data.date_str,
      status: parsed.data.status,
    });

    await repo.appendLog({
      ticket_id: ticket.ticket_id,
      actor_name: session.name,
      action: "CREATE_INTERNAL_TASK",
      from_status: "",
      to_status: ticket.status,
      note: `Tugas internal DTO dibuat oleh ${session.name}`,
    });

    return NextResponse.json({ ticket }, { status: 201 });
  } catch (err) {
    console.error("Create DTO task error:", err);
    return NextResponse.json({ error: "Gagal menambah tugas DTO." }, { status: 500 });
  }
}
