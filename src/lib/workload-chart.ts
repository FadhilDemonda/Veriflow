import type { RecapEntry, TicketSummary } from "@/types/domain";

export type DetailFilterTab = "ALL" | "UNFINISHED" | "DONE";

export interface ActivityBarDatum {
  label: string;
  total: number;
  unfinished: number;
  done: number;
}

/**
 * Normalizes activity label from primary and fallback fields.
 * Collapses whitespace and falls back to "Tanpa Jenis" when empty.
 */
export function normalizeActivityLabel(
  primary?: string | null,
  fallback?: string | null
): string {
  const cleanPrimary = (primary ?? "").trim().replace(/\s+/g, " ");
  if (cleanPrimary) return cleanPrimary;
  const cleanFallback = (fallback ?? "").trim().replace(/\s+/g, " ");
  if (cleanFallback) return cleanFallback;
  return "Tanpa Jenis";
}

function sortActivityBars(items: Iterable<ActivityBarDatum>): ActivityBarDatum[] {
  return Array.from(items)
    .filter((item) => item.total > 0)
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, "id"));
}

/**
 * Aggregates By Request tickets into vertical bar chart data grouped by form_type (fallback work_type).
 */
export function buildRequestActivityBars(
  unfinishedItems: TicketSummary[],
  doneItems: TicketSummary[],
  filter: DetailFilterTab
): ActivityBarDatum[] {
  const map = new Map<string, ActivityBarDatum>();

  const addItem = (ticket: TicketSummary, isDone: boolean) => {
    const label = normalizeActivityLabel(ticket.form_type, ticket.work_type);
    const current = map.get(label) ?? { label, total: 0, unfinished: 0, done: 0 };
    current.total += 1;
    if (isDone) current.done += 1;
    else current.unfinished += 1;
    map.set(label, current);
  };

  if (filter === "ALL" || filter === "UNFINISHED") {
    for (const item of unfinishedItems) {
      addItem(item, false);
    }
  }
  if (filter === "ALL" || filter === "DONE") {
    for (const item of doneItems) {
      addItem(item, true);
    }
  }

  return sortActivityBars(map.values());
}

/**
 * Aggregates By Rekapan entries into vertical bar chart data grouped by work_type (Jenis Kegiatan).
 */
export function buildRecapActivityBars(recapItems: RecapEntry[]): ActivityBarDatum[] {
  const map = new Map<string, ActivityBarDatum>();

  for (const entry of recapItems) {
    const label = normalizeActivityLabel(entry.work_type, null);
    const current = map.get(label) ?? { label, total: 0, unfinished: 0, done: 0 };
    current.total += 1;
    map.set(label, current);
  }

  return sortActivityBars(map.values());
}
