import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getRepo } from "@/lib/repo";
import { shouldNotifyPicAssignment } from "@/lib/notifications";
import { ConflictError } from "@/lib/repo/types";
import { getMasterUatCriteriaByFormType } from "@/lib/master-data";

export const dynamic = "force-dynamic";

const patchMetadataSchema = z.object({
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
  version: z.number().int().positive().optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const repo = getRepo();
  const [detail, users] = await Promise.all([repo.getTicketDetail(id), repo.listUsers()]);
  if (!detail) return NextResponse.json({ error: "Tiket tidak ditemukan." }, { status: 404 });

  const uatTemplateCriteria = await getMasterUatCriteriaByFormType(detail.ticket.form_type);

  return NextResponse.json({ ...detail, users, uatTemplateCriteria });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchMetadataSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Payload metadata tidak valid." }, { status: 400 });
    }

    const { version, ...patch } = parsed.data;
    const repo = getRepo();
    const existing = await repo.getTicketDetail(id);
    if (!existing) {
      return NextResponse.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
    }

    const fromStatus = existing.ticket.status;
    const autoStartWork =
      fromStatus === "SUBMITTED" &&
      typeof patch.executor_nik === "string" &&
      patch.executor_nik.trim().length > 0;

    const updated = await repo.updateTicket(
      id,
      autoStartWork ? { ...patch, status: "IN_PROGRESS" } : patch,
      version
    );

    await repo.appendLog({
      ticket_id: id,
      actor_name: session.name,
      action: autoStartWork ? "START_WORK" : "UPDATE_PIC",
      from_status: fromStatus,
      to_status: updated.status,
      note: autoStartWork
        ? `PIC diisi (${updated.executor_nik}) dan status otomatis menjadi Dikerjakan.`
        : "Memperbarui PIC tiket.",
    });

    if (shouldNotifyPicAssignment(existing.ticket.executor_nik, updated.executor_nik, session.nik)) {
      try {
        await repo.createNotification({
          type: "PIC_ASSIGNED",
          ticket_id: updated.ticket_id,
          recipient_nik: updated.executor_nik,
          actor_name: session.name,
          title: "Ditunjuk sebagai PIC",
          message: `${session.name} menunjuk Anda sebagai PIC untuk #${updated.ticket_id} — ${updated.title}`,
        });
      } catch (err) {
        console.error("Create notification error:", err);
      }
    }

    return NextResponse.json({ ticket: updated });
  } catch (err) {
    if (err instanceof ConflictError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    console.error("Patch ticket metadata error:", err);
    return NextResponse.json({ error: "Gagal menyimpan metadata." }, { status: 500 });
  }
}
