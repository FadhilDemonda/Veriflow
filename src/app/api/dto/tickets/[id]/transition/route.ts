import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getRepo } from "@/lib/repo";
import { ConflictError } from "@/lib/repo/types";
import { buildStartWorkLogNote, validateTransition } from "@/lib/workflow";
import { shouldNotifyPicAssignment } from "@/lib/notifications";

const transitionSchema = z.object({
  action: z.enum([
    "START_WORK",
    "HOLD_TICKET",
    "REJECT_TICKET",
    "REOPEN_REQUEST",
    "RETURN_TO_REQUEST",
    "SUBMIT_UAT",
    "COMPLETE_INTERNAL",
    "COMPLETE_UPDATE",
    "APPROVE_UAT",
    "REOPEN_REVISION",
  ]),
  deliverable_url: z.string().trim().optional(),
  query_doc_url: z.string().trim().optional(),
  uat_criteria: z.array(z.string().trim().min(1)).optional(),
  revision_note: z.string().trim().optional(),
  reason_note: z.string().trim().optional(),
  task_category: z.enum(["SPRINT", "PROJEK"]).optional(),
  executor_nik: z.string().trim().optional(),
  version: z.number().int().positive().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = transitionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Payload transisi tidak valid." }, { status: 400 });
    }

    const repo = getRepo();
    const detail = await repo.getTicketDetail(id);
    if (!detail) {
      return NextResponse.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
    }

    const targetStatus =
      parsed.data.action === "START_WORK"
        ? "IN_PROGRESS"
        : parsed.data.action === "HOLD_TICKET"
        ? "ON_HOLD"
        : parsed.data.action === "REJECT_TICKET"
        ? "REJECTED"
        : parsed.data.action === "RETURN_TO_REQUEST" || parsed.data.action === "REOPEN_REQUEST"
        ? "SUBMITTED"
        : parsed.data.action === "SUBMIT_UAT"
        ? "UAT_REVIEW"
        : parsed.data.action === "REOPEN_REVISION"
        ? "REVISION"
        : "DONE";

    const criteria = (parsed.data.uat_criteria ?? []).filter((c) => c.trim().length > 0);
    const currentCycleItems = detail.uatItems.filter(
      (u) => u.uat_cycle === detail.ticket.current_uat_cycle
    );
    const check = validateTransition(detail.ticket, targetStatus, {
      actorRole: "DTO",
      actorNik: session.nik,
      uatCriteriaCount: criteria.length,
      currentCycleItems,
      revisionNote: parsed.data.revision_note,
      reasonNote: parsed.data.reason_note,
    });

    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: check.statusCode });
    }

    const nextCycle = check.incrementCycle
      ? detail.ticket.current_uat_cycle + 1
      : detail.ticket.current_uat_cycle;

    const nextExecutorNik = check.clearExecutor
      ? ""
      : parsed.data.action === "START_WORK" && parsed.data.executor_nik
      ? parsed.data.executor_nik
      : check.nextExecutorNik ?? detail.ticket.executor_nik;

    const nextFormPayload = parsed.data.task_category
      ? {
          ...(detail.ticket.form_payload ?? {}),
          task_category: parsed.data.task_category,
        }
      : detail.ticket.form_payload;

    const updated = await repo.updateTicket(
      id,
      {
        status: targetStatus,
        executor_nik: nextExecutorNik,
        current_uat_cycle: nextCycle,
        revision_count: check.incrementRevision
          ? detail.ticket.revision_count + 1
          : detail.ticket.revision_count,
        form_payload: nextFormPayload,
        deliverable_url:
          parsed.data.deliverable_url !== undefined
            ? parsed.data.deliverable_url
            : detail.ticket.deliverable_url,
        query_doc_url:
          parsed.data.query_doc_url !== undefined
            ? parsed.data.query_doc_url
            : detail.ticket.query_doc_url,
      },
      parsed.data.version ?? detail.ticket.version
    );

    if (targetStatus === "UAT_REVIEW") {
      await repo.replaceCycleUatItems(id, nextCycle, criteria);
    }

    if (targetStatus === "REVISION" && parsed.data.revision_note?.trim()) {
      await repo.addWorkTask(
        id,
        `Revisi #${updated.revision_count}: ${parsed.data.revision_note.trim()}`,
        session.nik
      );
    }

    let resolvedPicName = "";
    if (
      targetStatus === "IN_PROGRESS" ||
      (parsed.data.action === "START_WORK" &&
        shouldNotifyPicAssignment(detail.ticket.executor_nik, updated.executor_nik, session.nik))
    ) {
      if (updated.executor_nik === session.nik) {
        resolvedPicName = session.name;
      } else if (updated.executor_nik) {
        const picUser = (await repo.listUsers()).find((u) => u.nik === updated.executor_nik);
        resolvedPicName = picUser?.name || updated.executor_nik;
      } else {
        resolvedPicName = session.name;
      }
    }

    await repo.appendLog({
      ticket_id: id,
      actor_name: session.name,
      action: parsed.data.action,
      from_status: detail.ticket.status,
      to_status: targetStatus,
      note:
        targetStatus === "UAT_REVIEW"
          ? `Mengirim UAT ke-${nextCycle} (${criteria.length} poin checklist).`
          : targetStatus === "IN_PROGRESS"
          ? buildStartWorkLogNote(resolvedPicName, parsed.data.task_category)
          : targetStatus === "ON_HOLD"
          ? `Ditunda: ${parsed.data.reason_note?.trim() || "-"}`
          : targetStatus === "REJECTED"
          ? `Ditolak: ${parsed.data.reason_note?.trim() || "-"}`
          : parsed.data.action === "REOPEN_REQUEST"
          ? `Dibuka kembali ke Verifikasi oleh ${session.name}.`
          : targetStatus === "SUBMITTED"
          ? `Dikembalikan ke Verifikasi (PIC dikosongkan) oleh ${session.name}.`
          : targetStatus === "REVISION"
          ? `Revisi dibuka kembali: ${parsed.data.revision_note?.trim() || "-"}`
          : parsed.data.action === "APPROVE_UAT"
          ? `UAT ke-${detail.ticket.current_uat_cycle} disetujui selesai oleh ${session.name}.`
          : parsed.data.action === "COMPLETE_UPDATE"
          ? `Update / Maintenance diselesaikan langsung oleh ${session.name} tanpa UAT ulang.`
          : "Tugas internal selesai.",
    });

    try {
      if (parsed.data.action === "HOLD_TICKET") {
        await repo.createNotification({
          type: "TICKET_ON_HOLD",
          ticket_id: updated.ticket_id,
          recipient_nik: "ALL",
          actor_name: session.name,
          title: "Request Ditunda",
          message: `${session.name} menunda #${updated.ticket_id} — ${updated.title}: ${parsed.data.reason_note?.trim() || "-"}`,
        });
      } else if (parsed.data.action === "REJECT_TICKET") {
        await repo.createNotification({
          type: "TICKET_REJECTED",
          ticket_id: updated.ticket_id,
          recipient_nik: "ALL",
          actor_name: session.name,
          title: "Request Ditolak",
          message: `${session.name} menolak #${updated.ticket_id} — ${updated.title}: ${parsed.data.reason_note?.trim() || "-"}`,
        });
      } else if (
        parsed.data.action === "START_WORK" &&
        shouldNotifyPicAssignment(detail.ticket.executor_nik, updated.executor_nik, session.nik)
      ) {
        const picName = resolvedPicName || updated.executor_nik;
        await repo.createNotification({
          type: "PIC_ASSIGNED",
          ticket_id: updated.ticket_id,
          recipient_nik: "ALL",
          actor_name: session.name,
          title: "Ditunjuk sebagai PIC",
          message: `${session.name} menunjuk ${picName} sebagai PIC untuk #${updated.ticket_id} — ${updated.title}`,
        });
      }
    } catch (notifErr) {
      console.error("Transition notification error:", notifErr);
    }

    return NextResponse.json({ ticket: updated });
  } catch (err) {
    if (err instanceof ConflictError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    console.error("Transition ticket error:", err);
    return NextResponse.json({ error: "Gagal mengubah status tiket." }, { status: 500 });
  }
}
