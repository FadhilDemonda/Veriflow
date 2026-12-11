import { NextResponse } from "next/server";
import { z } from "zod";
import { getRepo } from "@/lib/repo";
import { validateTransition } from "@/lib/workflow";

const decisionSchema = z.object({
  token: z.string().min(1),
  decision: z.enum(["APPROVE", "REVISION"]),
  revision_note: z.string().optional().default(""),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = decisionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Payload keputusan UAT tidak valid." }, { status: 400 });
    }

    const repo = getRepo();
    const detail = await repo.getTicketDetail(id);
    if (!detail) {
      return NextResponse.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
    }

    const targetStatus = parsed.data.decision === "APPROVE" ? "DONE" : "REVISION";
    const currentCycleItems = detail.uatItems.filter(
      (u) => u.uat_cycle === detail.ticket.current_uat_cycle
    );

    const check = validateTransition(detail.ticket, targetStatus, {
      actorRole: "PUBLIC_UAT",
      uatToken: parsed.data.token,
      currentCycleItems,
      revisionNote: parsed.data.revision_note,
    });

    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: check.statusCode });
    }

    const updated = await repo.updateTicket(
      id,
      {
        status: targetStatus,
        revision_count: check.incrementRevision
          ? detail.ticket.revision_count + 1
          : detail.ticket.revision_count,
      },
      detail.ticket.version
    );

    if (targetStatus === "REVISION" && parsed.data.revision_note.trim()) {
      await repo.addWorkTask(
        id,
        `Revisi UAT #${updated.revision_count}: ${parsed.data.revision_note.trim()}`,
        "SYSTEM"
      );
    }

    await repo.appendLog({
      ticket_id: id,
      actor_name: detail.ticket.requester_name,
      action: targetStatus === "DONE" ? "UAT_APPROVE" : "UAT_REVISION",
      from_status: detail.ticket.status,
      to_status: targetStatus,
      note:
        targetStatus === "DONE"
          ? `UAT ke-${detail.ticket.current_uat_cycle} disetujui.`
          : parsed.data.revision_note.trim(),
    });

    try {
      await repo.createNotification({
        type: targetStatus === "DONE" ? "UAT_APPROVED" : "UAT_REVISION",
        ticket_id: updated.ticket_id,
        recipient_nik: updated.executor_nik || "ALL",
        actor_name: detail.ticket.requester_name,
        title: targetStatus === "DONE" ? "UAT Disetujui" : "Permintaan Revisi UAT",
        message:
          targetStatus === "DONE"
            ? `${detail.ticket.requester_name} menyetujui UAT #${detail.ticket.current_uat_cycle} untuk #${updated.ticket_id} — ${updated.title}`
            : `${detail.ticket.requester_name} meminta revisi pada #${updated.ticket_id} — ${updated.title}`,
      });
    } catch (err) {
      console.error("Create notification error:", err);
    }

    return NextResponse.json({ ticket: updated });
  } catch (err) {
    console.error("UAT decision error:", err);
    return NextResponse.json({ error: "Gagal menyimpan keputusan UAT." }, { status: 500 });
  }
}
