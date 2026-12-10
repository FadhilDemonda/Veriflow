import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getRepo } from "@/lib/repo";

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  const users = await getRepo().listUsers();
  const full = users.find((u) => u.nik === session.nik);
  return NextResponse.json({ user: full ?? session, team: users });
}
