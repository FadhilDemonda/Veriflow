import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getRepo } from "@/lib/repo";
import { moveAttachmentsToTicketFolder } from "@/lib/drive-client";
import { shouldNotifyPicAssignment } from "@/lib/notifications";
import { getMasterFormConfig } from "@/lib/master-data";
import { getWorkTypeForFormType, summarizeFormPayload } from "@/lib/form-templates";

const createDtoTaskSchema = z.object({
  form_type: z.string().trim().optional().default("Permintaan Dashboard"),
  title: z.string().trim().optional().default(""),
  unit: z.string().trim().optional().default(""),
  work_type: z.string().trim().optional().default(""),
  requester_name: z.string().trim().optional().default(""),
  requester_wa: z.string().trim().optional().default(""),
  description: z.string().trim().optional().default(""),
  form_payload: z.record(z.unknown()).optional(),
  attachment_url: z.string().trim().optional().default(""),
  attachment_name: z.string().trim().optional().default(""),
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

    let workType = parsed.data.work_type;
    if (!workType) {
      const config = await getMasterFormConfig();
      const matched = config.formTypes.find((ft) => ft.value === parsed.data.form_type);
      workType = matched?.workType ?? getWorkTypeForFormType(parsed.data.form_type);
    }

    const title = parsed.data.title || parsed.data.form_type || "Tugas Internal DTO";
    const unit = parsed.data.unit || "DTO";
    const requesterName =
      parsed.data.requester_name || session.full_name || session.name || "Internal DTO";
    const description =
      parsed.data.description ||
      (parsed.data.form_payload
        ? summarizeFormPayload(parsed.data.form_type, parsed.data.form_payload)
        : "");

    const initialStatus =
      parsed.data.status === "SUBMITTED" && parsed.data.executor_nik.trim().length > 0
        ? "IN_PROGRESS"
        : parsed.data.status;

    const repo = getRepo();
    const ticket = await repo.createTicket({
      source_type: "INTERNAL_TASK",
      requester_name: requesterName,
      requester_wa: parsed.data.requester_wa,
      title,
      unit,
      work_type: workType,
      description,
      form_type: parsed.data.form_type,
      form_payload: parsed.data.form_payload,
      attachment_url: parsed.data.attachment_url,
      attachment_name: parsed.data.attachment_name,
      period_month: parsed.data.period_month,
      work_scope: parsed.data.work_scope,
      pillar: parsed.data.pillar,
      platform: parsed.data.platform,
      analytics_type: parsed.data.analytics_type,
      query_doc_url: parsed.data.query_doc_url,
      deliverable_url: parsed.data.deliverable_url,
      executor_nik: parsed.data.executor_nik,
      date_str: parsed.data.date_str,
      status: initialStatus,
    });

    if (ticket.attachment_url) {
      try {
        await moveAttachmentsToTicketFolder(ticket.attachment_url, ticket.ticket_id);
      } catch (moveErr) {
        console.warn("Gagal memindahkan lampiran ke folder tiket di Drive:", moveErr);
      }
    }

    await repo.appendLog({
      ticket_id: ticket.ticket_id,
      actor_name: session.name,
      action: "CREATE_INTERNAL_TASK",
      from_status: "",
      to_status: ticket.status,
      note: `Tugas internal DTO dibuat oleh ${session.name}`,
    });

    if (shouldNotifyPicAssignment("", ticket.executor_nik, session.nik)) {
      try {
        const picUser = (await repo.listUsers()).find((u) => u.nik === ticket.executor_nik);
        const picName = picUser?.name || ticket.executor_nik;
        await repo.createNotification({
          type: "PIC_ASSIGNED",
          ticket_id: ticket.ticket_id,
          recipient_nik: "ALL",
          actor_name: session.name,
          title: "Ditunjuk sebagai PIC",
          message: `${session.name} menunjuk ${picName} sebagai PIC untuk #${ticket.ticket_id} — ${ticket.title}`,
        });
      } catch (err) {
        console.error("Create notification error:", err);
      }
    }

    return NextResponse.json({ ticket }, { status: 201 });
  } catch (err) {
    console.error("Create DTO task error:", err);
    return NextResponse.json({ error: "Gagal menambah tugas DTO." }, { status: 500 });
  }
}
