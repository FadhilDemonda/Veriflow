import { describe, expect, it } from "vitest";
import {
  parseFormConfigFromSheet,
  parseRecapMasterFromSheet,
  parseRemindersFromSheet,
  parseUatCriteriaFromSheet,
  parseUnitsFromSheet,
} from "../master-data";
import { DEFAULT_RECAP_MASTER } from "../form-templates";
import type { SheetRowRecord } from "../repo/sheets-client";

function makeRow(rowNumber: number, data: Record<string, string>): SheetRowRecord {
  return { rowNumber, data };
}

describe("parseUnitsFromSheet", () => {
  it("parses units when header row is 'unit', trims, and deduplicates", () => {
    const rows = [
      makeRow(2, { unit: " IGD " }),
      makeRow(3, { unit: "Rawat Jalan" }),
      makeRow(4, { unit: "" }),
      makeRow(5, { unit: "IGD" }),
    ];
    expect(parseUnitsFromSheet(["unit"], rows)).toEqual(["IGD", "Rawat Jalan"]);
  });

  it("includes first row value if Unit sheet has no header row", () => {
    const rows = [makeRow(2, { Manajemen: "IGD" }), makeRow(3, { Manajemen: "Farmasi" })];
    expect(parseUnitsFromSheet(["Manajemen"], rows)).toEqual(["Manajemen", "IGD", "Farmasi"]);
  });
});

describe("parseRemindersFromSheet", () => {
  it("filters by form_type case-insensitively, excludes inactive, and sorts by order_no", () => {
    const rows = [
      makeRow(2, {
        form_type: "Permintaan Dashboard",
        order_no: "3",
        reminder_title: "Buat chart",
        is_active: "true",
      }),
      makeRow(3, {
        form_type: "permintaan dashboard",
        order_no: "1",
        reminder_title: "Mapping data",
        is_active: "TRUE",
      }),
      makeRow(4, {
        form_type: "Permintaan Dashboard",
        order_no: "2",
        reminder_title: "Nonaktif",
        is_active: "false",
      }),
      makeRow(5, {
        form_type: "Permintaan Dashboard",
        order_no: "4",
        reminder_title: "Zero flag",
        is_active: "0",
      }),
      makeRow(6, {
        form_type: "Jotform",
        order_no: "1",
        reminder_title: "Susun pertanyaan",
        is_active: "true",
      }),
    ];

    expect(parseRemindersFromSheet(rows, "Permintaan Dashboard")).toEqual([
      "Mapping data",
      "Buat chart",
    ]);
  });
});

describe("parseUatCriteriaFromSheet", () => {
  it("filters by form_type, skips empty criteria, and sorts by order_no", () => {
    const rows = [
      makeRow(2, {
        form_type: "Permintaan Data",
        order_no: "2",
        criterion: "Kolom lengkap",
      }),
      makeRow(3, {
        form_type: "Permintaan Data",
        order_no: "1",
        criterion: "Angka akurat",
      }),
      makeRow(4, {
        form_type: "Permintaan Data",
        order_no: "3",
        criterion: "   ",
      }),
      makeRow(5, {
        form_type: "Alur",
        order_no: "1",
        criterion: "Urutan sesuai SOP",
      }),
    ];

    expect(parseUatCriteriaFromSheet(rows, "permintaan data")).toEqual([
      "Angka akurat",
      "Kolom lengkap",
    ]);
  });
});

describe("parseFormConfigFromSheet", () => {
  it("extracts formTypes, fieldLabels, fieldOptions and preserves units from Unit tab", () => {
    const rows = [
      makeRow(2, {
        form_type: "Permintaan Dashboard",
        work_type: "VISUALISASI",
        subtitle: "Sub custom dashboard",
        field_key: "priority",
        field_label: "Tingkat Prioritas",
        input_type: "select",
        options: "Kritis | Tinggi | Sedang",
      }),
      makeRow(3, {
        form_type: "Permintaan Dashboard",
        work_type: "VISUALISASI",
        subtitle: "Sub custom dashboard",
        field_key: "unit",
        field_label: "Unit Pemohon",
        input_type: "select",
        options: "OLD1 | OLD2",
      }),
      makeRow(4, {
        form_type: "Permintaan Form",
        work_type: "APLIKASI",
        subtitle: "Sub form baru",
        field_key: "form_outputs",
        field_label: "Output",
        input_type: "checkbox_group",
        options: "Sheets | PDF",
      }),
    ];

    const config = parseFormConfigFromSheet(rows, ["IGD", "Farmasi", "Casemix"]);
    expect(config.units).toEqual(["IGD", "Farmasi", "Casemix"]);
    expect(config.formTypes).toEqual([
      {
        value: "Permintaan Dashboard",
        label: "Permintaan Dashboard",
        workType: "VISUALISASI",
        subtitle: "Sub custom dashboard",
      },
      {
        value: "Permintaan Form",
        label: "Permintaan Form",
        workType: "APLIKASI",
        subtitle: "Sub form baru",
      },
    ]);
    expect(config.fieldLabels.priority).toBe("Tingkat Prioritas");
    expect(config.fieldOptions.priority).toEqual(["Kritis", "Tinggi", "Sedang"]);
    expect(config.fieldOptions.form_outputs).toEqual(["Sheets", "PDF"]);
  });
});

describe("parseRecapMasterFromSheet", () => {
  it("extracts deduplicated recap master columns and falls back to defaults for empty columns", () => {
    const rows = [
      makeRow(2, {
        ruang_lingkup: "TIM",
        jenis_kegiatan: "VISUALISASI",
        digitalisasi: "DIGITAL",
        jenis_digital: "SUPERSET",
        analisis: "",
      }),
      makeRow(3, {
        ruang_lingkup: "UNIT PELAYANAN",
        jenis_kegiatan: "VISUALISASI",
        digitalisasi: "MANUAL",
        jenis_digital: "STREAMLIT",
        analisis: "",
      }),
    ];

    const res = parseRecapMasterFromSheet(rows, ["IGD", "Gizi"]);
    expect(res.units).toEqual(["IGD", "Gizi"]);
    expect(res.ruang_lingkup).toEqual(["TIM", "UNIT PELAYANAN"]);
    expect(res.jenis_kegiatan).toEqual(["VISUALISASI"]);
    expect(res.digitalisasi).toEqual(["DIGITAL", "MANUAL"]);
    expect(res.jenis_digital).toEqual(["SUPERSET", "STREAMLIT"]);
    expect(res.analisis).toEqual([...DEFAULT_RECAP_MASTER.analisis]);
  });
});
