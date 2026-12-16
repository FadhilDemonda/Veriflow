import { describe, expect, it } from "vitest";
import { getCurrentMonthKey, getCurrentMonthRange, isTicketInDateRange, isTicketInMonth } from "../date-filter";
import {
  DEFAULT_UAT_CRITERIA_BY_FORM_TYPE,
  DEFAULT_WORK_TASKS_BY_FORM_TYPE,
  getDefaultNeededDate,
  getDefaultRecapWorkTypeForTicket,
  getDefaultUatCriteriaForFormType,
  getDefaultWorkTasksForFormType,
  getFormPayloadLabel,
  getPriorityHint,
} from "../form-templates";

describe("date-filter", () => {
  it("builds default range from day 1 to last day of month", () => {
    const feb2024 = getCurrentMonthRange(new Date(2024, 1, 15));
    expect(feb2024).toEqual({ startDate: "2024-02-01", endDate: "2024-02-29" });

    const dec2026 = getCurrentMonthRange(new Date(2026, 11, 9));
    expect(dec2026).toEqual({ startDate: "2026-12-01", endDate: "2026-12-31" });
  });

  it("filters tickets using created_at or DD/MM/YYYY date_str", () => {
    const range = { startDate: "2026-12-01", endDate: "2026-12-31" };
    expect(
      isTicketInDateRange(
        { created_at: "2026-12-09T02:00:00Z", date_str: "", updated_at: "" },
        range
      )
    ).toBe(true);
    expect(
      isTicketInDateRange(
        { created_at: "", date_str: "15/11/2026", updated_at: "" },
        range
      )
    ).toBe(false);
  });

  it("builds current month key and filters tickets by month", () => {
    expect(getCurrentMonthKey(new Date(2026, 11, 9))).toBe("2026-12");
    expect(
      isTicketInMonth({ created_at: "2026-12-09T02:00:00Z", date_str: "", updated_at: "" }, "2026-12")
    ).toBe(true);
    expect(
      isTicketInMonth({ created_at: "", date_str: "15/11/2026", updated_at: "" }, "2026-12")
    ).toBe(false);
    expect(
      isTicketInMonth({ created_at: "", date_str: "15/11/2026", updated_at: "" }, "")
    ).toBe(true);
  });
});

describe("getDefaultUatCriteriaForFormType", () => {
  it("returns default UAT criteria for all 4 RequestFormType values", () => {
    expect(getDefaultUatCriteriaForFormType("Permintaan Dashboard")).toEqual(
      DEFAULT_UAT_CRITERIA_BY_FORM_TYPE["Permintaan Dashboard"]
    );
    expect(getDefaultUatCriteriaForFormType("Permintaan Data")).toEqual(
      DEFAULT_UAT_CRITERIA_BY_FORM_TYPE["Permintaan Data"]
    );
    expect(getDefaultUatCriteriaForFormType("Permintaan Form")).toEqual(
      DEFAULT_UAT_CRITERIA_BY_FORM_TYPE["Permintaan Form"]
    );
    expect(getDefaultUatCriteriaForFormType("Alur")).toEqual(
      DEFAULT_UAT_CRITERIA_BY_FORM_TYPE.Alur
    );
  });

  it("returns a fresh copy so mutating the result does not mutate defaults", () => {
    const items = getDefaultUatCriteriaForFormType("Permintaan Dashboard");
    items.push("Extra item");
    expect(getDefaultUatCriteriaForFormType("Permintaan Dashboard")).not.toContain("Extra item");
  });

  it("returns an empty array for unknown or empty formType", () => {
    expect(getDefaultUatCriteriaForFormType("")).toEqual([]);
    expect(getDefaultUatCriteriaForFormType(undefined)).toEqual([]);
    expect(getDefaultUatCriteriaForFormType("Lainnya")).toEqual([]);
  });

  it("maps form_payload keys to Indonesian labels", () => {
    expect(getFormPayloadLabel("requester_role")).toBe("Jabatan Pemohon");
    expect(getFormPayloadLabel("period_mode")).toBe("Periode Data");
    expect(getFormPayloadLabel("dashboard_rows")).toBe("Cakupan Data & Insight");
    expect(getFormPayloadLabel("custom_field")).toBe("custom field");
  });
});

describe("getDefaultWorkTasksForFormType", () => {
  it("returns default work tasks for all 4 RequestFormType values", () => {
    expect(getDefaultWorkTasksForFormType("Permintaan Dashboard")).toEqual(
      DEFAULT_WORK_TASKS_BY_FORM_TYPE["Permintaan Dashboard"]
    );
    expect(getDefaultWorkTasksForFormType("Permintaan Data")).toEqual(
      DEFAULT_WORK_TASKS_BY_FORM_TYPE["Permintaan Data"]
    );
    expect(getDefaultWorkTasksForFormType("Permintaan Form")).toEqual(
      DEFAULT_WORK_TASKS_BY_FORM_TYPE["Permintaan Form"]
    );
    expect(getDefaultWorkTasksForFormType("Alur")).toEqual(
      DEFAULT_WORK_TASKS_BY_FORM_TYPE.Alur
    );
  });

  it("returns a fresh copy and empty array for unknown/empty formType", () => {
    const items = getDefaultWorkTasksForFormType("Permintaan Dashboard");
    items.push("Extra task");
    expect(getDefaultWorkTasksForFormType("Permintaan Dashboard")).not.toContain("Extra task");
    expect(getDefaultWorkTasksForFormType("")).toEqual([]);
    expect(getDefaultWorkTasksForFormType(undefined)).toEqual([]);
  });
});

describe("priority helpers", () => {
  it("computes default needed_date offsets for Tinggi, Sedang, Rendah", () => {
    const base = new Date(2026, 11, 14);
    expect(getDefaultNeededDate("Tinggi", base)).toBe("2026-12-14");
    expect(getDefaultNeededDate("Sedang", base)).toBe("2026-12-16");
    expect(getDefaultNeededDate("Rendah", base)).toBe("2026-12-19");
    expect(getDefaultNeededDate("", base)).toBe("2026-12-16");
  });

  it("returns priority hints for known values", () => {
    expect(getPriorityHint("Tinggi")).toBe("Butuh hari ini");
    expect(getPriorityHint("Sedang")).toBe("Maks. 2 hari kerja");
    expect(getPriorityHint("Rendah")).toBe("Maks. 5 hari kerja");
    expect(getPriorityHint("Lainnya")).toBe("");
  });
});

describe("getDefaultRecapWorkTypeForTicket", () => {
  it("defaults Permintaan Data to PERMINTAAN DATA SET instead of VISUALISASI", () => {
    expect(getDefaultRecapWorkTypeForTicket("Permintaan Data", "VISUALISASI")).toBe(
      "PERMINTAAN DATA SET"
    );
    expect(
      getDefaultRecapWorkTypeForTicket("Permintaan Data", "VISUALISASI", [
        "VISUALISASI",
        "PERMINTAAN DATASET",
      ])
    ).toBe("PERMINTAAN DATASET");
  });

  it("keeps fallbackWorkType for other form types or empty formType", () => {
    expect(getDefaultRecapWorkTypeForTicket("Permintaan Dashboard", "VISUALISASI")).toBe(
      "VISUALISASI"
    );
    expect(getDefaultRecapWorkTypeForTicket(undefined, "APLIKASI")).toBe("APLIKASI");
    expect(getDefaultRecapWorkTypeForTicket("", "APLIKASI")).toBe("APLIKASI");
  });
});
