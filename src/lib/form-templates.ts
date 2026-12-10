export type RequestFormType =
  | "Permintaan Dashboard"
  | "Permintaan Form"
  | "Permintaan Data"
  | "Jotform"
  | "Alur";

export const REQUEST_FORM_TYPES: Array<{
  value: RequestFormType;
  label: string;
  workType: "VISUALISASI" | "APLIKASI";
  subtitle: string;
}> = [
  {
    value: "Permintaan Dashboard",
    label: "Permintaan Dashboard",
    workType: "VISUALISASI",
    subtitle: "Visualisasi data, metrik kinerja, tren, dan monitoring unit.",
  },
  {
    value: "Permintaan Form",
    label: "Permintaan Form",
    workType: "APLIKASI",
    subtitle: "Form digital baru beserta daftar field, validasi, dan output rekap.",
  },
  {
    value: "Permintaan Data",
    label: "Permintaan Data",
    workType: "VISUALISASI",
    subtitle: "Penarikan / ekspor dataset terstruktur untuk akreditasi, penelitian, atau laporan.",
  },
  {
    value: "Jotform",
    label: "Jotform",
    workType: "APLIKASI",
    subtitle: "Pembuatan atau penyesuaian form berbasis Jotform.",
  },
  {
    value: "Alur",
    label: "Alur",
    workType: "APLIKASI",
    subtitle: "Perancangan atau penyesuaian alur kerja / persetujuan digital.",
  },
];

export const DEFAULT_UNIT_OPTIONS = [
  "DTO",
  "IGD",
  "RAJAL",
  "RANAP",
  "OK",
  "ICU",
  "LAB",
  "RADIOLOGI",
  "FARMASI",
  "REKAM MEDIS",
  "MANAJEMEN",
];

export const DEFAULT_RECAP_MASTER = {
  ruang_lingkup: [
    "UNIT PELAYANAN",
    "UNIT KERJA",
    "TIM",
    "PANITIA",
    "BIDANG",
    "KOMITE",
  ],
  jenis_kegiatan: [
    "PERMINTAAN DATA SET",
    "PROSES BISNIS",
    "VISUALISASI",
    "MAINTENANCE/ UPDATE (DATA ANALIS)",
    "MAINTENANCE/ UPDATE (BISNIS PROSES ANALIS)",
    "MAPPING",
    "PROSES ANALISIS QUERY",
    "DVRD",
    "PLANNING",
    "ACTUATING",
    "ORGANIZING",
    "CONTROLLING",
  ],
  digitalisasi: ["MANUAL", "DIGITISASI", "DIGITAL"],
  jenis_digital: [
    "POWER BI",
    "MICROSOFT EXCEL",
    "GOOGLE SPREADSHEET",
    "GOOGLE FORM",
    "ASHA - SIMRS",
    "ASHA - EMR",
    "ASHA - MOBILE",
    "JOTFORM",
    "E-PMKP",
    "E-SURVEILANS",
    "NEWSIGA",
    "EKLAIM",
    "CLICK UP",
    "LOOKER",
    "SUPERSET",
    "HRIS",
    "ESS",
    "IKP",
    "MS. PUBLISHER",
    "QR CODE",
    "VSCODE - PYHTON",
    "R STUDIO",
    "SEJDA",
    "POSTGREE SQL",
    "LUCIDCHART",
    "CANVA",
    "GOOGLE SLIDE",
    "GOOGLE COLABS - PYTHON",
    "GOOGLE DOCS",
    "ICHA - SIMRS",
    "NAVICAT",
    "MICROSOFT WORD",
    "FIGMA",
    "DBEAVER",
    "STREAMLIT",
    "APPS SCRIPT - GOOGLE SPREADHSEET",
    "HEYLINK",
    "DRAWIO",
    "GOOGLE KEEP",
    "GRAFANA",
    "GOOGLE DRIVE",
    "EMR-DEV NUHA",
    "ZOOM",
    "GOOGLE MEET",
    "BESZEL",
    "BIZAGI",
  ],
  analisis: ["DESCRIPTIVE", "PREDICTIVE", "PRESCRIPTIVE"],
} as const;

export const PRIORITY_OPTIONS = ["Tinggi", "Sedang", "Rendah"] as const;

export const REQUESTER_ROLE_OPTIONS = [
  "Staf",
  "Koordinator",
  "Supervisor",
  "Manajer/ Ka.Instalasi/ Ketua Tim",
  "Direktur",
] as const;

export const FORM_FIELD_TYPES = [
  "Teks",
  "Angka",
  "Tanggal",
  "Jam",
  "Pilihan",
  "Checkbox",
  "Upload",
] as const;

export const FORM_OUTPUT_OPTIONS = [
  "Rekap spreadsheet",
  "Laporan",
  "Dashboard",
] as const;

export const DATA_PURPOSE_OPTIONS = [
  "Akreditasi",
  "Laporan eksternal",
  "Penelitian",
  "Internal unit",
  "Lainnya",
] as const;

export const DATA_FORMAT_OPTIONS = ["Excel", "CSV", "PDF"] as const;

export const FORM_PAYLOAD_LABELS: Record<string, string> = {
  requester_role: "Jabatan Pemohon",
  goal: "Tujuan / Keputusan",
  end_user: "Pengguna Akhir",
  priority: "Prioritas",
  priority_reason: "Alasan Prioritas",
  needed_date: "Tanggal Dibutuhkan",
  dashboard_rows: "Cakupan Data & Insight",
  period_mode: "Periode Data",
  period_start: "Periode Data — Dari",
  period_end: "Periode Data — Sampai",
  access_scope: "Hak Akses Dashboard",
  form_fields: "Daftar Field Form",
  approval_flow: "Alur Persetujuan",
  form_outputs: "Output yang Diinginkan",
  data_purpose: "Keperluan Data",
  data_columns: "Daftar Kolom Data",
  filter_criteria: "Kriteria Filter Data",
  output_format: "Format Output",
  detail_notes: "Rincian Kebutuhan",
};

export function getFormPayloadLabel(key: string): string {
  return FORM_PAYLOAD_LABELS[key] ?? key.replace(/_/g, " ");
}

export interface DashboardScopeRow {
  scope: string;
  insight: string;
}

export interface FormFieldRow {
  name: string;
  type: string;
  options: string;
  required: "Ya" | "Tidak";
  validation: string;
}

export interface DataColumnRow {
  name: string;
  note: string;
}

export function getWorkTypeForFormType(formType: string): "VISUALISASI" | "APLIKASI" {
  const found = REQUEST_FORM_TYPES.find((t) => t.value === formType);
  return found?.workType ?? "VISUALISASI";
}

export const DEFAULT_UAT_CRITERIA_BY_FORM_TYPE: Record<RequestFormType, string[]> = {
  "Permintaan Dashboard": [
    "Data dan angka sesuai dengan sumber / kondisi unit",
    "Filter (periode, unit/kategori, dll.) berfungsi sesuai kebutuhan",
    "Insight dan tujuan utama yang dibutuhkan sudah terjawab",
    "Tampilan visual rapi, jelas, dan mudah dibaca",
    "Hak akses sudah sesuai (bisa dibuka oleh pengguna yang berhak)",
  ],
  "Permintaan Data": [
    "Isi data dan angka akurat sesuai kebutuhan (tidak terpotong/duplikat)",
    "Daftar kolom sudah lengkap sesuai yang diminta",
    "Periode tanggal dan kriteria filter data sudah tepat",
    "Format file (Excel/CSV/PDF) bisa dibuka, rapi, dan siap pakai",
  ],
  "Permintaan Form": [
    "Semua field, tipe isian, dan opsi pilihan sudah lengkap & sesuai",
    "Aturan wajib isi dan validasi input berjalan sesuai ketentuan",
    "Alur simpan dan persetujuan (jika ada) berjalan tanpa error",
    "Data hasil input masuk dengan benar ke output/rekap yang diminta",
    "Tampilan form mudah dipahami dan nyaman diisi pengguna",
  ],
  Jotform: [
    "Seluruh pertanyaan, urutan, dan opsi pilihan sudah sesuai",
    "Aturan wajib isi / logika tampil-sembunyi (conditional) berjalan benar",
    "Form lancar dibuka dan disubmit (desktop maupun HP)",
    "Hasil submit tercatat rapi di rekap/tabel (termasuk notifikasi/PDF jika diminta)",
  ],
  Alur: [
    "Urutan tahapan alur kerja sudah sesuai SOP / kebutuhan unit",
    "Peran dan hak akses tiap pihak di masing-masing tahap sudah tepat",
    "Pergerakan status (lanjut, setujui, tolak/revisi) berjalan sesuai skenario",
    "Riwayat proses / notifikasi tercatat jelas dan mudah dipantau",
  ],
};

/**
 * Returns a fresh copy of the default UAT checklist criteria for the given RequestFormType,
 * or an empty array when formType is missing/unknown (allowing WorkType fallback).
 */
export function getDefaultUatCriteriaForFormType(formType?: string): string[] {
  if (!formType || !Object.prototype.hasOwnProperty.call(DEFAULT_UAT_CRITERIA_BY_FORM_TYPE, formType)) {
    return [];
  }
  return [...DEFAULT_UAT_CRITERIA_BY_FORM_TYPE[formType as RequestFormType]];
}

export const DEFAULT_WORK_TASKS_BY_FORM_TYPE: Record<RequestFormType, string[]> = {
  "Permintaan Dashboard": [
    "Mapping sumber data & definisi metrik/indikator",
    "Tulis & validasi query SQL (bandingkan dengan data sumber/SIMRS)",
    "Buat dataset & chart/visualisasi (termasuk filter periode/unit)",
    "Cek tata letak, performa loading, & hak akses dashboard",
  ],
  "Permintaan Form": [
    "Review daftar field, tipe input, & aturan validasi",
    "Desain struktur database / tabel penyimpanan & relasi",
    "Bangun UI form, validasi input, & alur simpan/approval",
    "Uji submit end-to-end & verifikasi output/rekap data",
  ],
  "Permintaan Data": [
    "Konfirmasi daftar kolom, filter periode, & kriteria inklusi/eksklusi",
    "Tulis query penarikan data",
    "Cek anomali (NULL, duplikat, total baris/angka) terhadap sumber",
    "Ekspor ke format yang diminta (Excel/CSV/PDF) & rapikan tampilan",
  ],
  Jotform: [
    "Susun pertanyaan, tipe field, & opsi pilihan di Jotform",
    "Atur validasi wajib isi & conditional logic (tampil/sembunyi)",
    "Setup integrasi output (Sheets/PDF/notifikasi email jika ada)",
    "Uji isi & submit dari desktop maupun HP",
  ],
  Alur: [
    "Petakan alur tahapan, status transisi, & role/PIC tiap tahap",
    "Implementasi logika perpindahan status (lanjut, setujui, tolak/revisi)",
    "Setup hak akses & notifikasi/riwayat proses",
    "Simulasi seluruh skenario alur (normal & revisi/penolakan)",
  ],
};

/**
 * Returns a fresh copy of the default work sub-tasks for the given RequestFormType,
 * or an empty array when formType is missing/unknown.
 */
export function getDefaultWorkTasksForFormType(formType?: string): string[] {
  if (!formType || !Object.prototype.hasOwnProperty.call(DEFAULT_WORK_TASKS_BY_FORM_TYPE, formType)) {
    return [];
  }
  return [...DEFAULT_WORK_TASKS_BY_FORM_TYPE[formType as RequestFormType]];
}

/**
 * Builds a concise human-readable description string for TicketStubCard
 * while keeping full structured answers in Ticket.form_payload.
 */
export function summarizeFormPayload(
  formType: string,
  payload: Record<string, unknown>
): string {
  const goal = String(payload.goal ?? "").trim();
  const endUser = String(payload.end_user ?? "").trim();
  const priority = String(payload.priority ?? "").trim();
  const neededDate = String(payload.needed_date ?? "").trim();

  const parts: string[] = [];
  if (goal) parts.push(goal);
  if (endUser) parts.push(`Pengguna: ${endUser}`);
  if (priority) parts.push(`Prioritas: ${priority}`);
  if (neededDate) parts.push(`Dibutuhkan: ${neededDate}`);

  if (formType === "Jotform" || formType === "Alur") {
    const detail = String(payload.detail_notes ?? "").trim();
    if (detail) parts.push(detail);
  }

  return parts.join(" | ") || formType;
}
