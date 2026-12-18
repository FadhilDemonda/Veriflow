import { describe, expect, it } from "vitest";
import {
  buildRecapFormStateFromTicket,
  getUnrecappedDoneTicketsForUser,
  resolveMaintenanceWorkType,
} from "../recap-prompt";
import type { Ticket, TicketSummary } from "@/types/domain";

function makeTicketSummary(overrides: Partial<TicketSummary> = {}): TicketSummary {
  return {
    ticket_id: "TKT-1",
    source_type: "UNIT_REQUEST",
    period_month: "Desember 2026",
    work_scope: "UNIT KERJA",
    unit: "DTO",
    work_type: "VISUALISASI",
    title: "Dashboard Kinerja",
    description: "Deskripsi singkat",
    pillar: "DIGITAL",
    platform: "POWER BI",
    analytics_type: "DESCRIPTIVE",
    query_doc_url: "",
    deliverable_url: "",
    requester_name: "Pemohon",
    requester_wa: "",
    executor_nik: "1001",
    date_str: "18/12/2026",
    status: "DONE",
    uat_token: "tok",
    revision_count: 0,
    current_uat_cycle: 1,
    updated_at: "2026-12-18T00:00:00Z",
    version: 1,
    work_task_total: 0,
    work_task_done: 0,
    uat_total: 1,
    uat_pass: 1,
    uat_fail: 0,
    ...overrides,
  };
}

describe("getUnrecappedDoneTicketsForUser", () => {
  const tickets: TicketSummary[] = [
    makeTicketSummary({ ticket_id: "T-1", status: "DONE", executor_nik: "1001" }),
    makeTicketSummary({ ticket_id: "T-2", status: "DONE", executor_nik: "1001" }),
    makeTicketSummary({ ticket_id: "T-3", status: "IN_PROGRESS", executor_nik: "1001" }),
    makeTicketSummary({ ticket_id: "T-4", status: "DONE", executor_nik: "1002" }),
    makeTicketSummary({ ticket_id: "T-5", status: "DONE", executor_nik: "" }),
  ];

  it("returns only DONE tickets belonging to userNik not in recappedTicketIds", () => {
    const recapped = new Set(["T-2"]);
    const result = getUnrecappedDoneTicketsForUser(tickets, recapped, "1001");
    expect(result.map((t) => t.ticket_id)).toEqual(["T-1"]);
  });

  it("returns empty array when userNik is empty or missing", () => {
    expect(getUnrecappedDoneTicketsForUser(tickets, new Set(), "")).toEqual([]);
    expect(getUnrecappedDoneTicketsForUser(tickets, new Set(), undefined)).toEqual([]);
  });
});

describe("resolveMaintenanceWorkType", () => {
  it("picks matching maintenance option from custom list", () => {
    expect(
      resolveMaintenanceWorkType([
        "VISUALISASI",
        "MAINTENANCE/ UPDATE (DATA ANALIS)",
        "MAINTENANCE/ UPDATE (BISNIS PROSES ANALIS)",
      ])
    ).toBe("MAINTENANCE/ UPDATE (DATA ANALIS)");

    expect(resolveMaintenanceWorkType(["VISUALISASI", "Custom Maintenance"])).toBe(
      "Custom Maintenance"
    );
  });

  it('falls back to "UPDATE / MAINTENANCE" when no match exists', () => {
    expect(resolveMaintenanceWorkType(["VISUALISASI", "MAPPING"])).toBe("UPDATE / MAINTENANCE");
    expect(resolveMaintenanceWorkType()).toBe("UPDATE / MAINTENANCE");
  });
});

describe("buildRecapFormStateFromTicket", () => {
  const baseTicket: Ticket = {
    ...makeTicketSummary({
      ticket_id: "TKT-99",
      form_type: "Permintaan Data",
      work_type: "VISUALISASI",
      period_month: "November 2026",
      date_str: "10/11/2026",
      executor_nik: "1001",
    }),
  };

  it("maps Permintaan Data to PERMINTAAN DATA SET in normal mode", () => {
    const state = buildRecapFormStateFromTicket(baseTicket, {
      jenisKegiatanOptions: ["VISUALISASI", "PERMINTAAN DATA SET"],
    });
    expect(state.source_ticket_id).toBe("TKT-99");
    expect(state.work_type).toBe("PERMINTAAN DATA SET");
    expect(state.period_month).toBe("November 2026");
    expect(state.date_str).toBe("10/11/2026");
    expect(state.executor_nik).toBe("1001");
  });

  it("sets maintenance work_type and current period/date when isMaintenance is true", () => {
    const state = buildRecapFormStateFromTicket(baseTicket, {
      isMaintenance: true,
      jenisKegiatanOptions: ["VISUALISASI", "MAINTENANCE/ UPDATE (DATA ANALIS)"],
    });
    expect(state.work_type).toBe("MAINTENANCE/ UPDATE (DATA ANALIS)");
    expect(state.source_ticket_id).toBe("TKT-99");
    expect(state.date_str).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
  });
});
