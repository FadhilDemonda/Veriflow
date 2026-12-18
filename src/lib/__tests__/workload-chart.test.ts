import { describe, expect, it } from "vitest";
import {
  buildRecapActivityBars,
  buildRequestActivityBars,
  normalizeActivityLabel,
} from "../workload-chart";
import type { RecapEntry, TicketSummary } from "@/types/domain";

function makeTicket(overrides: Partial<TicketSummary> = {}): TicketSummary {
  return {
    ticket_id: "TKT-1",
    source_type: "UNIT_REQUEST",
    period_month: "2026-12",
    work_scope: "UNIT KERJA",
    unit: "DTO",
    work_type: "VISUALISASI",
    title: "Test Ticket",
    description: "",
    pillar: "DIGITAL",
    platform: "POWER BI",
    analytics_type: "DESCRIPTIVE",
    query_doc_url: "",
    deliverable_url: "",
    requester_name: "Tester",
    requester_wa: "",
    executor_nik: "1001",
    date_str: "2026-12-01",
    status: "IN_PROGRESS",
    uat_token: "tok",
    revision_count: 0,
    current_uat_cycle: 0,
    updated_at: "2026-12-01T00:00:00Z",
    version: 1,
    work_task_total: 0,
    work_task_done: 0,
    uat_total: 0,
    uat_pass: 0,
    uat_fail: 0,
    ...overrides,
  };
}

function makeRecap(overrides: Partial<RecapEntry> = {}): RecapEntry {
  return {
    recap_id: "RCP-1",
    period_month: "2026-12",
    work_scope: "UNIT KERJA",
    unit: "DTO",
    work_type: "VISUALISASI",
    title: "Test Recap",
    description: "",
    pillar: "DIGITAL",
    platform: "POWER BI",
    analytics_type: "DESCRIPTIVE",
    query_doc_url: "",
    deliverable_url: "",
    executor_nik: "1001",
    date_str: "2026-12-01",
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    ...overrides,
  };
}

describe("normalizeActivityLabel", () => {
  it("uses primary label and collapses multiple spaces", () => {
    expect(normalizeActivityLabel("  Permintaan   Dashboard  ", "VISUALISASI")).toBe(
      "Permintaan Dashboard"
    );
  });

  it("falls back to secondary label when primary is empty or whitespace", () => {
    expect(normalizeActivityLabel("   ", "  VISUALISASI  ")).toBe("VISUALISASI");
    expect(normalizeActivityLabel(undefined, "APLIKASI")).toBe("APLIKASI");
  });

  it('returns "Tanpa Jenis" when both primary and fallback are empty', () => {
    expect(normalizeActivityLabel("", "   ")).toBe("Tanpa Jenis");
    expect(normalizeActivityLabel(null, null)).toBe("Tanpa Jenis");
  });
});

describe("buildRequestActivityBars", () => {
  const unfinished = [
    makeTicket({ ticket_id: "T-1", form_type: "Permintaan Dashboard", status: "IN_PROGRESS" }),
    makeTicket({ ticket_id: "T-2", form_type: "Permintaan Dashboard", status: "UAT_REVIEW" }),
    makeTicket({ ticket_id: "T-3", form_type: "", work_type: "APLIKASI", status: "REVISION" }),
  ];
  const done = [
    makeTicket({ ticket_id: "T-4", form_type: "Permintaan Dashboard", status: "DONE" }),
    makeTicket({ ticket_id: "T-5", form_type: "Permintaan Data", status: "DONE" }),
    makeTicket({ ticket_id: "T-6", form_type: "Alur", status: "DONE" }),
  ];

  it("aggregates stacked unfinished + done counts for ALL filter and sorts descending then alphabetically", () => {
    const bars = buildRequestActivityBars(unfinished, done, "ALL");
    expect(bars).toEqual([
      { label: "Permintaan Dashboard", total: 3, unfinished: 2, done: 1 },
      { label: "Alur", total: 1, unfinished: 0, done: 1 },
      { label: "APLIKASI", total: 1, unfinished: 1, done: 0 },
      { label: "Permintaan Data", total: 1, unfinished: 0, done: 1 },
    ]);
  });

  it("filters only unfinished items when filter is UNFINISHED", () => {
    const bars = buildRequestActivityBars(unfinished, done, "UNFINISHED");
    expect(bars).toEqual([
      { label: "Permintaan Dashboard", total: 2, unfinished: 2, done: 0 },
      { label: "APLIKASI", total: 1, unfinished: 1, done: 0 },
    ]);
  });

  it("filters only done items when filter is DONE", () => {
    const bars = buildRequestActivityBars(unfinished, done, "DONE");
    expect(bars).toEqual([
      { label: "Alur", total: 1, unfinished: 0, done: 1 },
      { label: "Permintaan Dashboard", total: 1, unfinished: 0, done: 1 },
      { label: "Permintaan Data", total: 1, unfinished: 0, done: 1 },
    ]);
  });

  it("handles empty arrays and single item", () => {
    expect(buildRequestActivityBars([], [], "ALL")).toEqual([]);
    expect(
      buildRequestActivityBars([makeTicket({ form_type: "Permintaan Form" })], [], "ALL")
    ).toEqual([{ label: "Permintaan Form", total: 1, unfinished: 1, done: 0 }]);
  });
});

describe("buildRecapActivityBars", () => {
  it("groups by work_type, maps blank to Tanpa Jenis, and sorts descending then alphabetically", () => {
    const recaps = [
      makeRecap({ recap_id: "R-1", work_type: "VISUALISASI" }),
      makeRecap({ recap_id: "R-2", work_type: "VISUALISASI" }),
      makeRecap({ recap_id: "R-3", work_type: "MAPPING" }),
      makeRecap({ recap_id: "R-4", work_type: "   " }),
    ];

    expect(buildRecapActivityBars(recaps)).toEqual([
      { label: "VISUALISASI", total: 2, unfinished: 0, done: 0 },
      { label: "MAPPING", total: 1, unfinished: 0, done: 0 },
      { label: "Tanpa Jenis", total: 1, unfinished: 0, done: 0 },
    ]);
  });

  it("returns empty array for empty input", () => {
    expect(buildRecapActivityBars([])).toEqual([]);
  });
});
