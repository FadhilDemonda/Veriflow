import { NextResponse } from "next/server";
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
