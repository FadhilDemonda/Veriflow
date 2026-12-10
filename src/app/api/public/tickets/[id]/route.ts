import { NextResponse } from "next/server";
import { getRepo } from "@/lib/repo";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const url = new URL(req.url);
    const token = url.searchParams.get("token") ?? "";

    const repo = getRepo();
    const detail = await repo.getTicketDetail(id);
    if (!detail) {
      return NextResponse.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
    }

    if (!token || token !== detail.ticket.uat_token) {
      return NextResponse.json(
        { error: "Link UAT tidak valid atau token tidak cocok." },
        { status: 403 }
      );
    }

    const users = await repo.listUsers();
    const pic = users.find((u) => u.nik === detail.ticket.executor_nik) ?? null;

    return NextResponse.json({
      ticket: {
        ticket_id: detail.ticket.ticket_id,
        title: detail.ticket.title,
        description: detail.ticket.description,
        unit: detail.ticket.unit,
        work_type: detail.ticket.work_type,
        platform: detail.ticket.platform,
        deliverable_url: detail.ticket.deliverable_url,
        query_doc_url: detail.ticket.query_doc_url,
        requester_name: detail.ticket.requester_name,
        status: detail.ticket.status,
        revision_count: detail.ticket.revision_count,
        current_uat_cycle: detail.ticket.current_uat_cycle,
        updated_at: detail.ticket.updated_at,
        pic_name: pic?.name ?? "",
      },
      workTasks: detail.workTasks.map((w) => ({
        task_id: w.task_id,
        title: w.title,
        is_done: w.is_done,
      })),
      uatItems: detail.uatItems,
      logs: detail.logs,
    });
  } catch (err) {
    console.error("Get public UAT error:", err);
    return NextResponse.json({ error: "Gagal memuat data UAT." }, { status: 500 });
  }
}
