import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getRepo } from "@/lib/repo";
import { ConflictError } from "@/lib/repo/types";
import { validateTransition } from "@/lib/workflow";

const transitionSchema = z.object({
  action: z.enum([
    "START_WORK",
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
        : parsed.data.action === "RETURN_TO_REQUEST"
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
    });

    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: check.statusCode });
    }

    const nextCycle = check.incrementCycle
      ? detail.ticket.current_uat_cycle + 1
      : detail.ticket.current_uat_cycle;

    const updated = await repo.updateTicket(
      id,
      {
        status: targetStatus,
        executor_nik: check.clearExecutor
          ? ""
          : check.nextExecutorNik ?? detail.ticket.executor_nik,
        current_uat_cycle: nextCycle,
        revision_count: check.incrementRevision
          ? detail.ticket.revision_count + 1
          : detail.ticket.revision_count,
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
          ? `Mulai dikerjakan oleh ${session.name}.`
          : targetStatus === "SUBMITTED"
          ? `Dikembalikan ke Request (PIC dikosongkan) oleh ${session.name}.`
          : targetStatus === "REVISION"
          ? `Revisi dibuka kembali: ${parsed.data.revision_note?.trim() || "-"}`
          : parsed.data.action === "APPROVE_UAT"
          ? `UAT ke-${detail.ticket.current_uat_cycle} disetujui selesai oleh ${session.name}.`
          : parsed.data.action === "COMPLETE_UPDATE"
          ? `Update / Maintenance diselesaikan langsung oleh ${session.name} tanpa UAT ulang.`
          : "Tugas internal selesai.",
    });

    return NextResponse.json({ ticket: updated });
  } catch (err) {
    if (err instanceof ConflictError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    console.error("Transition ticket error:", err);
    return NextResponse.json({ error: "Gagal mengubah status tiket." }, { status: 500 });
  }
}
