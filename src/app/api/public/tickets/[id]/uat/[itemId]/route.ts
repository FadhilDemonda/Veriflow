import { NextResponse } from "next/server";
import { z } from "zod";
import { getRepo } from "@/lib/repo";

const patchUatItemSchema = z.object({
  token: z.string().min(1),
  status: z.enum(["PASS", "FAIL", "PENDING"]),
  reviewer_note: z.string().optional().default(""),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string; itemId: string }> }
) {
  try {
    const { id, itemId } = await context.params;
    const body = await req.json();
    const parsed = patchUatItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Payload UAT tidak valid." }, { status: 400 });
    }

    const repo = getRepo();
    const detail = await repo.getTicketDetail(id);
    if (!detail) {
      return NextResponse.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
    }

    if (parsed.data.token !== detail.ticket.uat_token) {
      return NextResponse.json({ error: "Token UAT tidak valid." }, { status: 403 });
    }

    if (detail.ticket.status !== "UAT_REVIEW") {
      return NextResponse.json(
        { error: "Checklist hanya bisa diubah saat status Menunggu UAT." },
        { status: 400 }
      );
    }

    const item = detail.uatItems.find((u) => u.item_id === itemId);
    if (!item || item.uat_cycle !== detail.ticket.current_uat_cycle) {
      return NextResponse.json(
        { error: "Poin UAT tidak ditemukan pada siklus aktif." },
        { status: 404 }
      );
    }

    const updated = await repo.updateUatItem(
      id,
      itemId,
      parsed.data.status,
      parsed.data.reviewer_note
    );

    return NextResponse.json({ item: updated });
  } catch (err) {
    console.error("Patch UAT item error:", err);
    return NextResponse.json({ error: "Gagal memperbarui poin UAT." }, { status: 500 });
  }
}
