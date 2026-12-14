"use client";

import { RuangDtoLogo } from "@/components/RuangDtoLogo";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  ClipboardList,
  Copy,
  Database,
  ExternalLink,
  GitBranch,
  Paperclip,
  Pencil,
  Plus,
  Send,
  Trash2,
  Upload,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ModernSelect } from "@/components/ModernSelect";
import { copyToClipboard } from "@/lib/clipboard";
import {
  DATA_FORMAT_OPTIONS,
  DATA_PURPOSE_OPTIONS,
  DEFAULT_UNIT_OPTIONS,
  FORM_FIELD_TYPES,
  FORM_OUTPUT_OPTIONS,
  PRIORITY_OPTIONS,
  REQUESTER_ROLE_OPTIONS,
  REQUEST_FORM_TYPES,
  type DataColumnRow,
  type DashboardScopeRow,
  type FormFieldRow,
  type RequestFormType,
} from "@/lib/form-templates";
import type { MasterFormTypeOption } from "@/lib/master-data";

const REQUESTER_STORAGE_KEY = "veriflow_requester_identity_v1";

interface Receipt {
  ticket_id: string;
  uat_token: string;
  magic_link: string;
  title: string;
  requester_name: string;
}

interface SavedRequesterIdentity {
  requester_name?: string;
  requester_role?: string;
  unit?: string;
  requester_wa?: string;
}

type WizardStep = 1 | 2 | 3;

const WIZARD_STEPS: Array<{ step: WizardStep; title: string; subtitle: string }> = [
  { step: 1, title: "Jenis & Identitas", subtitle: "Pilih kebutuhan" },
  { step: 2, title: "Kebutuhan Umum", subtitle: "Judul & prioritas" },
  { step: 3, title: "Rincian & Kirim", subtitle: "Detail & konfirmasi" },
];

function getDefaultNeededDate(priority: string): string {
  const normalized = priority.trim().toLowerCase();
  const offsetDays = normalized.includes("tinggi")
    ? 0
    : normalized.includes("rendah")
    ? 5
    : 2;
  const target = new Date();
  target.setDate(target.getDate() + offsetDays);
  const year = target.getFullYear();
  const month = String(target.getMonth() + 1).padStart(2, "0");
  const day = String(target.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getPriorityHint(priority: string): string {
  if (priority === "Tinggi") return "Butuh hari ini";
  if (priority === "Sedang") return "Maks. 2 hari kerja";
  if (priority === "Rendah") return "Maks. 5 hari kerja";
  return "";
}

function getFormTypeVisual(ft?: MasterFormTypeOption) {
  switch (ft?.value) {
    case "Permintaan Dashboard":
      return {
        Icon: BarChart3,
        idleBadge:
          "bg-[var(--st-prog-bg)] text-[var(--st-prog-text)] border-[var(--st-prog-border)]",
        activeBadge:
          "bg-[var(--st-prog-dot)] text-white border-[var(--st-prog-dot)] shadow-sm",
        tlDot: "bg-[var(--st-prog-dot)]",
        tlRing: "ring-[var(--st-prog-bg)]",
        tlTrack: "bg-[var(--st-prog-border)]",
        tlText: "text-[var(--st-prog-text)]",
      };
    case "Permintaan Data":
      return {
        Icon: Database,
        idleBadge:
          "bg-[var(--st-done-bg)] text-[var(--st-done-text)] border-[var(--st-done-border)]",
        activeBadge:
          "bg-[var(--st-done-dot)] text-white border-[var(--st-done-dot)] shadow-sm",
        tlDot: "bg-[var(--st-done-dot)]",
        tlRing: "ring-[var(--st-done-bg)]",
        tlTrack: "bg-[var(--st-done-border)]",
        tlText: "text-[var(--st-done-text)]",
      };
    case "Permintaan Form":
      return {
        Icon: ClipboardList,
        idleBadge:
          "bg-[var(--sec-violet-soft)] text-[var(--sec-violet-text)] border-[var(--sec-violet-border)]",
        activeBadge:
          "bg-[var(--sec-violet-solid)] text-white border-[var(--sec-violet-solid)] shadow-sm",
        tlDot: "bg-[var(--sec-violet-solid)]",
        tlRing: "ring-[var(--sec-violet-soft)]",
        tlTrack: "bg-[var(--sec-violet-border)]",
        tlText: "text-[var(--sec-violet-text)]",
      };
    case "Alur":
      return {
        Icon: GitBranch,
        idleBadge:
          "bg-[var(--st-uat-bg)] text-[var(--st-uat-text)] border-[var(--st-uat-border)]",
        activeBadge:
          "bg-[var(--st-uat-dot)] text-white border-[var(--st-uat-dot)] shadow-sm",
        tlDot: "bg-[var(--st-uat-dot)]",
        tlRing: "ring-[var(--st-uat-bg)]",
        tlTrack: "bg-[var(--st-uat-border)]",
        tlText: "text-[var(--st-uat-text)]",
      };
    default:
      return {
        Icon: ft?.workType === "APLIKASI" ? ClipboardList : BarChart3,
        idleBadge:
          "bg-[var(--bg-surface)] text-[var(--accent-bright)] border-[var(--border-subtle)]",
        activeBadge:
          "bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] shadow-sm",
        tlDot: "bg-[var(--accent-bright)]",
        tlRing: "ring-[var(--bg-surface-3)]",
        tlTrack: "bg-[var(--border-strong)]",
        tlText: "text-[var(--accent-bright)]",
      };
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function PublicRequestFormPage() {
  const [unitOptions, setUnitOptions] = useState<string[]>(DEFAULT_UNIT_OPTIONS);
  const [formTypes, setFormTypes] = useState<MasterFormTypeOption[]>(() =>
    REQUEST_FORM_TYPES.map((ft) => ({ ...ft }))
  );
  const [fieldOptions, setFieldOptions] = useState({
    requester_role: [...REQUESTER_ROLE_OPTIONS] as string[],
    priority: [...PRIORITY_OPTIONS] as string[],
    form_fields: [...FORM_FIELD_TYPES] as string[],
    form_outputs: [...FORM_OUTPUT_OPTIONS] as string[],
    data_purpose: [...DATA_PURPOSE_OPTIONS] as string[],
    output_format: [...DATA_FORMAT_OPTIONS] as string[],
  });

  const [step, setStep] = useState<WizardStep>(1);
  const [editingIdentity, setEditingIdentity] = useState(true);
  const [formType, setFormType] = useState<RequestFormType | string>("");

  // Identitas
  const [requesterName, setRequesterName] = useState("");
  const [requesterRole, setRequesterRole] = useState("");
  const [unit, setUnit] = useState("");
  const [requesterWa, setRequesterWa] = useState("");

  // Kebutuhan umum
  const [title, setTitle] = useState("");
  const [goal, setGoal] = useState("");
  const [priority, setPriority] = useState<string>("Sedang");
  const [priorityReason, setPriorityReason] = useState("");
  const [neededDate, setNeededDate] = useState(() => getDefaultNeededDate("Sedang"));
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [uploadingFile, setUploadingFile] = useState(false);

  // Rincian Dashboard
  const [dashboardRows, setDashboardRows] = useState<DashboardScopeRow[]>([
    { scope: "", insight: "" },
  ]);
  const [dashboardPeriod, setDashboardPeriod] = useState("");
  const [dashboardAccess, setDashboardAccess] = useState("");

  // Rincian Form
  const [formFields, setFormFields] = useState<FormFieldRow[]>([
    { name: "", type: "Teks", options: "", required: "Ya", validation: "" },
  ]);
  const [approvalFlow, setApprovalFlow] = useState("");
  const [formOutputs, setFormOutputs] = useState<string[]>(["Rekap spreadsheet"]);

  // Rincian Data
  const [dataPurpose, setDataPurpose] = useState<string>("Internal unit");
  const [dataPurposeOther, setDataPurposeOther] = useState("");
  const [dataDateStart, setDataDateStart] = useState("");
  const [dataDateEnd, setDataDateEnd] = useState("");
  const [dataColumns, setDataColumns] = useState<DataColumnRow[]>([{ name: "", note: "" }]);
  const [dataFilterCriteria, setDataFilterCriteria] = useState("");
  const [dataFormat, setDataFormat] = useState<string>("Excel");

  // Rincian Alur / lainnya
  const [detailNotes, setDetailNotes] = useState("");

  // Pernyataan
  const [agreed, setAgreed] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [copied, setCopied] = useState(false);

  function clearFieldError(key: string) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function focusField(id: string) {
    window.requestAnimationFrame(() => {
      const el = document.getElementById(id);
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      const target = el.matches("button, input, textarea, select")
        ? (el as HTMLElement)
        : (el.querySelector("button, input, textarea, select") as HTMLElement | null);
      target?.focus({ preventScroll: true });
    });
  }

  function errRing(key: string): string {
    return fieldErrors[key]
      ? "border-[var(--st-rev-border)] ring-1 ring-[var(--st-rev-border)]"
      : "";
  }

  useEffect(() => {
    let loadedName = "";
    let loadedRole = "";
    let loadedUnit = "";
    let loadedWa = "";

    try {
      const raw = window.localStorage.getItem(REQUESTER_STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as SavedRequesterIdentity;
        if (typeof saved.requester_name === "string") {
          loadedName = saved.requester_name;
          setRequesterName(saved.requester_name);
        }
        if (typeof saved.requester_role === "string") {
          loadedRole = saved.requester_role;
          setRequesterRole(saved.requester_role);
        }
        if (typeof saved.unit === "string") {
          loadedUnit = saved.unit;
          setUnit(saved.unit);
        }
        if (typeof saved.requester_wa === "string") {
          loadedWa = saved.requester_wa;
          setRequesterWa(saved.requester_wa);
        }
        if (
          loadedName.trim().length >= 2 &&
          loadedRole.trim() &&
          loadedUnit.trim() &&
          loadedWa.trim().length >= 4
        ) {
          setEditingIdentity(false);
        }
      }
    } catch {
      // Ignore storage read errors (e.g., private mode / invalid JSON)
    }

    fetch("/api/public/form-config", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        let identityInvalidated = false;
        if (data?.units?.length) {
          setUnitOptions(data.units);
          if (loadedUnit && !data.units.includes(loadedUnit)) {
            setUnit("");
            identityInvalidated = true;
          }
        }
        if (data?.formTypes?.length) setFormTypes(data.formTypes);
        if (data?.fieldOptions) {
          const roles: string[] | undefined = data.fieldOptions.requester_role;
          if (roles?.length && loadedRole && !roles.includes(loadedRole)) {
            setRequesterRole("");
            identityInvalidated = true;
          }
          setFieldOptions((prev) => ({
            requester_role: roles?.length ? roles : prev.requester_role,
            priority: data.fieldOptions.priority?.length ? data.fieldOptions.priority : prev.priority,
            form_fields: data.fieldOptions.form_fields?.length
              ? data.fieldOptions.form_fields
              : prev.form_fields,
            form_outputs: data.fieldOptions.form_outputs?.length
              ? data.fieldOptions.form_outputs
              : prev.form_outputs,
            data_purpose: data.fieldOptions.data_purpose?.length
              ? data.fieldOptions.data_purpose
              : prev.data_purpose,
            output_format: data.fieldOptions.output_format?.length
              ? data.fieldOptions.output_format
              : prev.output_format,
          }));
        }
        if (identityInvalidated) {
          setEditingIdentity(true);
        }
      })
      .catch(() => {});
  }, []);

  const hasCompleteIdentity =
    requesterName.trim().length >= 2 &&
    Boolean(requesterRole.trim()) &&
    Boolean(unit.trim()) &&
    requesterWa.trim().length >= 4;

  function resetRequestDetails() {
    setStep(1);
    setFormType("");
    setTitle("");
    setGoal("");
    setPriority("Sedang");
    setPriorityReason("");
    setNeededDate(getDefaultNeededDate("Sedang"));
    setAttachmentUrl("");
    setAttachmentName("");
    setDashboardRows([{ scope: "", insight: "" }]);
    setDashboardPeriod("");
    setDashboardAccess("");
    setFormFields([{ name: "", type: "Teks", options: "", required: "Ya", validation: "" }]);
    setApprovalFlow("");
    setFormOutputs(["Rekap spreadsheet"]);
    setDataPurpose("Internal unit");
    setDataPurposeOther("");
    setDataDateStart("");
    setDataDateEnd("");
    setDataColumns([{ name: "", note: "" }]);
    setDataFilterCriteria("");
    setDataFormat("Excel");
    setDetailNotes("");
    setAgreed(false);
    setError("");
    setFieldErrors({});
    if (hasCompleteIdentity) {
      setEditingIdentity(false);
    }
  }

  function resetRequesterIdentity() {
    setRequesterName("");
    setRequesterRole("");
    setUnit("");
    setRequesterWa("");
    setEditingIdentity(true);
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.requester_name;
      delete next.requester_role;
      delete next.unit;
      delete next.requester_wa;
      return next;
    });
    try {
      window.localStorage.removeItem(REQUESTER_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/public/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal mengunggah file lampiran.");
        return;
      }
      setAttachmentUrl(json.path || json.url);
      setAttachmentName(json.original_name || file.name);
    } catch {
      setError("Gagal mengunggah file lampiran.");
    } finally {
      setUploadingFile(false);
    }
  }

  function toggleFormOutput(opt: string) {
    clearFieldError("form_outputs");
    setFormOutputs((prev) =>
      prev.includes(opt) ? prev.filter((item) => item !== opt) : [...prev, opt]
    );
  }

  function getStepErrors(targetStep: WizardStep): Record<string, string> {
    const errors: Record<string, string> = {};
    if (targetStep === 1) {
      if (!formType) {
        errors.form_type = "Pilih jenis permintaan terlebih dahulu.";
      }
      if (requesterName.trim().length < 2) {
        errors.requester_name = "Nama pemohon wajib diisi (min. 2 karakter).";
      }
      if (!requesterRole.trim()) {
        errors.requester_role = "Pilih jabatan pemohon terlebih dahulu.";
      }
      if (!unit.trim()) {
        errors.unit = "Pilih unit / instalasi terlebih dahulu.";
      }
      if (requesterWa.trim().length < 4) {
        errors.requester_wa = "No. WA / ext wajib diisi (min. 4 karakter).";
      }
      return errors;
    }

    if (targetStep === 2) {
      if (title.trim().length < 3) {
        errors.title = "Judul permintaan wajib diisi (min. 3 karakter).";
      }
      if (!goal.trim()) {
        errors.goal = "Tujuan / keputusan wajib diisi.";
      }
      if (!priority.trim()) {
        errors.priority = "Pilih prioritas terlebih dahulu.";
      }
      return errors;
    }

    if (formType === "Permintaan Dashboard") {
      const validRows = dashboardRows.filter((r) => r.scope.trim() || r.insight.trim());
      if (validRows.length === 0) {
        errors.dashboard_rows = "Isi minimal 1 baris cakupan & ruang lingkup data dashboard.";
      }
      if (!dashboardAccess.trim()) {
        errors.dashboard_access = "Hak akses dashboard wajib diisi.";
      }
    } else if (formType === "Permintaan Form") {
      const validFields = formFields.filter((f) => f.name.trim());
      if (validFields.length === 0) {
        errors.form_fields = "Isi minimal 1 daftar field form.";
      }
      if (formOutputs.length === 0) {
        errors.form_outputs = "Pilih minimal 1 output yang diinginkan.";
      }
    } else if (formType === "Permintaan Data") {
      if (!dataDateStart.trim()) {
        errors.data_date_start = "Tanggal awal periode data wajib diisi.";
      }
      if (!dataDateEnd.trim()) {
        errors.data_date_end = "Tanggal akhir periode data wajib diisi.";
      }
      const validCols = dataColumns.filter((c) => c.name.trim());
      if (validCols.length === 0) {
        errors.data_columns = "Isi minimal 1 nama kolom data yang dibutuhkan.";
      }
      if (!dataFilterCriteria.trim()) {
        errors.data_filter_criteria = "Kriteria filter data wajib diisi.";
      }
    } else if (formType) {
      if (!detailNotes.trim()) {
        errors.detail_notes = `Rincian kebutuhan ${formType} wajib diisi.`;
      }
    }

    if (!agreed) {
      errors.agreed = "Centang pernyataan persetujuan terlebih dahulu.";
    }
    return errors;
  }

  function goToStep(target: WizardStep) {
    setError("");
    if (target > step) {
      for (let s = step; s < target; s++) {
        const errs = getStepErrors(s as WizardStep);
        const keys = Object.keys(errs);
        if (keys.length > 0) {
          if (
            s === 1 &&
            (errs.requester_name || errs.requester_role || errs.unit || errs.requester_wa)
          ) {
            setEditingIdentity(true);
          }
          setStep(s as WizardStep);
          setFieldErrors(errs);
          setError("Masih ada kolom wajib yang belum diisi pada langkah ini.");
          focusField(keys[0]);
          return;
        }
      }
    }
    setFieldErrors({});
    setStep(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step < 3) {
      goToStep((step + 1) as WizardStep);
      return;
    }

    setError("");
    for (const s of [1, 2, 3] as WizardStep[]) {
      const errs = getStepErrors(s);
      const keys = Object.keys(errs);
      if (keys.length > 0) {
        if (
          s === 1 &&
          (errs.requester_name || errs.requester_role || errs.unit || errs.requester_wa)
        ) {
          setEditingIdentity(true);
        }
        setStep(s);
        setFieldErrors(errs);
        setError("Masih ada kolom wajib yang belum diisi. Silakan lengkapi kolom yang ditandai.");
        focusField(keys[0]);
        return;
      }
    }
    setFieldErrors({});

    const basePayload: Record<string, unknown> = {
      requester_role: requesterRole.trim(),
      goal: goal.trim(),
      priority,
      priority_reason: priorityReason.trim(),
      needed_date: neededDate || getDefaultNeededDate(priority),
      attachment_url: attachmentUrl.trim(),
      attachment_name: attachmentName.trim(),
    };

    if (formType === "Permintaan Dashboard") {
      basePayload.dashboard_rows = dashboardRows.filter((r) => r.scope.trim() || r.insight.trim());
      basePayload.period_mode = dashboardPeriod.trim();
      basePayload.access_scope = dashboardAccess.trim();
    } else if (formType === "Permintaan Form") {
      basePayload.form_fields = formFields.filter((f) => f.name.trim());
      basePayload.approval_flow = approvalFlow.trim();
      basePayload.form_outputs = formOutputs;
    } else if (formType === "Permintaan Data") {
      basePayload.data_purpose =
        dataPurpose === "Lainnya" && dataPurposeOther.trim()
          ? `Lainnya: ${dataPurposeOther.trim()}`
          : dataPurpose;
      basePayload.period_start = dataDateStart;
      basePayload.period_end = dataDateEnd;
      basePayload.data_columns = dataColumns.filter((c) => c.name.trim());
      basePayload.filter_criteria = dataFilterCriteria.trim();
      basePayload.output_format = dataFormat;
    } else if (formType) {
      basePayload.detail_notes = detailNotes.trim();
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/public/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          form_type: formType,
          requester_name: requesterName,
          requester_wa: requesterWa,
          unit,
          title,
          form_payload: basePayload,
          attachment_url: attachmentUrl,
          attachment_name: attachmentName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal mengirim request.");
        return;
      }
      try {
        window.localStorage.setItem(
          REQUESTER_STORAGE_KEY,
          JSON.stringify({
            requester_name: requesterName.trim(),
            requester_role: requesterRole.trim(),
            unit: unit.trim(),
            requester_wa: requesterWa.trim(),
          })
        );
      } catch {
        // Ignore storage write errors
      }
      setEditingIdentity(false);
      setReceipt(data as Receipt);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError("Koneksi bermasalah. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  async function copyMagicLink() {
    if (!receipt) return;
    const ok = await copyToClipboard(receipt.magic_link);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  const activeTemplate = formTypes.find((t) => t.value === formType);
  const activeVisual = getFormTypeVisual(activeTemplate);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[var(--sb-border)] bg-[var(--bg-sidebar)]">
        <div className="max-w-4xl mx-auto px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <RuangDtoLogo className="w-9 h-9 shrink-0" />
            <div>
              <p className="text-base sm:text-lg font-bold text-[var(--sb-text)] leading-tight">
                Ruang DTO
              </p>
              <p className="text-xs sm:text-sm text-[var(--sb-muted)]">
                Form Pengajuan Request Unit
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <Link
              href="/dto/login"
              className="text-sm font-medium text-[var(--text-main)] px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)] transition-colors"
            >
              Login Tim DTO
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-5 py-7 sm:py-8">
        {receipt ? (
          <section className="bg-[var(--bg-surface)] border border-[var(--st-done-border)] rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm">
            <div className="flex items-start gap-3.5">
              <span className="w-10 h-10 rounded-xl bg-[var(--st-done-bg)] border border-[var(--st-done-border)] text-[var(--st-done-text)] flex items-center justify-center shrink-0">
                <Check className="w-5 h-5" />
              </span>
              <div>
                <p className="text-xs font-semibold tracking-wider text-[var(--text-success)] uppercase">
                  Request Terkirim
                </p>
                <h1 className="text-xl font-bold text-[var(--text-main)] mt-1">{receipt.title}</h1>
                <p className="text-sm text-[var(--text-muted)] mt-1">
                  Terima kasih, {receipt.requester_name}. Simpan kode tiket dan link pribadi di
                  bawah ini untuk memantau progres dan melakukan Review UAT.
                </p>
              </div>
            </div>

            <div className="bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-4 text-sm">
                <span className="text-[var(--text-muted)]">Kode Tiket</span>
                <span className="font-mono font-bold text-[var(--accent-bright)]">
                  {receipt.ticket_id}
                </span>
              </div>

              <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  Link Status &amp; Review UAT Pribadi
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    readOnly
                    aria-label="Link Status dan UAT"
                    value={receipt.magic_link}
                    className="flex-1 bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-xl px-3 py-2 text-xs font-mono text-[var(--text-main)]"
                  />
                  <button
                    type="button"
                    onClick={copyMagicLink}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110 transition"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? "Tersalin" : "Salin Link"}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  resetRequestDetails();
                  setReceipt(null);
                }}
                className="px-4 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-2)] text-sm font-medium text-[var(--text-main)] hover:border-[var(--accent)] transition"
              >
                + Ajukan Request Lain
              </button>
              <Link
                href={receipt.magic_link}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-bright)] hover:underline"
              >
                Buka Halaman Status &amp; UAT
                <ExternalLink className="w-4 h-4" />
              </Link>
            </div>
          </section>
        ) : (
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 sm:p-8 space-y-6 shadow-sm">
            {/* Timeline 3 Langkah (non-button) */}
            <ol aria-label="Tahapan pengajuan" className="flex items-start justify-between px-2 pt-1">
              {WIZARD_STEPS.map((item, idx) => {
                const isActive = step === item.step;
                const isDone = step > item.step;
                const isLast = idx === WIZARD_STEPS.length - 1;
                return (
                  <li
                    key={item.step}
                    aria-current={isActive ? "step" : undefined}
                    className={`flex items-start ${isLast ? "" : "flex-1"}`}
                  >
                    <div className="flex flex-col items-center text-center gap-1.5 shrink-0">
                      <span
                        className={`w-3.5 h-3.5 rounded-full transition-all ${
                          isActive
                            ? `${activeVisual.tlDot} ring-4 ${activeVisual.tlRing}`
                            : isDone
                              ? activeVisual.tlDot
                              : activeVisual.tlTrack
                        }`}
                      />
                      <span
                        className={`text-xs leading-tight whitespace-nowrap ${
                          isActive
                            ? `font-bold ${activeVisual.tlText}`
                            : isDone
                              ? "font-semibold text-[var(--text-main)]"
                              : "font-medium text-[var(--text-muted)]"
                        }`}
                      >
                        {item.title}
                      </span>
                    </div>
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className={`h-[2px] flex-1 mx-3 mt-[6px] rounded-full transition-colors ${
                          isDone ? activeVisual.tlDot : activeVisual.tlTrack
                        }`}
                      />
                    )}
                  </li>
                );
              })}
            </ol>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] px-4 py-3 text-sm text-[var(--st-rev-text)]"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              {/* LANGKAH 1: Jenis Permintaan & Identitas */}
              {step === 1 && (
                <div className="space-y-6">
                  <div>
                    <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-main)]">
                      Form Permintaan Unit ke Tim DTO
                    </h1>
                    <p className="text-sm text-[var(--text-muted)] mt-1">
                      Pilih jenis permintaan dan lengkapi identitas pemohon untuk memulai.
                    </p>
                  </div>

                  {/* Jenis Permintaan — Kartu Visual */}
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-bright)]">
                      Jenis Permintaan <span className="text-[var(--st-rev-dot)]">*</span>
                    </p>
                    <div
                      id="form_type"
                      className={`grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl ${
                        fieldErrors.form_type ? "p-1 ring-1 ring-[var(--st-rev-border)]" : ""
                      }`}
                    >
                      {formTypes.map((ft) => {
                        const { Icon, idleBadge, activeBadge } = getFormTypeVisual(ft);
                        const selected = formType === ft.value;
                        return (
                          <button
                            key={ft.value}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => {
                              setFormType(ft.value);
                              clearFieldError("form_type");
                              setError("");
                            }}
                            className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition ${
                              selected
                                ? "border-[var(--accent)] bg-[var(--bg-surface-3)] ring-1 ring-[var(--accent)] shadow-sm"
                                : "border-[var(--border-subtle)] bg-[var(--bg-surface-2)] hover:border-[var(--accent-bright)]"
                            }`}
                          >
                            <span
                              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
                                selected ? activeBadge : idleBadge
                              }`}
                            >
                              <Icon className="w-5 h-5" strokeWidth={2.1} />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-sm font-bold text-[var(--text-main)] leading-snug">
                                {ft.label}
                              </span>
                              {ft.subtitle && (
                                <span className="block text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
                                  {ft.subtitle}
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {fieldErrors.form_type && (
                      <p className="text-xs font-medium text-[var(--text-danger)]">
                        {fieldErrors.form_type}
                      </p>
                    )}
                  </div>

                  {/* Identitas Pemohon */}
                  <fieldset className="space-y-3.5">
                    <legend className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-bright)] w-full flex items-center justify-between gap-2">
                      <span>
                        Identitas Pemohon <span className="text-[var(--st-rev-dot)]">*</span>
                      </span>
                      {(requesterName || requesterRole || unit || requesterWa) && (
                        <div className="flex items-center gap-3 normal-case tracking-normal">
                          {editingIdentity && hasCompleteIdentity && (
                            <button
                              type="button"
                              onClick={() => setEditingIdentity(false)}
                              className="text-xs font-semibold text-[var(--accent-bright)] hover:underline"
                            >
                              Ringkas
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={resetRequesterIdentity}
                            className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-danger)] transition-colors"
                          >
                            Reset Identitas
                          </button>
                        </div>
                      )}
                    </legend>

                    {!editingIdentity && hasCompleteIdentity ? (
                      <div className="rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] p-3.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-9 h-9 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] flex items-center justify-center text-xs font-bold shrink-0">
                            {getInitials(requesterName)}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[var(--text-main)] truncate">
                              {requesterName}
                            </p>
                            <p className="text-xs text-[var(--text-muted)] truncate">
                              {unit} • {requesterRole} • {requesterWa}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEditingIdentity(true)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)] shrink-0"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Ubah
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="requester_name"
                            className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
                          >
                            Nama Pemohon <span className="text-[var(--st-rev-dot)]">*</span>
                          </label>
                          <input
                            id="requester_name"
                            required
                            value={requesterName}
                            onChange={(e) => {
                              setRequesterName(e.target.value);
                              clearFieldError("requester_name");
                            }}
                            placeholder="Contoh: dr. Rina / Kepala Unit Ranap"
                            className={`w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)] ${errRing("requester_name")}`}
                          />
                          {fieldErrors.requester_name && (
                            <p className="text-xs font-medium text-[var(--text-danger)] mt-1">
                              {fieldErrors.requester_name}
                            </p>
                          )}
                        </div>
                        <div>
                          <label
                            htmlFor="requester_role"
                            className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
                          >
                            Jabatan Pemohon <span className="text-[var(--st-rev-dot)]">*</span>
                          </label>
                          <ModernSelect
                            id="requester_role"
                            size="md"
                            value={requesterRole}
                            onChange={(val) => {
                              setRequesterRole(val);
                              clearFieldError("requester_role");
                            }}
                            placeholder="Pilih jabatan pemohon..."
                            className={
                              fieldErrors.requester_role
                                ? "rounded-xl ring-1 ring-[var(--st-rev-border)]"
                                : ""
                            }
                            options={fieldOptions.requester_role.map((r) => ({
                              value: r,
                              label: r,
                            }))}
                          />
                          {fieldErrors.requester_role && (
                            <p className="text-xs font-medium text-[var(--text-danger)] mt-1">
                              {fieldErrors.requester_role}
                            </p>
                          )}
                        </div>
                        <div>
                          <label
                            htmlFor="unit"
                            className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
                          >
                            Unit / Instalasi <span className="text-[var(--st-rev-dot)]">*</span>
                          </label>
                          <ModernSelect
                            id="unit"
                            size="md"
                            value={unit}
                            onChange={(val) => {
                              setUnit(val);
                              clearFieldError("unit");
                            }}
                            placeholder="Pilih unit / instalasi..."
                            className={
                              fieldErrors.unit
                                ? "rounded-xl ring-1 ring-[var(--st-rev-border)]"
                                : ""
                            }
                            options={unitOptions.map((u) => ({ value: u, label: u }))}
                          />
                          {fieldErrors.unit && (
                            <p className="text-xs font-medium text-[var(--text-danger)] mt-1">
                              {fieldErrors.unit}
                            </p>
                          )}
                        </div>
                        <div>
                          <label
                            htmlFor="requester_wa"
                            className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
                          >
                            No. WA / Ext yang Bisa Dihubungi{" "}
                            <span className="text-[var(--st-rev-dot)]">*</span>
                          </label>
                          <input
                            id="requester_wa"
                            required
                            value={requesterWa}
                            onChange={(e) => {
                              setRequesterWa(e.target.value);
                              clearFieldError("requester_wa");
                            }}
                            placeholder="081234567890"
                            className={`w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)] ${errRing("requester_wa")}`}
                          />
                          {fieldErrors.requester_wa && (
                            <p className="text-xs font-medium text-[var(--text-danger)] mt-1">
                              {fieldErrors.requester_wa}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </fieldset>

                  <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
                    <span className="text-xs text-[var(--text-muted)]">Langkah 1 dari 3</span>
                    <button
                      type="button"
                      onClick={() => goToStep(2)}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-semibold hover:brightness-110 transition"
                    >
                      Lanjut
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* LANGKAH 2: Kebutuhan Umum */}
              {step === 2 && (
                <div className="space-y-5">
                  <div>
                    <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-main)]">
                      Kebutuhan Umum
                    </h1>
                    <p className="text-sm text-[var(--text-muted)] mt-1">
                      {activeTemplate?.label || formType} — jelaskan inti kebutuhan, prioritas, dan
                      tenggatnya.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="title"
                      className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
                    >
                      Judul Permintaan <span className="text-[var(--st-rev-dot)]">*</span>
                    </label>
                    <input
                      id="title"
                      required
                      value={title}
                      onChange={(e) => {
                        setTitle(e.target.value);
                        clearFieldError("title");
                      }}
                      placeholder="Contoh: Dashboard Monitoring E-Klaim Rawat Inap"
                      className={`w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)] ${errRing("title")}`}
                    />
                    {fieldErrors.title && (
                      <p className="text-xs font-medium text-[var(--text-danger)] mt-1">
                        {fieldErrors.title}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="goal"
                      className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
                    >
                      Tujuan / Keputusan Apa yang Akan Diambil dari Hasil Ini?{" "}
                      <span className="text-[var(--st-rev-dot)]">*</span>
                    </label>
                    <textarea
                      id="goal"
                      required
                      rows={3}
                      value={goal}
                      onChange={(e) => {
                        setGoal(e.target.value);
                        clearFieldError("goal");
                      }}
                      placeholder="Jelaskan tujuan utama dan keputusan yang ingin didukung..."
                      className={`w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)] ${errRing("goal")}`}
                    />
                    {fieldErrors.goal && (
                      <p className="text-xs font-medium text-[var(--text-danger)] mt-1">
                        {fieldErrors.goal}
                      </p>
                    )}
                  </div>

                  {/* Prioritas — Pill Cards */}
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-muted)] mb-1.5">
                      Prioritas <span className="text-[var(--st-rev-dot)]">*</span>
                    </p>
                    <div
                      id="priority"
                      className={`grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-xl ${
                        fieldErrors.priority ? "p-1 ring-1 ring-[var(--st-rev-border)]" : ""
                      }`}
                    >
                      {fieldOptions.priority.map((p) => {
                        const selected = priority === p;
                        const hint = getPriorityHint(p);
                        const activeTone =
                          p === "Tinggi"
                            ? "border-[var(--st-rev-border)] bg-[var(--st-rev-bg)] text-[var(--st-rev-text)]"
                            : p === "Sedang"
                              ? "border-[var(--st-hold-border)] bg-[var(--st-hold-bg)] text-[var(--st-hold-text)]"
                              : "border-[var(--accent)] bg-[var(--bg-surface-3)] text-[var(--text-main)]";
                        return (
                          <button
                            key={p}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => {
                              setPriority(p);
                              setNeededDate(getDefaultNeededDate(p));
                              clearFieldError("priority");
                              clearFieldError("needed_date");
                            }}
                            className={`p-3 rounded-xl border text-left transition ${
                              selected
                                ? `${activeTone} shadow-sm`
                                : "border-[var(--border-subtle)] bg-[var(--bg-surface-2)] text-[var(--text-main)] hover:border-[var(--border-strong)]"
                            }`}
                          >
                            <span className="block text-sm font-bold">{p}</span>
                            {hint && (
                              <span className="block text-xs mt-0.5 text-[var(--text-muted)]">
                                {hint}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {fieldErrors.priority && (
                      <p className="text-xs font-medium text-[var(--text-danger)] mt-1">
                        {fieldErrors.priority}
                      </p>
                    )}

                    {priority === "Tinggi" && (
                      <div className="mt-3 rounded-xl bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] p-3.5 space-y-1.5">
                        <label
                          htmlFor="priority_reason"
                          className="block text-xs font-semibold text-[var(--st-rev-text)]"
                        >
                          Alasan butuh hari ini{" "}
                          <span className="font-normal">(opsional)</span>
                        </label>
                        <input
                          id="priority_reason"
                          type="text"
                          value={priorityReason}
                          onChange={(e) => {
                            setPriorityReason(e.target.value);
                            clearFieldError("priority_reason");
                          }}
                          placeholder="Mis. dibutuhkan untuk rapat direksi / audit akreditasi..."
                          className="w-full rounded-xl bg-[var(--bg-surface)] border border-[var(--st-rev-border)] px-3.5 py-2.5 text-sm text-[var(--text-main)]"
                        />
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5">
                      Lampiran Contoh (foto, Excel, format lama — opsional)
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <label className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-2)] text-xs font-semibold text-[var(--text-main)] cursor-pointer hover:border-[var(--accent)] shrink-0">
                        <Upload className="w-3.5 h-3.5" />
                        {uploadingFile ? "Mengunggah..." : "Upload File"}
                        <input
                          type="file"
                          className="hidden"
                          onChange={handleFileUpload}
                          disabled={uploadingFile}
                        />
                      </label>
                      <input
                        type="text"
                        value={attachmentUrl}
                        onChange={(e) => setAttachmentUrl(e.target.value)}
                        placeholder="Atau tempel link Google Drive / dokumen contoh..."
                        className="flex-1 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)]"
                      />
                    </div>
                    {attachmentName && (
                      <p className="text-xs text-[var(--text-success)] mt-1.5 inline-flex items-center gap-1">
                        <Paperclip className="w-3.5 h-3.5" />
                        Terunggah: {attachmentName}
                      </p>
                    )}
                  </div>

                  <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => goToStep(1)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-2)] text-sm font-semibold text-[var(--text-main)] hover:border-[var(--accent)] transition"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Kembali
                    </button>
                    <button
                      type="button"
                      onClick={() => goToStep(3)}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-semibold hover:brightness-110 transition"
                    >
                      Lanjut ke Rincian
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* LANGKAH 3: Rincian Dinamis & Kirim */}
              {step === 3 && (
                <div className="space-y-5">
                  <div>
                    <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-main)]">
                      Rincian {formType || "Permintaan"}
                    </h1>
                    <p className="text-sm text-[var(--text-muted)] mt-1">
                      Lengkapi rincian teknis sesuai template, lalu kirim permintaan.
                    </p>
                  </div>

                  {/* Ringkasan Pilihan */}
                  <div className="rounded-xl bg-[var(--bg-surface-3)] border border-[var(--border-subtle)] p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-main)]">
                        {formType}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-main)]">
                        {unit}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-main)]">
                        Prioritas: {priority}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-mono font-semibold text-[var(--text-main)]">
                        Target: {neededDate || "-"}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[var(--text-main)]">
                      {title}{" "}
                      <span className="font-normal text-[var(--text-muted)]">
                        — {requesterName} ({requesterRole})
                      </span>
                    </p>
                  </div>

                  {formType === "Permintaan Dashboard" && (
                    <div className="space-y-4">
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-[var(--text-muted)]">
                            Cakupan Data &amp; Insight yang Ingin Diambil{" "}
                            <span className="text-[var(--st-rev-dot)]">*</span>
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              setDashboardRows((prev) => [...prev, { scope: "", insight: "" }])
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)]"
                          >
                            <Plus className="w-3.5 h-3.5" /> Tambah Baris
                          </button>
                        </div>
                        {dashboardRows.map((row, idx) => (
                          <div
                            key={idx}
                            className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] rounded-xl p-3"
                          >
                            <div className="sm:col-span-5">
                              <input
                                id={idx === 0 ? "dashboard_rows" : undefined}
                                value={row.scope}
                                onChange={(e) => {
                                  const next = [...dashboardRows];
                                  next[idx] = { ...next[idx], scope: e.target.value };
                                  setDashboardRows(next);
                                  clearFieldError("dashboard_rows");
                                }}
                                placeholder="Cakupan / ruang lingkup data"
                                className={`w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-sm text-[var(--text-main)] ${idx === 0 ? errRing("dashboard_rows") : ""}`}
                              />
                            </div>
                            <div className="sm:col-span-6">
                              <input
                                value={row.insight}
                                onChange={(e) => {
                                  const next = [...dashboardRows];
                                  next[idx] = { ...next[idx], insight: e.target.value };
                                  setDashboardRows(next);
                                  clearFieldError("dashboard_rows");
                                }}
                                placeholder="Insight (mis. Terlambat = mulai >= 1 jam)"
                                className="w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-sm text-[var(--text-main)]"
                              />
                            </div>
                            <div className="sm:col-span-1 flex justify-end">
                              {dashboardRows.length > 1 && (
                                <button
                                  type="button"
                                  aria-label="Hapus baris"
                                  onClick={() =>
                                    setDashboardRows((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  className="p-2 text-[var(--text-muted)] hover:text-[var(--st-rev-text)]"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                        {fieldErrors.dashboard_rows && (
                          <p className="text-xs font-medium text-[var(--text-danger)] mt-1">
                            {fieldErrors.dashboard_rows}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="dashboard_period"
                          className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
                        >
                          Periode Data
                        </label>
                        <input
                          id="dashboard_period"
                          type="text"
                          value={dashboardPeriod}
                          onChange={(e) => setDashboardPeriod(e.target.value)}
                          placeholder="Contoh: Berjalan harian, Jan–Des 2026, 3 bulan terakhir..."
                          className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="dashboard_access"
                          className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
                        >
                          Siapa Saja yang Boleh Mengakses Dashboard?{" "}
                          <span className="text-[var(--st-rev-dot)]">*</span>
                        </label>
                        <textarea
                          id="dashboard_access"
                          required
                          rows={2}
                          value={dashboardAccess}
                          onChange={(e) => {
                            setDashboardAccess(e.target.value);
                            clearFieldError("dashboard_access");
                          }}
                          placeholder="Sebutkan unit / jabatan yang berhak mengakses..."
                          className={`w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)] ${errRing("dashboard_access")}`}
                        />
                        {fieldErrors.dashboard_access && (
                          <p className="text-xs font-medium text-[var(--text-danger)] mt-1">
                            {fieldErrors.dashboard_access}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {formType === "Permintaan Form" && (
                    <div className="space-y-4">
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-[var(--text-muted)]">
                            Daftar Field Form <span className="text-[var(--st-rev-dot)]">*</span>
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              setFormFields((prev) => [
                                ...prev,
                                { name: "", type: "Teks", options: "", required: "Ya", validation: "" },
                              ])
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)]"
                          >
                            <Plus className="w-3.5 h-3.5" /> Tambah Field
                          </button>
                        </div>
                        {formFields.map((field, idx) => (
                          <div
                            key={idx}
                            className="bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] rounded-xl p-3 space-y-2.5"
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                              <div className="sm:col-span-5">
                                <input
                                  id={idx === 0 ? "form_fields" : undefined}
                                  value={field.name}
                                  onChange={(e) => {
                                    const next = [...formFields];
                                    next[idx] = { ...next[idx], name: e.target.value };
                                    setFormFields(next);
                                    clearFieldError("form_fields");
                                  }}
                                  placeholder="Nama field"
                                  className={`w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-sm text-[var(--text-main)] ${idx === 0 ? errRing("form_fields") : ""}`}
                                />
                              </div>
                              <div className="sm:col-span-3">
                                <ModernSelect
                                  ariaLabel="Tipe field"
                                  value={field.type}
                                  onChange={(val) => {
                                    const next = [...formFields];
                                    next[idx] = { ...next[idx], type: val };
                                    setFormFields(next);
                                  }}
                                  options={fieldOptions.form_fields.map((t) => ({
                                    value: t,
                                    label: t,
                                  }))}
                                />
                              </div>
                              <div className="sm:col-span-3">
                                <ModernSelect
                                  ariaLabel="Wajib diisi"
                                  value={field.required}
                                  onChange={(val) => {
                                    const next = [...formFields];
                                    next[idx] = { ...next[idx], required: val as "Ya" | "Tidak" };
                                    setFormFields(next);
                                  }}
                                  options={[
                                    { value: "Ya", label: "Wajib: Ya" },
                                    { value: "Tidak", label: "Wajib: Tidak" },
                                  ]}
                                />
                              </div>
                              <div className="sm:col-span-1 flex justify-end">
                                {formFields.length > 1 && (
                                  <button
                                    type="button"
                                    aria-label="Hapus field"
                                    onClick={() =>
                                      setFormFields((prev) => prev.filter((_, i) => i !== idx))
                                    }
                                    className="p-1.5 text-[var(--text-muted)] hover:text-[var(--st-rev-text)]"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                value={field.validation}
                                onChange={(e) => {
                                  const next = [...formFields];
                                  next[idx] = { ...next[idx], validation: e.target.value };
                                  setFormFields(next);
                                }}
                                placeholder="Aturan validasi (opsional, mis. angka 0-100)"
                                className="w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                              />
                              {field.type === "Pilihan" && (
                                <input
                                  value={field.options}
                                  onChange={(e) => {
                                    const next = [...formFields];
                                    next[idx] = { ...next[idx], options: e.target.value };
                                    setFormFields(next);
                                  }}
                                  placeholder="Pilihan nilai (pisah koma, mis. IGD, RAJAL, RANAP)"
                                  className="w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                                />
                              )}
                            </div>
                          </div>
                        ))}
                        {fieldErrors.form_fields && (
                          <p className="text-xs font-medium text-[var(--text-danger)] mt-1">
                            {fieldErrors.form_fields}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="approval_flow"
                          className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
                        >
                          Perlu Alur Persetujuan? Jelaskan (opsional)
                        </label>
                        <textarea
                          id="approval_flow"
                          rows={2}
                          value={approvalFlow}
                          onChange={(e) => setApprovalFlow(e.target.value)}
                          placeholder="Mis. setelah diisi staff, perlu disetujui kepala unit..."
                          className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)]"
                        />
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-[var(--text-muted)] mb-2">
                          Output yang Diinginkan{" "}
                          <span className="text-[var(--st-rev-dot)]">*</span>
                        </p>
                        <div id="form_outputs" className="flex flex-wrap gap-2.5">
                          {fieldOptions.form_outputs.map((opt) => {
                            const active = formOutputs.includes(opt);
                            return (
                              <button
                                key={opt}
                                type="button"
                                aria-pressed={active}
                                onClick={() => toggleFormOutput(opt)}
                                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition ${
                                  active
                                    ? "bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]"
                                    : "bg-[var(--bg-surface-2)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent)]"
                                } ${errRing("form_outputs")}`}
                              >
                                {active && <Check className="w-3.5 h-3.5" />}
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {fieldErrors.form_outputs && (
                          <p className="text-xs font-medium text-[var(--text-danger)] mt-1">
                            {fieldErrors.form_outputs}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {formType === "Permintaan Data" && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="data_purpose"
                            className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
                          >
                            Keperluan Data
                          </label>
                          <ModernSelect
                            id="data_purpose"
                            size="md"
                            value={dataPurpose}
                            onChange={(val) => setDataPurpose(val)}
                            options={fieldOptions.data_purpose.map((opt) => ({
                              value: opt,
                              label: opt,
                            }))}
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="data_format"
                            className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
                          >
                            Format Output
                          </label>
                          <ModernSelect
                            id="data_format"
                            size="md"
                            value={dataFormat}
                            onChange={(val) => setDataFormat(val)}
                            options={fieldOptions.output_format.map((fmt) => ({
                              value: fmt,
                              label: fmt,
                            }))}
                          />
                        </div>
                      </div>

                      {dataPurpose === "Lainnya" && (
                        <input
                          aria-label="Keperluan data lainnya"
                          value={dataPurposeOther}
                          onChange={(e) => setDataPurposeOther(e.target.value)}
                          placeholder="Sebutkan keperluan data lainnya..."
                          className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)]"
                        />
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="data_date_start"
                            className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
                          >
                            Periode Data — Dari{" "}
                            <span className="text-[var(--st-rev-dot)]">*</span>
                          </label>
                          <input
                            id="data_date_start"
                            type="date"
                            required
                            value={dataDateStart}
                            onChange={(e) => {
                              setDataDateStart(e.target.value);
                              clearFieldError("data_date_start");
                            }}
                            className={`w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)] ${errRing("data_date_start")}`}
                          />
                          {fieldErrors.data_date_start && (
                            <p className="text-xs font-medium text-[var(--text-danger)] mt-1">
                              {fieldErrors.data_date_start}
                            </p>
                          )}
                        </div>
                        <div>
                          <label
                            htmlFor="data_date_end"
                            className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
                          >
                            Periode Data — Sampai{" "}
                            <span className="text-[var(--st-rev-dot)]">*</span>
                          </label>
                          <input
                            id="data_date_end"
                            type="date"
                            required
                            value={dataDateEnd}
                            onChange={(e) => {
                              setDataDateEnd(e.target.value);
                              clearFieldError("data_date_end");
                            }}
                            className={`w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)] ${errRing("data_date_end")}`}
                          />
                          {fieldErrors.data_date_end && (
                            <p className="text-xs font-medium text-[var(--text-danger)] mt-1">
                              {fieldErrors.data_date_end}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-[var(--text-muted)]">
                            Daftar Kolom Data <span className="text-[var(--st-rev-dot)]">*</span>
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              setDataColumns((prev) => [...prev, { name: "", note: "" }])
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)]"
                          >
                            <Plus className="w-3.5 h-3.5" /> Tambah Kolom
                          </button>
                        </div>
                        {dataColumns.map((col, idx) => (
                          <div
                            key={idx}
                            className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] rounded-xl p-3"
                          >
                            <input
                              id={idx === 0 ? "data_columns" : undefined}
                              value={col.name}
                              onChange={(e) => {
                                const next = [...dataColumns];
                                next[idx] = { ...next[idx], name: e.target.value };
                                setDataColumns(next);
                                clearFieldError("data_columns");
                              }}
                              placeholder="Nama kolom (mis. No. RM, Tanggal Masuk)"
                              className={`sm:col-span-5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-sm text-[var(--text-main)] ${idx === 0 ? errRing("data_columns") : ""}`}
                            />
                            <input
                              value={col.note}
                              onChange={(e) => {
                                const next = [...dataColumns];
                                next[idx] = { ...next[idx], note: e.target.value };
                                setDataColumns(next);
                              }}
                              placeholder="Keterangan kolom (opsional)"
                              className="sm:col-span-6 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-sm text-[var(--text-main)]"
                            />
                            <div className="sm:col-span-1 flex justify-end">
                              {dataColumns.length > 1 && (
                                <button
                                  type="button"
                                  aria-label="Hapus kolom"
                                  onClick={() =>
                                    setDataColumns((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  className="p-1.5 text-[var(--text-muted)] hover:text-[var(--st-rev-text)]"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                        {fieldErrors.data_columns && (
                          <p className="text-xs font-medium text-[var(--text-danger)] mt-1">
                            {fieldErrors.data_columns}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="data_filter_criteria"
                          className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
                        >
                          Kriteria Filter Data <span className="text-[var(--st-rev-dot)]">*</span>
                        </label>
                        <textarea
                          id="data_filter_criteria"
                          required
                          rows={2}
                          value={dataFilterCriteria}
                          onChange={(e) => {
                            setDataFilterCriteria(e.target.value);
                            clearFieldError("data_filter_criteria");
                          }}
                          placeholder="Mis. hanya pasien BPJS, rawat inap, diagnosis tertentu..."
                          className={`w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)] ${errRing("data_filter_criteria")}`}
                        />
                        {fieldErrors.data_filter_criteria && (
                          <p className="text-xs font-medium text-[var(--text-danger)] mt-1">
                            {fieldErrors.data_filter_criteria}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {formType &&
                    formType !== "Permintaan Dashboard" &&
                    formType !== "Permintaan Form" &&
                    formType !== "Permintaan Data" && (
                      <div>
                        <label
                          htmlFor="detail_notes"
                          className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5"
                        >
                          Rincian Kebutuhan {formType}{" "}
                          <span className="text-[var(--st-rev-dot)]">*</span>
                        </label>
                        <textarea
                          id="detail_notes"
                          required
                          rows={4}
                          value={detailNotes}
                          onChange={(e) => {
                            setDetailNotes(e.target.value);
                            clearFieldError("detail_notes");
                          }}
                          placeholder="Jelaskan langkah alur kerja / persetujuan antar unit yang dibutuhkan..."
                          className={`w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)] ${errRing("detail_notes")}`}
                        />
                        {fieldErrors.detail_notes && (
                          <p className="text-xs font-medium text-[var(--text-danger)] mt-1">
                            {fieldErrors.detail_notes}
                          </p>
                        )}
                      </div>
                    )}

                  {/* Pernyataan */}
                  <div
                    className={`rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] p-4 ${errRing("agreed")}`}
                  >
                    <label className="flex items-start gap-2.5 text-xs text-[var(--text-main)] cursor-pointer">
                      <input
                        id="agreed"
                        type="checkbox"
                        checked={agreed}
                        onChange={(e) => {
                          setAgreed(e.target.checked);
                          clearFieldError("agreed");
                        }}
                        className="mt-0.5"
                      />
                      <span>
                        Saya menyatakan hasil permintaan ini hanya digunakan untuk keperluan yang
                        disebutkan di atas.
                      </span>
                    </label>
                    {fieldErrors.agreed && (
                      <p className="text-xs font-medium text-[var(--text-danger)] mt-1.5 pl-6">
                        {fieldErrors.agreed}
                      </p>
                    )}
                  </div>

                  <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => goToStep(2)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-2)] text-sm font-semibold text-[var(--text-main)] hover:border-[var(--accent)] transition"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Kembali
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-semibold hover:brightness-110 disabled:opacity-50 transition"
                    >
                      <Send className="w-4 h-4" />
                      {submitting ? "Mengirim..." : "Kirim Permintaan"}
                    </button>
                  </div>
                </div>
              )}
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
