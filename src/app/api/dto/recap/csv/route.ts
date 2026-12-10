import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getRepo } from "@/lib/repo";
import { formatRecapCsv } from "@/lib/workflow";

export async function GET(req: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const month = url.searchParams.get("month") || "ALL";
  const pic = url.searchParams.get("pic") || "ALL";

  const repo = getRepo();
  const [entries, users] = await Promise.all([repo.listRecapEntries(), repo.listUsers()]);

  const filtered = entries.filter((e) => {
    if (month !== "ALL" && e.period_month !== month) return false;
    if (pic !== "ALL" && e.executor_nik !== pic) return false;
    return true;
  });

  const csv = "\uFEFF" + formatRecapCsv(filtered, users);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="rekapan-dto.csv"`,
    },
  });
}
