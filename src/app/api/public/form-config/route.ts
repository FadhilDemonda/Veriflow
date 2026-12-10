import { NextResponse } from "next/server";
import { getMasterFormConfig } from "@/lib/master-data";

export const dynamic = "force-dynamic";

export async function GET() {
  const config = await getMasterFormConfig();
  return NextResponse.json(config, {
    headers: { "Cache-Control": "no-store" },
  });
}
