import { getUnitOptionsFromExcel } from "./excel-units";
import {
  DATA_FORMAT_OPTIONS,
  DATA_PURPOSE_OPTIONS,
  DEFAULT_RECAP_MASTER,
  FORM_FIELD_TYPES,
  FORM_OUTPUT_OPTIONS,
  FORM_PAYLOAD_LABELS,
  PRIORITY_OPTIONS,
  REQUESTER_ROLE_OPTIONS,
  REQUEST_FORM_TYPES,
  getDefaultUatCriteriaForFormType,
  getDefaultWorkTasksForFormType,
} from "./form-templates";
import { readTabRowsOptional, type SheetRowRecord } from "./repo/sheets-client";

export interface MasterFormTypeOption {
  value: string;
  label: string;
  workType: "VISUALISASI" | "APLIKASI";
  subtitle: string;
}

export interface MasterFormConfig {
  units: string[];
  formTypes: MasterFormTypeOption[];
  fieldLabels: Record<string, string>;
  fieldOptions: {
    requester_role: string[];
    priority: string[];
    form_fields: string[];
    form_outputs: string[];
    data_purpose: string[];
    output_format: string[];
  };
}

const UNIT_HEADER_REGEX = /^(no|unit|nama unit|unit \/ instalasi|daftar unit)$/i;

function splitOptions(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);
}

function defaultFormConfig(units: string[]): MasterFormConfig {
  return {
    units,
    formTypes: REQUEST_FORM_TYPES.map((ft) => ({ ...ft })),
    fieldLabels: { ...FORM_PAYLOAD_LABELS },
    fieldOptions: {
      requester_role: [...REQUESTER_ROLE_OPTIONS],
      priority: [...PRIORITY_OPTIONS],
      form_fields: [...FORM_FIELD_TYPES],
      form_outputs: [...FORM_OUTPUT_OPTIONS],
      data_purpose: [...DATA_PURPOSE_OPTIONS],
      output_format: [...DATA_FORMAT_OPTIONS],
    },
  };
}

export function parseUnitsFromSheet(headers: string[], rows: SheetRowRecord[]): string[] {
  const key = headers.find((h) => h.trim().toLowerCase() === "unit") ?? headers[0] ?? "unit";
  const result: string[] = [];
  const seen = new Set<string>();

  const firstHeader = headers[0]?.trim() ?? "";
  if (firstHeader && !UNIT_HEADER_REGEX.test(firstHeader)) {
    seen.add(firstHeader);
    result.push(firstHeader);
  }

  for (const row of rows) {
    const val = (row.data[key] ?? "").trim();
    if (!val || seen.has(val)) continue;
    seen.add(val);
    result.push(val);
  }

  return result;
}

export function parseFormConfigFromSheet(
  rows: SheetRowRecord[],
  units: string[]
): MasterFormConfig {
  const base = defaultFormConfig(units);
  if (rows.length === 0) return base;

  const formTypes: MasterFormTypeOption[] = [];
  const seenTypes = new Set<string>();
  const fieldLabels: Record<string, string> = { ...base.fieldLabels };
  const fieldOptions = { ...base.fieldOptions };

  for (const row of rows) {
    const formType = (row.data.form_type ?? "").trim();
    if (formType && !seenTypes.has(formType)) {
      seenTypes.add(formType);
      const rawWorkType = (row.data.work_type ?? "").trim().toUpperCase();
      const workType: "VISUALISASI" | "APLIKASI" =
        rawWorkType === "APLIKASI" ? "APLIKASI" : "VISUALISASI";
      const subtitle = (row.data.subtitle ?? "").trim();
      formTypes.push({
        value: formType,
        label: formType,
        workType,
        subtitle,
      });
    }

    const fieldKey = (row.data.field_key ?? "").trim();
    const fieldLabel = (row.data.field_label ?? "").trim();
    if (fieldKey && fieldLabel) {
      fieldLabels[fieldKey] = fieldLabel;
    }

    if (
      fieldKey === "requester_role" ||
      fieldKey === "priority" ||
      fieldKey === "form_fields" ||
      fieldKey === "form_outputs" ||
      fieldKey === "data_purpose" ||
      fieldKey === "output_format"
    ) {
      const parsedOpts = splitOptions(row.data.options);
      if (parsedOpts.length > 0) {
        fieldOptions[fieldKey] = parsedOpts;
      }
    }
  }

  return {
    units,
    formTypes: formTypes.length > 0 ? formTypes : base.formTypes,
    fieldLabels,
    fieldOptions,
  };
}

export function parseRemindersFromSheet(rows: SheetRowRecord[], formType: string): string[] {
  const target = formType.trim().toLowerCase();
  if (!target) return [];

  return rows
    .filter((row) => {
      const rowType = (row.data.form_type ?? "").trim().toLowerCase();
      if (rowType !== target) return false;
      const active = (row.data.is_active ?? "").trim().toLowerCase();
      return active !== "false" && active !== "0";
    })
    .sort((a, b) => {
      const oa = Number.parseInt(a.data.order_no ?? "", 10) || 0;
      const ob = Number.parseInt(b.data.order_no ?? "", 10) || 0;
      return oa - ob;
    })
    .map((row) => (row.data.reminder_title ?? "").trim())
    .filter(Boolean);
}

export function parseUatCriteriaFromSheet(rows: SheetRowRecord[], formType: string): string[] {
  const target = formType.trim().toLowerCase();
  if (!target) return [];

  return rows
    .filter((row) => (row.data.form_type ?? "").trim().toLowerCase() === target)
    .sort((a, b) => {
      const oa = Number.parseInt(a.data.order_no ?? "", 10) || 0;
      const ob = Number.parseInt(b.data.order_no ?? "", 10) || 0;
      return oa - ob;
    })
    .map((row) => (row.data.criterion ?? "").trim())
    .filter(Boolean);
}

export async function getMasterUnits(): Promise<string[]> {
  if (process.env.DATA_SOURCE === "sheets") {
    const { headers, rows } = await readTabRowsOptional("Unit");
    const parsed = parseUnitsFromSheet(headers, rows);
    if (parsed.length > 0) return parsed;
  }
  return getUnitOptionsFromExcel();
}

export async function getMasterFormConfig(): Promise<MasterFormConfig> {
  if (process.env.DATA_SOURCE === "sheets") {
    const [units, formSheet] = await Promise.all([
      getMasterUnits(),
      readTabRowsOptional("MASTER_FORM"),
    ]);
    return parseFormConfigFromSheet(formSheet.rows, units);
  }
  const units = await getUnitOptionsFromExcel();
  return defaultFormConfig(units);
}

export async function getMasterWorkTasksByFormType(formType?: string): Promise<string[]> {
  if (!formType?.trim()) return [];
  if (process.env.DATA_SOURCE === "sheets") {
    const { rows } = await readTabRowsOptional("MASTER_REMINDER");
    const parsed = parseRemindersFromSheet(rows, formType);
    if (parsed.length > 0) return parsed;
  }
  return getDefaultWorkTasksForFormType(formType);
}

export async function getMasterUatCriteriaByFormType(formType?: string): Promise<string[]> {
  if (!formType?.trim()) return [];
  if (process.env.DATA_SOURCE === "sheets") {
    const { rows } = await readTabRowsOptional("MASTER_UAT_TEMPLATE");
    const parsed = parseUatCriteriaFromSheet(rows, formType);
    if (parsed.length > 0) return parsed;
  }
  return getDefaultUatCriteriaForFormType(formType);
}

export interface MasterRecapOptions {
  units: string[];
  ruang_lingkup: string[];
  jenis_kegiatan: string[];
  digitalisasi: string[];
  jenis_digital: string[];
  analisis: string[];
}

function extractUniqueColumn(rows: SheetRowRecord[], key: string, fallback: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const row of rows) {
    const val = (row.data[key] ?? "").trim();
    if (!val || seen.has(val)) continue;
    seen.add(val);
    out.push(val);
  }
  return out.length > 0 ? out : [...fallback];
}

export function parseRecapMasterFromSheet(
  rows: SheetRowRecord[],
  units: string[]
): MasterRecapOptions {
  return {
    units,
    ruang_lingkup: extractUniqueColumn(rows, "ruang_lingkup", DEFAULT_RECAP_MASTER.ruang_lingkup),
    jenis_kegiatan: extractUniqueColumn(rows, "jenis_kegiatan", DEFAULT_RECAP_MASTER.jenis_kegiatan),
    digitalisasi: extractUniqueColumn(rows, "digitalisasi", DEFAULT_RECAP_MASTER.digitalisasi),
    jenis_digital: extractUniqueColumn(rows, "jenis_digital", DEFAULT_RECAP_MASTER.jenis_digital),
    analisis: extractUniqueColumn(rows, "analisis", DEFAULT_RECAP_MASTER.analisis),
  };
}

export async function getMasterRecapOptions(): Promise<MasterRecapOptions> {
  if (process.env.DATA_SOURCE === "sheets") {
    const [units, recapSheet] = await Promise.all([
      getMasterUnits(),
      readTabRowsOptional("MASTER_REKAP"),
    ]);
    return parseRecapMasterFromSheet(recapSheet.rows, units);
  }
  const units = await getUnitOptionsFromExcel();
  return parseRecapMasterFromSheet([], units);
}
