import { describe, expect, it } from "vitest";
import type { RecapEntry } from "@/types/domain";
import {
  EMPTY_CELL_LABEL,
  RECAP_COLUMN_DEFS,
  filterRecapEntries,
  getRecapColumnOptions,
  getRecapIsoDate,
  isRecapInDateRange,
  isValidRecapSortKey,
  matchesColumnFilters,
  parseColumnFiltersParam,
  parseFlexibleIsoDate,
  parsePeriodMonthKey,
  serializeColumnFilters,
  sortRecapEntries,
  toggleRecapSort,
} from "../recap-table";
import { RECAP_HEADERS } from "../workflow";

function makeRecap(overrides: Partial<RecapEntry> = {}): RecapEntry {
  return {
    recap_id: "RCP-1",
    source_ticket_id: "DTO-1",
    period_month: "Desember 2026",
    work_scope: "TIM",
    unit: "IGD",
    work_type: "VISUALISASI",
    title: "Dashboard Kunjungan",
    description: "Ringkasan kunjungan harian",
    pillar: "DIGITAL",
    platform: "SUPERSET",
    analytics_type: "DESCRIPTIVE",
    query_doc_url: "",
    deliverable_url: "",
    executor_nik: "1001",
    date_str: "09/12/2026",
    created_at: "2026-12-09T02:00:00.000Z",
    updated_at: "2026-12-09T02:00:00.000Z",
    ...overrides,
  };
}

describe("RECAP_COLUMN_DEFS", () => {
  it("matches RECAP_HEADERS in count and order", () => {
    expect(RECAP_COLUMN_DEFS.map((c) => c.label)).toEqual([...RECAP_HEADERS]);
    expect(isValidRecapSortKey("date_str")).toBe(true);
    expect(isValidRecapSortKey("query_doc_url")).toBe(false);
    expect(isValidRecapSortKey("unknown")).toBe(false);
  });
});

describe("parseFlexibleIsoDate & getRecapIsoDate", () => {
  it("parses DD/MM/YYYY, D/M/YYYY, YYYY-MM-DD, and DD-MM-YYYY", () => {
    expect(parseFlexibleIsoDate("09/12/2026")).toBe("2026-12-09");
    expect(parseFlexibleIsoDate("5/1/2026")).toBe("2026-01-05");
    expect(parseFlexibleIsoDate("2026-12-09T08:30:00Z")).toBe("2026-12-09");
    expect(parseFlexibleIsoDate("03-11-2026")).toBe("2026-11-03");
  });

  it("rejects invalid calendar dates and garbage strings", () => {
    expect(parseFlexibleIsoDate("31/02/2026")).toBe("");
    expect(parseFlexibleIsoDate("2026-13-01")).toBe("");
    expect(parseFlexibleIsoDate("invalid")).toBe("");
    expect(parseFlexibleIsoDate("")).toBe("");
  });

  it("prefers date_str over created_at and falls back to created_at when date_str is empty", () => {
    const withDateStr = makeRecap({
      date_str: "03/12/2026",
      created_at: "2026-12-09T02:56:59.013Z",
    });
    expect(getRecapIsoDate(withDateStr)).toBe("2026-12-03");

    const withoutDateStr = makeRecap({
      date_str: "",
      created_at: "2026-11-20T10:00:00.000Z",
    });
    expect(getRecapIsoDate(withoutDateStr)).toBe("2026-11-20");
  });
});

describe("isRecapInDateRange", () => {
  const entry = makeRecap({ date_str: "15/12/2026" });

  it("handles empty, start-only, end-only, inclusive, and inverted ranges", () => {
    expect(isRecapInDateRange(entry, { startDate: "", endDate: "" })).toBe(true);
    expect(isRecapInDateRange(entry, { startDate: "2026-12-15", endDate: "" })).toBe(true);
    expect(isRecapInDateRange(entry, { startDate: "", endDate: "2026-12-15" })).toBe(true);
    expect(isRecapInDateRange(entry, { startDate: "2026-12-01", endDate: "2026-12-31" })).toBe(true);
    expect(isRecapInDateRange(entry, { startDate: "2026-12-16", endDate: "2026-12-31" })).toBe(false);
    expect(isRecapInDateRange(entry, { startDate: "2026-12-20", endDate: "2026-12-10" })).toBe(false);
  });

  it("excludes undated entries when a date range is active", () => {
    const undated = makeRecap({ date_str: "", created_at: "", updated_at: "" });
    expect(isRecapInDateRange(undated, { startDate: "", endDate: "" })).toBe(true);
    expect(isRecapInDateRange(undated, { startDate: "2026-12-01", endDate: "" })).toBe(false);
  });
});

describe("parsePeriodMonthKey", () => {
  it("parses Indonesian, English, and numeric month strings", () => {
    expect(parsePeriodMonthKey("Desember 2026")).toBe("2026-12");
    expect(parsePeriodMonthKey("Mei 2026")).toBe("2026-05");
    expect(parsePeriodMonthKey("Agustus 2026")).toBe("2026-08");
    expect(parsePeriodMonthKey("Okt 2026")).toBe("2026-10");
    expect(parsePeriodMonthKey("2026-03")).toBe("2026-03");
    expect(parsePeriodMonthKey("Lainnya")).toBe("");
  });
});

describe("toggleRecapSort", () => {
  it("cycles null -> asc -> desc -> null and resets to asc on column switch", () => {
    const s1 = toggleRecapSort(null, "date_str");
    expect(s1).toEqual({ key: "date_str", dir: "asc" });

    const s2 = toggleRecapSort(s1, "date_str");
    expect(s2).toEqual({ key: "date_str", dir: "desc" });

    const s3 = toggleRecapSort(s2, "date_str");
    expect(s3).toBeNull();

    const s4 = toggleRecapSort(s2, "unit");
    expect(s4).toEqual({ key: "unit", dir: "asc" });
  });
});

describe("sortRecapEntries", () => {
  const userMap = new Map([
    ["1001", { name: "Zaki" }],
    ["1002", { name: "Andi" }],
  ]);

  it("sorts date_str chronologically ASC/DESC with created_at tie-breaker and sinks empty dates", () => {
    const a = makeRecap({ recap_id: "A", date_str: "09/12/2026", created_at: "2026-12-09T05:00:00Z" });
    const b = makeRecap({ recap_id: "B", date_str: "02/01/2027", created_at: "2027-01-02T01:00:00Z" });
    const c = makeRecap({ recap_id: "C", date_str: "09/12/2026", created_at: "2026-12-09T01:00:00Z" });
    const empty = makeRecap({ recap_id: "E", date_str: "", created_at: "", updated_at: "" });

    const input = [a, b, empty, c];
    const asc = sortRecapEntries(input, { key: "date_str", dir: "asc" }, userMap);
    expect(asc.map((x) => x.recap_id)).toEqual(["C", "A", "B", "E"]);

    const desc = sortRecapEntries(input, { key: "date_str", dir: "desc" }, userMap);
    expect(desc.map((x) => x.recap_id)).toEqual(["B", "A", "C", "E"]);

    // Input array is not mutated
    expect(input.map((x) => x.recap_id)).toEqual(["A", "B", "E", "C"]);
  });

  it("sorts period_month chronologically rather than alphabetically", () => {
    const jan = makeRecap({ recap_id: "JAN", period_month: "Januari 2026" });
    const feb = makeRecap({ recap_id: "FEB", period_month: "Februari 2026" });
    const des = makeRecap({ recap_id: "DES", period_month: "Desember 2026" });

    const asc = sortRecapEntries([des, feb, jan], { key: "period_month", dir: "asc" }, userMap);
    expect(asc.map((x) => x.recap_id)).toEqual(["JAN", "FEB", "DES"]);

    const desc = sortRecapEntries([jan, feb, des], { key: "period_month", dir: "desc" }, userMap);
    expect(desc.map((x) => x.recap_id)).toEqual(["DES", "FEB", "JAN"]);
  });

  it("sorts executor_nik by resolved PIC display name and sinks empty PIC", () => {
    const zaki = makeRecap({ recap_id: "Z", executor_nik: "1001" });
    const andi = makeRecap({ recap_id: "A", executor_nik: "1002" });
    const none = makeRecap({ recap_id: "N", executor_nik: "" });

    const asc = sortRecapEntries([zaki, none, andi], { key: "executor_nik", dir: "asc" }, userMap);
    expect(asc.map((x) => x.recap_id)).toEqual(["A", "Z", "N"]);

    const desc = sortRecapEntries([andi, none, zaki], { key: "executor_nik", dir: "desc" }, userMap);
    expect(desc.map((x) => x.recap_id)).toEqual(["Z", "A", "N"]);
  });

  it("sorts text columns case-insensitively and preserves order when sort is null", () => {
    const r1 = makeRecap({ recap_id: "1", unit: "rekam medis" });
    const r2 = makeRecap({ recap_id: "2", unit: "Farmasi" });
    const r3 = makeRecap({ recap_id: "3", unit: "" });

    expect(sortRecapEntries([r1, r2, r3], null, userMap).map((x) => x.recap_id)).toEqual(["1", "2", "3"]);
    expect(
      sortRecapEntries([r1, r2, r3], { key: "unit", dir: "asc" }, userMap).map((x) => x.recap_id)
    ).toEqual(["2", "1", "3"]);
    expect(
      sortRecapEntries([r1, r2, r3], { key: "unit", dir: "desc" }, userMap).map((x) => x.recap_id)
    ).toEqual(["1", "2", "3"]);
  });
});

describe("filterRecapEntries", () => {
  it("applies monthFilter, picFilter, dateRange, and searchQuery together", () => {
    const e1 = makeRecap({
      recap_id: "1",
      period_month: "Desember 2026",
      executor_nik: "1001",
      date_str: "05/12/2026",
      title: "Dashboard IGD",
    });
    const e2 = makeRecap({
      recap_id: "2",
      period_month: "Desember 2026",
      executor_nik: "1002",
      date_str: "10/12/2026",
      title: "Dashboard Farmasi",
    });
    const e3 = makeRecap({
      recap_id: "3",
      period_month: "November 2026",
      executor_nik: "1001",
      date_str: "20/11/2026",
      title: "Dashboard IGD Lama",
    });

    const res = filterRecapEntries([e1, e2, e3], {
      monthFilter: "Desember 2026",
      picFilter: "1001",
      dateRange: { startDate: "2026-12-01", endDate: "2026-12-31" },
      searchQuery: "igd",
    });
    expect(res.map((x) => x.recap_id)).toEqual(["1"]);
  });
});

describe("column filters & options", () => {
  const userMap = new Map([
    ["1001", { name: "Zaki" }],
    ["1002", { name: "Andi" }],
  ]);

  const rows = [
    makeRecap({ recap_id: "1", platform: "SUPERSET", unit: "IGD", executor_nik: "1001" }),
    makeRecap({ recap_id: "2", platform: "WEB", unit: "Farmasi", executor_nik: "1002" }),
    makeRecap({ recap_id: "3", platform: "", unit: "IGD", executor_nik: "" }),
  ];

  it("extracts distinct options with counts, empty label at bottom, and preserves zero-count selectedValues", () => {
    const opts = getRecapColumnOptions(rows, "platform", userMap, ["LOOKER"]);
    expect(opts).toEqual([
      { value: "LOOKER", label: "LOOKER", count: 0 },
      { value: "SUPERSET", label: "SUPERSET", count: 1 },
      { value: "WEB", label: "WEB", count: 1 },
      { value: "", label: EMPTY_CELL_LABEL, count: 1 },
    ]);
  });

  it("filters by include, exclude, empty value, resolved PIC name, and omitColumnFilterKey", () => {
    expect(
      filterRecapEntries(rows, {
        columnFilters: { platform: { mode: "include", values: ["SUPERSET", ""] } },
        usersByNik: userMap,
      }).map((r) => r.recap_id)
    ).toEqual(["1", "3"]);

    expect(
      filterRecapEntries(rows, {
        columnFilters: {
          unit: { mode: "exclude", values: ["Farmasi"] },
          executor_nik: { mode: "include", values: ["Zaki"] },
        },
        usersByNik: userMap,
      }).map((r) => r.recap_id)
    ).toEqual(["1"]);

    expect(
      filterRecapEntries(rows, {
        columnFilters: {
          unit: { mode: "include", values: ["IGD"] },
          platform: { mode: "include", values: ["SUPERSET"] },
        },
        usersByNik: userMap,
        omitColumnFilterKey: "platform",
      }).map((r) => r.recap_id)
    ).toEqual(["1", "3"]);

    expect(
      matchesColumnFilters(rows[0], { platform: { mode: "include", values: [] } }, userMap)
    ).toBe(true);
  });

  it("serializes and parses colFilters query param safely", () => {
    const serialized = serializeColumnFilters({
      platform: { mode: "include", values: ["SUPERSET", "WEB"] },
      unit: { mode: "exclude", values: [] },
    });
    expect(parseColumnFiltersParam(serialized)).toEqual({
      platform: { mode: "include", values: ["SUPERSET", "WEB"] },
    });
    expect(parseColumnFiltersParam("not-json")).toEqual({});
    expect(
      parseColumnFiltersParam(
        JSON.stringify({
          invalid_key: { mode: "include", values: ["A"] },
          platform: { mode: "bad", values: ["SUPERSET"] },
          unit: { mode: "exclude", values: ["IGD"] },
        })
      )
    ).toEqual({
      unit: { mode: "exclude", values: ["IGD"] },
    });
  });
});
