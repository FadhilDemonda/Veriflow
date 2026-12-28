import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getRepo } from "@/lib/repo";
import {
  filterRecapEntries,
  isValidRecapSortKey,
  parseColumnFiltersParam,
  sortRecapEntries,
  type RecapSortState,
} from "@/lib/recap-table";
import { formatRecapCsv } from "@/lib/workflow";

export async function GET(req: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const month = url.searchParams.get("month") || "ALL";
  const pic = url.searchParams.get("pic") || "ALL";
  const startDate = url.searchParams.get("startDate") || "";
  const endDate = url.searchParams.get("endDate") || "";
  const q = url.searchParams.get("q") || "";
  const sortBy = url.searchParams.get("sortBy") || "";
  const sortDir = url.searchParams.get("sortDir") || "";
  const columnFilters = parseColumnFiltersParam(url.searchParams.get("colFilters"));

  const sortState: RecapSortState | null =
    isValidRecapSortKey(sortBy) && (sortDir === "asc" || sortDir === "desc")
      ? { key: sortBy, dir: sortDir }
      : null;

  const repo = getRepo();
  const [entries, users] = await Promise.all([repo.listRecapEntries(), repo.listUsers()]);

  const userMap = new Map(users.map((u) => [u.nik, u]));
  const filtered = filterRecapEntries(entries, {
    monthFilter: month,
    picFilter: pic,
    dateRange: { startDate, endDate },
    searchQuery: q,
    columnFilters,
    usersByNik: userMap,
  });
  const sorted = sortRecapEntries(filtered, sortState, userMap);

  const csv = "\uFEFF" + formatRecapCsv(sorted, users);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="rekapan-dto.csv"`,
    },
  });
}
