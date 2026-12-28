import type { DateRange } from "@/lib/date-filter";
import type { DtoUser, PublicDtoUser, RecapEntry } from "@/types/domain";

export type RecapSortKey =
  | "period_month"
  | "work_scope"
  | "unit"
  | "work_type"
  | "title"
  | "description"
  | "pillar"
  | "platform"
  | "analytics_type"
  | "executor_nik"
  | "date_str";

export type SortDirection = "asc" | "desc";

export type ColumnFilterMode = "include" | "exclude";

export interface ColumnFilterRule {
  mode: ColumnFilterMode;
  values: string[];
}

export type RecapColumnFilters = Partial<Record<RecapSortKey, ColumnFilterRule>>;

export interface RecapColumnOption {
  value: string;
  label: string;
  count: number;
}

export const EMPTY_CELL_LABEL = "(Kosong)";

export interface RecapSortState {
  key: RecapSortKey;
  dir: SortDirection;
}

export interface RecapColumnDef {
  label: string;
  sortKey?: RecapSortKey;
}

export interface RecapFilterOptions {
  monthFilter?: string;
  picFilter?: string;
  dateRange?: DateRange;
  searchQuery?: string;
  columnFilters?: RecapColumnFilters;
  usersByNik?: Map<string, Pick<DtoUser | PublicDtoUser, "name">>;
  omitColumnFilterKey?: RecapSortKey;
}

export const RECAP_COLUMN_DEFS: readonly RecapColumnDef[] = [
  { label: "Bulan", sortKey: "period_month" },
  { label: "Skala", sortKey: "work_scope" },
  { label: "Unit", sortKey: "unit" },
  { label: "Jenis", sortKey: "work_type" },
  { label: "Judul", sortKey: "title" },
  { label: "Deskripsi", sortKey: "description" },
  { label: "Pilar", sortKey: "pillar" },
  { label: "Platform", sortKey: "platform" },
  { label: "Analitik", sortKey: "analytics_type" },
  { label: "Link Query" },
  { label: "Link Output" },
  { label: "PIC", sortKey: "executor_nik" },
  { label: "Tanggal", sortKey: "date_str" },
] as const;

const VALID_SORT_KEYS = new Set<string>(
  RECAP_COLUMN_DEFS.map((col) => col.sortKey).filter(Boolean) as RecapSortKey[]
);

export function isValidRecapSortKey(value: string): value is RecapSortKey {
  return VALID_SORT_KEYS.has(value);
}

function toValidIsoDate(year: number, month: number, day: number): string {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return "";
  if (month < 1 || month > 12 || day < 1 || day > 31) return "";
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return "";
  }
  const yyyy = String(year).padStart(4, "0");
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Parses YYYY-MM-DD (or YYYY-M-D), DD/MM/YYYY (or D/M/YYYY), or DD-MM-YYYY (or D-M-YYYY)
 * into a zero-padded YYYY-MM-DD string after validating the calendar date.
 */
export function parseFlexibleIsoDate(raw?: string | null): string {
  const val = String(raw ?? "").trim();
  if (!val) return "";

  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/.exec(val);
  if (isoMatch) {
    return toValidIsoDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  }

  const dmySlashMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(val);
  if (dmySlashMatch) {
    return toValidIsoDate(
      Number(dmySlashMatch[3]),
      Number(dmySlashMatch[2]),
      Number(dmySlashMatch[1])
    );
  }

  const dmyDashMatch = /^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(val);
  if (dmyDashMatch) {
    return toValidIsoDate(
      Number(dmyDashMatch[3]),
      Number(dmyDashMatch[2]),
      Number(dmyDashMatch[1])
    );
  }

  return "";
}

/**
 * Extracts a YYYY-MM-DD date from a RecapEntry, preferring `date_str` (activity date),
 * then falling back to `created_at` and `updated_at`.
 */
export function getRecapIsoDate(
  entry: Pick<RecapEntry, "date_str" | "created_at" | "updated_at">
): string {
  const candidates = [entry.date_str, entry.created_at, entry.updated_at];
  for (const raw of candidates) {
    const parsed = parseFlexibleIsoDate(raw);
    if (parsed) return parsed;
  }
  return "";
}

export function isRecapInDateRange(
  entry: Pick<RecapEntry, "date_str" | "created_at" | "updated_at">,
  range: DateRange
): boolean {
  if (!range.startDate && !range.endDate) return true;
  const iso = getRecapIsoDate(entry);
  if (!iso) return false;
  if (range.startDate && iso < range.startDate) return false;
  if (range.endDate && iso > range.endDate) return false;
  return true;
}

const MONTH_NAME_TO_NUM: Record<string, string> = {
  januari: "01",
  january: "01",
  jan: "01",
  februari: "02",
  february: "02",
  feb: "02",
  maret: "03",
  march: "03",
  mar: "03",
  april: "04",
  apr: "04",
  mei: "05",
  may: "05",
  juni: "06",
  june: "06",
  jun: "06",
  juli: "07",
  july: "07",
  jul: "07",
  agustus: "08",
  august: "08",
  agt: "08",
  aug: "08",
  september: "09",
  sep: "09",
  sept: "09",
  oktober: "10",
  october: "10",
  okt: "10",
  oct: "10",
  november: "11",
  nov: "11",
  desember: "12",
  december: "12",
  des: "12",
  dec: "12",
};

/**
 * Parses a period_month label (e.g. "Desember 2026" or "2026-12") into "YYYY-MM".
 */
export function parsePeriodMonthKey(raw?: string | null): string {
  const val = String(raw ?? "").trim();
  if (!val) return "";

  const ymMatch = /^(\d{4})-(\d{1,2})$/.exec(val);
  if (ymMatch) {
    const m = Number(ymMatch[2]);
    if (m >= 1 && m <= 12) {
      return `${ymMatch[1]}-${String(m).padStart(2, "0")}`;
    }
  }

  const nameMatch = /^([a-zA-Z]+)\s+(\d{4})$/.exec(val);
  if (nameMatch) {
    const monthNum = MONTH_NAME_TO_NUM[nameMatch[1].toLowerCase()];
    if (monthNum) {
      return `${nameMatch[2]}-${monthNum}`;
    }
  }

  return "";
}

export function getRecapColumnValue(
  entry: RecapEntry,
  key: RecapSortKey,
  usersByNik: Map<string, Pick<DtoUser | PublicDtoUser, "name">>
): string {
  if (key === "executor_nik") {
    const nik = entry.executor_nik?.trim() ?? "";
    if (!nik) return "";
    return (usersByNik.get(nik)?.name ?? nik).trim();
  }
  return String(entry[key] ?? "").trim();
}

export function matchesColumnFilters(
  entry: RecapEntry,
  columnFilters: RecapColumnFilters | undefined,
  usersByNik: Map<string, Pick<DtoUser | PublicDtoUser, "name">>,
  omitKey?: RecapSortKey
): boolean {
  if (!columnFilters) return true;
  for (const key of Object.keys(columnFilters) as RecapSortKey[]) {
    if (omitKey && key === omitKey) continue;
    const rule = columnFilters[key];
    if (!rule || rule.values.length === 0) continue;
    const val = getRecapColumnValue(entry, key, usersByNik);
    const valueSet = new Set(rule.values);
    if (rule.mode === "include" && !valueSet.has(val)) return false;
    if (rule.mode === "exclude" && valueSet.has(val)) return false;
  }
  return true;
}

export function getRecapColumnOptions(
  entries: RecapEntry[],
  key: RecapSortKey,
  usersByNik: Map<string, Pick<DtoUser | PublicDtoUser, "name">>,
  selectedValues: string[] = []
): RecapColumnOption[] {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    const val = getRecapColumnValue(entry, key, usersByNik);
    counts.set(val, (counts.get(val) ?? 0) + 1);
  }
  for (const sel of selectedValues) {
    if (!counts.has(sel)) {
      counts.set(sel, 0);
    }
  }

  const options: RecapColumnOption[] = Array.from(counts.entries()).map(([value, count]) => ({
    value,
    label: value === "" ? EMPTY_CELL_LABEL : value,
    count,
  }));

  options.sort((a, b) => {
    if (a.value === "" && b.value === "") return 0;
    if (a.value === "") return 1;
    if (b.value === "") return -1;

    if (key === "date_str") {
      const isoA = parseFlexibleIsoDate(a.value);
      const isoB = parseFlexibleIsoDate(b.value);
      if (isoA && isoB && isoA !== isoB) return isoA < isoB ? -1 : 1;
      if (isoA && !isoB) return -1;
      if (!isoA && isoB) return 1;
    }

    if (key === "period_month") {
      const mA = parsePeriodMonthKey(a.value);
      const mB = parsePeriodMonthKey(b.value);
      if (mA && mB && mA !== mB) return mA < mB ? -1 : 1;
      if (mA && !mB) return -1;
      if (!mA && mB) return 1;
    }

    return a.label.localeCompare(b.label, "id", { sensitivity: "base", numeric: true });
  });

  return options;
}

export function serializeColumnFilters(columnFilters: RecapColumnFilters): string {
  const cleaned: RecapColumnFilters = {};
  for (const key of Object.keys(columnFilters)) {
    if (!isValidRecapSortKey(key)) continue;
    const rule = columnFilters[key];
    if (!rule || (rule.mode !== "include" && rule.mode !== "exclude")) continue;
    if (!Array.isArray(rule.values) || rule.values.length === 0) continue;
    cleaned[key] = {
      mode: rule.mode,
      values: Array.from(new Set(rule.values.map((v) => String(v)))),
    };
  }
  return Object.keys(cleaned).length > 0 ? JSON.stringify(cleaned) : "";
}

export function parseColumnFiltersParam(raw?: string | null): RecapColumnFilters {
  const text = String(raw ?? "").trim();
  if (!text) return {};
  try {
    const parsed = JSON.parse(text) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: RecapColumnFilters = {};
    for (const [key, rule] of Object.entries(parsed as Record<string, unknown>)) {
      if (!isValidRecapSortKey(key)) continue;
      if (!rule || typeof rule !== "object" || Array.isArray(rule)) continue;
      const mode = (rule as Record<string, unknown>).mode;
      const values = (rule as Record<string, unknown>).values;
      if (mode !== "include" && mode !== "exclude") continue;
      if (!Array.isArray(values)) continue;
      const strValues = values.filter((v): v is string => typeof v === "string");
      if (strValues.length === 0) continue;
      out[key] = { mode, values: Array.from(new Set(strValues)) };
    }
    return out;
  } catch {
    return {};
  }
}

export function filterRecapEntries(
  entries: RecapEntry[],
  options: RecapFilterOptions
): RecapEntry[] {
  const monthFilter = options.monthFilter ?? "ALL";
  const picFilter = options.picFilter ?? "ALL";
  const dateRange = options.dateRange ?? { startDate: "", endDate: "" };
  const sq = (options.searchQuery ?? "").trim().toLowerCase();
  const usersByNik = options.usersByNik ?? new Map<string, Pick<DtoUser | PublicDtoUser, "name">>();

  return entries.filter((e) => {
    if (monthFilter !== "ALL" && e.period_month !== monthFilter) return false;
    if (picFilter !== "ALL" && e.executor_nik !== picFilter) return false;
    if (!isRecapInDateRange(e, dateRange)) return false;
    if (!matchesColumnFilters(e, options.columnFilters, usersByNik, options.omitColumnFilterKey)) {
      return false;
    }
    if (!sq) return true;
    return (
      e.title.toLowerCase().includes(sq) ||
      e.unit.toLowerCase().includes(sq) ||
      e.work_type.toLowerCase().includes(sq) ||
      e.description.toLowerCase().includes(sq) ||
      (e.source_ticket_id ?? "").toLowerCase().includes(sq) ||
      e.platform.toLowerCase().includes(sq) ||
      e.pillar.toLowerCase().includes(sq)
    );
  });
}

export function toggleRecapSort(
  current: RecapSortState | null,
  key: RecapSortKey
): RecapSortState | null {
  if (!current || current.key !== key) {
    return { key, dir: "asc" };
  }
  if (current.dir === "asc") {
    return { key, dir: "desc" };
  }
  return null;
}

function compareText(a: string, b: string): number {
  return a.localeCompare(b, "id", { sensitivity: "base", numeric: true });
}

export function sortRecapEntries(
  entries: RecapEntry[],
  sort: RecapSortState | null,
  usersByNik: Map<string, Pick<DtoUser | PublicDtoUser, "name">>
): RecapEntry[] {
  if (!sort) return [...entries];
  const factor = sort.dir === "asc" ? 1 : -1;

  return [...entries].sort((a, b) => {
    if (sort.key === "date_str") {
      const isoA = getRecapIsoDate(a);
      const isoB = getRecapIsoDate(b);
      if (!isoA && !isoB) return 0;
      if (!isoA) return 1;
      if (!isoB) return -1;
      if (isoA !== isoB) {
        return isoA < isoB ? -1 * factor : 1 * factor;
      }
      const createdA = String(a.created_at ?? "").trim();
      const createdB = String(b.created_at ?? "").trim();
      if (createdA === createdB) return 0;
      return createdA < createdB ? -1 * factor : 1 * factor;
    }

    const rawA = getRecapColumnValue(a, sort.key, usersByNik);
    const rawB = getRecapColumnValue(b, sort.key, usersByNik);
    if (!rawA && !rawB) return 0;
    if (!rawA) return 1;
    if (!rawB) return -1;

    if (sort.key === "period_month") {
      const monthA = parsePeriodMonthKey(rawA);
      const monthB = parsePeriodMonthKey(rawB);
      if (monthA && monthB) {
        if (monthA !== monthB) {
          return monthA < monthB ? -1 * factor : 1 * factor;
        }
        return 0;
      }
      if (monthA && !monthB) return -1;
      if (!monthA && monthB) return 1;
    }

    return compareText(rawA, rawB) * factor;
  });
}
