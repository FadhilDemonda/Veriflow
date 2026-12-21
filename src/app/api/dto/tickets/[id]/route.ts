import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getRepo } from "@/lib/repo";
import { shouldNotifyPicAssignment } from "@/lib/notifications";
import { ConflictError } from "@/lib/repo/types";
import { getMasterUatCriteriaByFormType } from "@/lib/master-data";
import { getWorkTypeForFormType, summarizeFormPayload } from "@/lib/form-templates";
import { buildAutoStartWorkLogNote, buildUpdatePicLogNote } from "@/lib/workflow";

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
  requester_name: z.string().trim().optional(),
  requester_wa: z.string().trim().optional(),
  form_type: z.string().trim().optional(),
  form_payload: z.record(z.unknown()).optional(),
  attachment_url: z.string().trim().optional(),
  attachment_name: z.string().trim().optional(),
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

    const updatePatch: Record<string, unknown> = { ...patch };
    if (patch.form_type && !patch.work_type) {
      updatePatch.work_type = getWorkTypeForFormType(patch.form_type);
    }
    if (patch.form_payload && !patch.description) {
      updatePatch.description = summarizeFormPayload(
        patch.form_type ?? existing.ticket.form_type ?? "",
        patch.form_payload
      );
    }
    if (autoStartWork) {
      updatePatch.status = "IN_PROGRESS";
    }

    const updated = await repo.updateTicket(id, updatePatch, version);

    const picChanged =
      patch.executor_nik !== undefined &&
      patch.executor_nik !== existing.ticket.executor_nik;

    let resolvedPicName = "";
    if (autoStartWork || picChanged) {
      if (updated.executor_nik === session.nik) {
        resolvedPicName = session.name;
      } else if (updated.executor_nik) {
        const picUser = (await repo.listUsers()).find((u) => u.nik === updated.executor_nik);
        resolvedPicName = picUser?.name || updated.executor_nik;
      }
    }

    await repo.appendLog({
      ticket_id: id,
      actor_name: session.name,
      action: autoStartWork
        ? "START_WORK"
        : picChanged
        ? "UPDATE_PIC"
        : "UPDATE_REQUEST",
      from_status: fromStatus,
      to_status: updated.status,
      note: autoStartWork
        ? buildAutoStartWorkLogNote(resolvedPicName || updated.executor_nik)
        : picChanged
        ? buildUpdatePicLogNote(resolvedPicName)
        : "Memperbarui isi / detail request.",
    });

    if (shouldNotifyPicAssignment(existing.ticket.executor_nik, updated.executor_nik, session.nik)) {
      try {
        const picName = resolvedPicName || updated.executor_nik;
        await repo.createNotification({
          type: "PIC_ASSIGNED",
          ticket_id: updated.ticket_id,
          recipient_nik: "ALL",
          actor_name: session.name,
          title: "Ditunjuk sebagai PIC",
          message: `${session.name} menunjuk ${picName} sebagai PIC untuk #${updated.ticket_id} — ${updated.title}`,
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

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    const deleted = await getRepo().deleteTicket(id);
    if (!deleted) {
      return NextResponse.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete ticket error:", err);
    return NextResponse.json({ error: "Gagal menghapus tiket." }, { status: 500 });
  }
}
