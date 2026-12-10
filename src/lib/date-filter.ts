import type { Ticket } from "@/types/domain";

export interface DateRange {
  startDate: string; // YYYY-MM-DD or ""
  endDate: string; // YYYY-MM-DD or ""
}

export function getCurrentMonthRange(now = new Date()): DateRange {
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-indexed
  const lastDay = new Date(year, month + 1, 0).getDate();
  const mm = String(month + 1).padStart(2, "0");
  return {
    startDate: `${year}-${mm}-01`,
    endDate: `${year}-${mm}-${String(lastDay).padStart(2, "0")}`,
  };
}

export function getCurrentMonthKey(now = new Date()): string {
  const year = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${mm}`;
}

export function isTicketInMonth(
  ticket: Pick<Ticket, "created_at" | "date_str" | "updated_at">,
  monthKey: string
): boolean {
  if (!monthKey || monthKey === "ALL") return true;
  const iso = getTicketIsoDate(ticket);
  if (!iso) return true;
  return iso.slice(0, 7) === monthKey;
}

/**
 * Extracts a YYYY-MM-DD date string from a ticket.
 * Prefers `created_at` (ISO), then `date_str` (DD/MM/YYYY or YYYY-MM-DD), then `updated_at`.
 */
export function getTicketIsoDate(
  ticket: Pick<Ticket, "created_at" | "date_str" | "updated_at">
): string {
  const candidates = [ticket.created_at, ticket.date_str, ticket.updated_at];
  for (const raw of candidates) {
    const val = String(raw || "").trim();
    if (!val) continue;
    // ISO prefix YYYY-MM-DD
    const isoMatch = /^(\d{4}-\d{2}-\d{2})/.exec(val);
    if (isoMatch) return isoMatch[1];
    // DD/MM/YYYY
    const dmyMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(val);
    if (dmyMatch) return `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`;
  }
  return "";
}

export function isTicketInDateRange(
  ticket: Pick<Ticket, "created_at" | "date_str" | "updated_at">,
  range: DateRange
): boolean {
  if (!range.startDate && !range.endDate) return true;
  const iso = getTicketIsoDate(ticket);
  if (!iso) return true;
  if (range.startDate && iso < range.startDate) return false;
  if (range.endDate && iso > range.endDate) return false;
  return true;
}
