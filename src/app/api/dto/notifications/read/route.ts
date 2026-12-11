import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getRepo } from "@/lib/repo";

const markReadSchema = z.object({
  notif_ids: z.array(z.string().trim().min(1)).optional(),
});

export async function PATCH(req: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json().catch(() => ({}));
    const parsed = markReadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
    }

    const updated = await getRepo().markNotificationsRead(session.nik, parsed.data.notif_ids);
    return NextResponse.json({ updated });
  } catch (err) {
    console.error("Mark notifications read error:", err);
    return NextResponse.json({ error: "Gagal menandai notifikasi." }, { status: 500 });
  }
}
