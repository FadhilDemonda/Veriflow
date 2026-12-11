import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getRepo } from "@/lib/repo";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const data = await getRepo().listNotificationsForUser(session.nik, 30);
    return NextResponse.json(data);
  } catch (err) {
    console.error("List notifications error:", err);
    return NextResponse.json({ error: "Gagal memuat notifikasi." }, { status: 500 });
  }
}

const deleteNotifSchema = z.object({
  notif_ids: z.array(z.string().trim().min(1)).optional(),
});

export async function DELETE(req: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json().catch(() => ({}));
    const parsed = deleteNotifSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
    }

    const deleted = await getRepo().deleteNotifications(session.nik, parsed.data.notif_ids);
    return NextResponse.json({ deleted });
  } catch (err) {
    console.error("Delete notifications error:", err);
    return NextResponse.json({ error: "Gagal menghapus notifikasi." }, { status: 500 });
  }
}
