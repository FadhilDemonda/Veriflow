import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getMasterRecapOptions } from "@/lib/master-data";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const options = await getMasterRecapOptions();
  return NextResponse.json(options, {
    headers: { "Cache-Control": "no-store" },
  });
}
