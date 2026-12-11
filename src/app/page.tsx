"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink, Paperclip, Plus, Send, Trash2, Upload } from "lucide-react";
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
  const [formType, setFormType] = useState<RequestFormType | "">("");

  // Identitas
  const [requesterName, setRequesterName] = useState("");
  const [requesterRole, setRequesterRole] = useState("");
  const [unit, setUnit] = useState("");
  const [requesterWa, setRequesterWa] = useState("");

  // Kebutuhan umum
  const [title, setTitle] = useState("");
  const [goal, setGoal] = useState("");
  const [endUser, setEndUser] = useState("");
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

  // Rincian Alur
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
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    const target =
      el.matches("button, input, textarea, select")
        ? (el as HTMLElement)
        : (el.querySelector("button, input, textarea, select") as HTMLElement | null);
    target?.focus({ preventScroll: true });
  }

  function errRing(key: string): string {
    return fieldErrors[key]
      ? "border-[var(--st-rev-border)] ring-1 ring-[var(--st-rev-border)]"
      : "";
  }

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(REQUESTER_STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as SavedRequesterIdentity;
        if (typeof saved.requester_name === "string") setRequesterName(saved.requester_name);
        if (typeof saved.requester_role === "string") setRequesterRole(saved.requester_role);
        if (typeof saved.unit === "string") setUnit(saved.unit);
        if (typeof saved.requester_wa === "string") setRequesterWa(saved.requester_wa);
      }
    } catch {
      // Ignore storage read errors (e.g., private mode / invalid JSON)
    }

    fetch("/api/public/form-config", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.units?.length) {
          setUnitOptions(data.units);
          setUnit((prev) => (prev && !data.units.includes(prev) ? "" : prev));
        }
        if (data?.formTypes?.length) setFormTypes(data.formTypes);
        if (data?.fieldOptions) {
          const roles: string[] | undefined = data.fieldOptions.requester_role;
          if (roles?.length) {
            setRequesterRole((prev) => (prev && !roles.includes(prev) ? "" : prev));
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
      })
      .catch(() => {});
  }, []);

  function resetRequestDetails() {
    setFormType("");
    setTitle("");
    setGoal("");
    setEndUser("");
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
  }

  function resetRequesterIdentity() {
    setRequesterName("");
    setRequesterRole("");
    setUnit("");
    setRequesterWa("");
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

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    const errors: Record<string, string> = {};
    if (!formType) {
      errors.form_type = "Harap isi jenis permintaan terlebih dahulu.";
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
    if (title.trim().length < 3) {
      errors.title = "Judul permintaan wajib diisi (min. 3 karakter).";
    }
    if (!goal.trim()) {
      errors.goal = "Tujuan / keputusan wajib diisi.";
    }
    if (!endUser.trim()) {
      errors.end_user = "Pengguna akhir wajib diisi.";
    }
    if (!priority.trim()) {
      errors.priority = "Pilih prioritas terlebih dahulu.";
    }
    if (!neededDate.trim()) {
      errors.needed_date = "Tanggal dibutuhkan wajib diisi.";
    }
    if (!priorityReason.trim()) {
      errors.priority_reason = "Alasan prioritas wajib diisi.";
    }

    if (!formType) {
      // form_type error already recorded above
    } else if (formType === "Permintaan Dashboard") {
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
    } else {
      if (!detailNotes.trim()) {
        errors.detail_notes = `Rincian kebutuhan ${formType} wajib diisi.`;
      }
    }

    if (!agreed) {
      errors.agreed = "Centang pernyataan persetujuan terlebih dahulu.";
    }

    const errorKeys = Object.keys(errors);
    if (errorKeys.length > 0) {
      setFieldErrors(errors);
      setError("Masih ada kolom wajib yang belum diisi. Silakan lengkapi kolom yang ditandai.");
      focusField(errorKeys[0]);
      return;
    }
    setFieldErrors({});

    const basePayload: Record<string, unknown> = {
      requester_role: requesterRole.trim(),
      goal: goal.trim(),
      end_user: endUser.trim(),
      priority,
      priority_reason: priorityReason.trim(),
      needed_date: neededDate,
      attachment_url: attachmentUrl.trim(),
      attachment_name: attachmentName.trim(),
    };

    if (!formType) {
      // form_type error already recorded above
    } else if (formType === "Permintaan Dashboard") {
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
    } else {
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
      setReceipt(data as Receipt);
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

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[var(--sb-border)] bg-[var(--bg-sidebar)]">
        <div className="max-w-4xl mx-auto px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-[var(--sb-active-bg)] text-[var(--sb-active-text)] flex items-center justify-center font-bold text-base">
              D
            </span>
            <div>
              <p className="text-base sm:text-lg font-bold text-[var(--sb-text)] leading-tight">Ruang DTO</p>
              <p className="text-xs sm:text-sm text-[var(--sb-muted)]">Form Pengajuan Request Unit</p>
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

      <main className="flex-1 max-w-3xl w-full mx-auto px-5 py-8">
        {receipt ? (
          <section className="bg-[var(--bg-surface)] border border-[var(--st-done-border)] rounded-2xl p-6 sm:p-8 space-y-6">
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
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 sm:p-8 space-y-6">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-main)]">
                Form Permintaan Unit ke Tim DTO
              </h1>
              <p className="text-base text-[var(--text-muted)] mt-1.5">
                Pilih jenis permintaan terlebih dahulu agar pertanyaan menyesuaikan template.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] px-4 py-3 text-sm text-[var(--st-rev-text)]"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-7">
              {/* Jenis Permintaan */}
              <div className="rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] p-4 space-y-2">
                <label
                  htmlFor="form_type"
                  className="block text-xs font-semibold uppercase tracking-wider text-[var(--accent-bright)]"
                >
                  Jenis Permintaan <span className="text-[var(--st-rev-dot)]">*</span>
                </label>
                <ModernSelect
                  id="form_type"
                  size="md"
                  value={formType}
                  placeholder="Pilih jenis permintaan..."
                  className={fieldErrors.form_type ? "rounded-xl ring-1 ring-[var(--st-rev-border)]" : ""}
                  onChange={(val) => {
                    setFormType(val as RequestFormType);
                    setFieldErrors({});
                    setError("");
                  }}
                  options={formTypes.map((ft) => ({
                    value: ft.value,
                    label: ft.label,
                  }))}
                />
                {!formType && (
                  <p className="text-xs font-medium text-[var(--text-danger)]">
                    Harap isi jenis permintaan terlebih dahulu.
                  </p>
                )}
                {activeTemplate && (
                  <p className="text-xs text-[var(--text-muted)]">{activeTemplate.subtitle}</p>
                )}
              </div>

              {/* 1. Identitas */}
              <fieldset className="space-y-4">
                <legend className="text-sm font-bold text-[var(--text-main)] border-b border-[var(--border-subtle)] pb-2 w-full flex items-center justify-between gap-2">
                  <span>1. Identitas Pemohon</span>
                  {(requesterName || requesterRole || unit || requesterWa) && (
                    <button
                      type="button"
                      onClick={resetRequesterIdentity}
                      className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-danger)] transition-colors"
                    >
                      Reset Identitas
                    </button>
                  )}
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="requester_name" className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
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
                      <p className="text-[11px] font-medium text-[var(--text-danger)] mt-1">{fieldErrors.requester_name}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="requester_role" className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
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
                      className={fieldErrors.requester_role ? "rounded-xl ring-1 ring-[var(--st-rev-border)]" : ""}
                      options={fieldOptions.requester_role.map((r) => ({ value: r, label: r }))}
                    />
                    {fieldErrors.requester_role && (
                      <p className="text-[11px] font-medium text-[var(--text-danger)] mt-1">{fieldErrors.requester_role}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="unit" className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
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
                      className={fieldErrors.unit ? "rounded-xl ring-1 ring-[var(--st-rev-border)]" : ""}
                      options={unitOptions.map((u) => ({ value: u, label: u }))}
                    />
                    {fieldErrors.unit && (
                      <p className="text-[11px] font-medium text-[var(--text-danger)] mt-1">{fieldErrors.unit}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="requester_wa" className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                      No. WA / Ext yang Bisa Dihubungi <span className="text-[var(--st-rev-dot)]">*</span>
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
                      <p className="text-[11px] font-medium text-[var(--text-danger)] mt-1">{fieldErrors.requester_wa}</p>
                    )}
                  </div>
                </div>
              </fieldset>

              {/* 2. Kebutuhan Umum */}
              <fieldset className="space-y-4">
                <legend className="text-sm font-bold text-[var(--text-main)] border-b border-[var(--border-subtle)] pb-2 w-full">
                  2. Kebutuhan Umum
                </legend>
                <div>
                  <label htmlFor="title" className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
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
                    <p className="text-[11px] font-medium text-[var(--text-danger)] mt-1">{fieldErrors.title}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="goal" className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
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
                    <p className="text-[11px] font-medium text-[var(--text-danger)] mt-1">{fieldErrors.goal}</p>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="end_user" className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                      Pengguna Akhir <span className="text-[var(--st-rev-dot)]">*</span>
                    </label>
                    <input
                      id="end_user"
                      required
                      value={endUser}
                      onChange={(e) => {
                        setEndUser(e.target.value);
                        clearFieldError("end_user");
                      }}
                      placeholder="Contoh: Kepala Unit, Dokter, Manajemen"
                      className={`w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)] ${errRing("end_user")}`}
                    />
                    {fieldErrors.end_user && (
                      <p className="text-[11px] font-medium text-[var(--text-danger)] mt-1">{fieldErrors.end_user}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="priority" className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                      Prioritas <span className="text-[var(--st-rev-dot)]">*</span>
                    </label>
                    <ModernSelect
                      id="priority"
                      size="md"
                      value={priority}
                      onChange={(val) => {
                        setPriority(val);
                        setNeededDate(getDefaultNeededDate(val));
                        clearFieldError("priority");
                        clearFieldError("needed_date");
                      }}
                      className={fieldErrors.priority ? "rounded-xl ring-1 ring-[var(--st-rev-border)]" : ""}
                      options={fieldOptions.priority.map((p) => ({
                        value: p,
                        label: p,
                        description:
                          p === "Tinggi"
                            ? "Butuh hari ini"
                            : p === "Sedang"
                              ? "Butuh dalam waktu maksimal 2 hari kerja"
                              : p === "Rendah"
                                ? "Butuh dalam waktu maksimal 5 hari kerja"
                                : undefined,
                      }))}
                    />
                    {priority && (
                      <p className="text-[11px] text-[var(--text-muted)] mt-1">
                        {priority === "Tinggi"
                          ? "Butuh hari ini"
                          : priority === "Sedang"
                            ? "Butuh dalam waktu maksimal 2 hari kerja"
                            : priority === "Rendah"
                              ? "Butuh dalam waktu maksimal 5 hari kerja"
                              : ""}
                      </p>
                    )}
                    {fieldErrors.priority && (
                      <p className="text-[11px] font-medium text-[var(--text-danger)] mt-1">{fieldErrors.priority}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="needed_date" className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                      Tanggal Dibutuhkan <span className="text-[var(--st-rev-dot)]">*</span>
                    </label>
                    <input
                      id="needed_date"
                      type="date"
                      required
                      value={neededDate}
                      onChange={(e) => {
                        setNeededDate(e.target.value);
                        clearFieldError("needed_date");
                      }}
                      className={`w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)] ${errRing("needed_date")}`}
                    />
                    {fieldErrors.needed_date && (
                      <p className="text-[11px] font-medium text-[var(--text-danger)] mt-1">{fieldErrors.needed_date}</p>
                    )}
                  </div>
                </div>
                <div>
                  <label htmlFor="priority_reason" className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                    Alasan Prioritas <span className="text-[var(--st-rev-dot)]">*</span>
                  </label>
                  <textarea
                    id="priority_reason"
                    required
                    rows={2}
                    value={priorityReason}
                    onChange={(e) => {
                      setPriorityReason(e.target.value);
                      clearFieldError("priority_reason");
                    }}
                    placeholder="Mis. dibutuhkan untuk rapat evaluasi bulanan / akreditasi..."
                    className={`w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)] ${errRing("priority_reason")}`}
                  />
                  {fieldErrors.priority_reason && (
                    <p className="text-[11px] font-medium text-[var(--text-danger)] mt-1">{fieldErrors.priority_reason}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                    Lampiran Contoh (foto, Excel, format lama — opsional)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <label className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-2)] text-xs font-semibold text-[var(--text-main)] cursor-pointer hover:border-[var(--accent)] shrink-0">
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
                      className="flex-1 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2 text-xs text-[var(--text-main)]"
                    />
                  </div>
                  {attachmentName && (
                    <p className="text-xs text-[var(--text-success)] mt-1.5 inline-flex items-center gap-1">
                      <Paperclip className="w-3 h-3" />
                      Terunggah: {attachmentName}
                    </p>
                  )}
                </div>
              </fieldset>

              {/* 3. Rincian Dinamis Sesuai Jenis Permintaan */}
              <fieldset className="space-y-4">
                <legend className="text-sm font-bold text-[var(--text-main)] border-b border-[var(--border-subtle)] pb-2 w-full">
                  3. Rincian {formType || "Permintaan"}
                </legend>

                {!formType && (
                  <p className="text-xs font-medium text-[var(--text-danger)]">
                    Harap pilih jenis permintaan terlebih dahulu untuk mengisi rincian.
                  </p>
                )}

                {formType === "Permintaan Dashboard" && (
                  <div className="space-y-4">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-medium text-[var(--text-muted)]">
                          Cakupan Data &amp; Insight yang Ingin Diambil
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            setDashboardRows((prev) => [...prev, { scope: "", insight: "" }])
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)]"
                        >
                          <Plus className="w-3.5 h-3.5" /> Tambah Baris
                        </button>
                      </div>
                      {dashboardRows.map((row, idx) => (
                        <div
                          key={idx}
                          className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] rounded-xl p-3"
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
                              className={`w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)] ${idx === 0 ? errRing("dashboard_rows") : ""}`}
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
                              className="w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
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
                                className="p-2 text-[var(--text-subtle)] hover:text-[var(--st-rev-text)]"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                      {fieldErrors.dashboard_rows && (
                        <p className="text-[11px] font-medium text-[var(--text-danger)] mt-1">{fieldErrors.dashboard_rows}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="dashboard_period" className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                        Periode Data
                      </label>
                      <input
                        id="dashboard_period"
                        type="text"
                        value={dashboardPeriod}
                        onChange={(e) => setDashboardPeriod(e.target.value)}
                        placeholder="Contoh: Berjalan harian, Jan–Des 2026, 3 bulan terakhir..."
                        className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2 text-sm text-[var(--text-main)]"
                      />
                    </div>

                    <div>
                      <label htmlFor="dashboard_access" className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                        Siapa Saja yang Boleh Mengakses Dashboard? <span className="text-[var(--st-rev-dot)]">*</span>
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
                        className={`w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2 text-sm text-[var(--text-main)] ${errRing("dashboard_access")}`}
                      />
                      {fieldErrors.dashboard_access && (
                        <p className="text-[11px] font-medium text-[var(--text-danger)] mt-1">{fieldErrors.dashboard_access}</p>
                      )}
                    </div>
                  </div>
                )}

                {formType === "Permintaan Form" && (
                  <div className="space-y-4">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-medium text-[var(--text-muted)]">
                          Daftar Field Form
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            setFormFields((prev) => [
                              ...prev,
                              { name: "", type: "Teks", options: "", required: "Ya", validation: "" },
                            ])
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)]"
                        >
                          <Plus className="w-3.5 h-3.5" /> Tambah Field
                        </button>
                      </div>
                      {formFields.map((field, idx) => (
                        <div
                          key={idx}
                          className="bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] rounded-xl p-3 space-y-2"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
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
                              className={`sm:col-span-4 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)] ${idx === 0 ? errRing("form_fields") : ""}`}
                            />
                            <select
                              value={field.type}
                              onChange={(e) => {
                                const next = [...formFields];
                                next[idx] = { ...next[idx], type: e.target.value };
                                setFormFields(next);
                              }}
                              className="sm:col-span-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                            >
                              {fieldOptions.form_fields.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                            <select
                              value={field.required}
                              onChange={(e) => {
                                const next = [...formFields];
                                next[idx] = {
                                  ...next[idx],
                                  required: e.target.value as "Ya" | "Tidak",
                                };
                                setFormFields(next);
                              }}
                              className="sm:col-span-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                            >
                              <option value="Ya">Wajib: Ya</option>
                              <option value="Tidak">Wajib: Tidak</option>
                            </select>
                            <input
                              value={field.validation}
                              onChange={(e) => {
                                const next = [...formFields];
                                next[idx] = { ...next[idx], validation: e.target.value };
                                setFormFields(next);
                              }}
                              placeholder="Validasi (opsional)"
                              className="sm:col-span-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                            />
                            <div className="sm:col-span-1 flex justify-end">
                              {formFields.length > 1 && (
                                <button
                                  type="button"
                                  aria-label="Hapus field"
                                  onClick={() =>
                                    setFormFields((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  className="p-1.5 text-[var(--text-subtle)] hover:text-[var(--st-rev-text)]"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                          {field.type === "Pilihan" && (
                            <input
                              value={field.options}
                              onChange={(e) => {
                                const next = [...formFields];
                                next[idx] = { ...next[idx], options: e.target.value };
                                setFormFields(next);
                              }}
                              placeholder="Pilihan nilai (pisahkan dengan koma, mis. IGD, RAJAL, RANAP)"
                              className="w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                            />
                          )}
                        </div>
                      ))}
                      {fieldErrors.form_fields && (
                        <p className="text-[11px] font-medium text-[var(--text-danger)] mt-1">{fieldErrors.form_fields}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="approval_flow" className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                        Perlu Alur Persetujuan? Jelaskan (opsional)
                      </label>
                      <textarea
                        id="approval_flow"
                        rows={2}
                        value={approvalFlow}
                        onChange={(e) => setApprovalFlow(e.target.value)}
                        placeholder="Mis. setelah diisi staff, perlu disetujui kepala unit..."
                        className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2 text-sm text-[var(--text-main)]"
                      />
                    </div>

                    <div>
                      <p className="text-xs font-medium text-[var(--text-muted)] mb-2">
                        Output yang Diinginkan <span className="text-[var(--st-rev-dot)]">*</span>
                      </p>
                      <div id="form_outputs" className="flex flex-wrap gap-3">
                        {fieldOptions.form_outputs.map((opt) => (
                          <label
                            key={opt}
                            className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-xs text-[var(--text-main)] cursor-pointer ${errRing("form_outputs")}`}
                          >
                            <input
                              type="checkbox"
                              checked={formOutputs.includes(opt)}
                              onChange={() => toggleFormOutput(opt)}
                            />
                            {opt}
                          </label>
                        ))}
                      </div>
                      {fieldErrors.form_outputs && (
                        <p className="text-[11px] font-medium text-[var(--text-danger)] mt-1">{fieldErrors.form_outputs}</p>
                      )}
                    </div>
                  </div>
                )}

                {formType === "Permintaan Data" && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="data_purpose" className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                          Keperluan Data
                        </label>
                        <select
                          id="data_purpose"
                          value={dataPurpose}
                          onChange={(e) => setDataPurpose(e.target.value)}
                          className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                        >
                          {fieldOptions.data_purpose.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="data_format" className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                          Format Output
                        </label>
                        <select
                          id="data_format"
                          value={dataFormat}
                          onChange={(e) => setDataFormat(e.target.value)}
                          className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                        >
                          {fieldOptions.output_format.map((fmt) => (
                            <option key={fmt} value={fmt}>
                              {fmt}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {dataPurpose === "Lainnya" && (
                      <input
                        aria-label="Keperluan data lainnya"
                        value={dataPurposeOther}
                        onChange={(e) => setDataPurposeOther(e.target.value)}
                        placeholder="Sebutkan keperluan data lainnya..."
                        className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2 text-xs text-[var(--text-main)]"
                      />
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="data_date_start" className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                          Periode Data — Dari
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
                          className={`w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)] ${errRing("data_date_start")}`}
                        />
                        {fieldErrors.data_date_start && (
                          <p className="text-[11px] font-medium text-[var(--text-danger)] mt-1">{fieldErrors.data_date_start}</p>
                        )}
                      </div>
                      <div>
                        <label htmlFor="data_date_end" className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                          Periode Data — Sampai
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
                          className={`w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)] ${errRing("data_date_end")}`}
                        />
                        {fieldErrors.data_date_end && (
                          <p className="text-[11px] font-medium text-[var(--text-danger)] mt-1">{fieldErrors.data_date_end}</p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-medium text-[var(--text-muted)]">
                          Daftar Kolom Data
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            setDataColumns((prev) => [...prev, { name: "", note: "" }])
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)]"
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
                            className={`sm:col-span-5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)] ${idx === 0 ? errRing("data_columns") : ""}`}
                          />
                          <input
                            value={col.note}
                            onChange={(e) => {
                              const next = [...dataColumns];
                              next[idx] = { ...next[idx], note: e.target.value };
                              setDataColumns(next);
                            }}
                              placeholder="Keterangan kolom (opsional)"
                              className="sm:col-span-6 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                            />
                            <div className="sm:col-span-1 flex justify-end">
                              {dataColumns.length > 1 && (
                                <button
                                  type="button"
                                  aria-label="Hapus kolom"
                                  onClick={() =>
                                    setDataColumns((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  className="p-1.5 text-[var(--text-subtle)] hover:text-[var(--st-rev-text)]"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      {fieldErrors.data_columns && (
                        <p className="text-[11px] font-medium text-[var(--text-danger)] mt-1">{fieldErrors.data_columns}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="data_filter_criteria" className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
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
                        className={`w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2 text-sm text-[var(--text-main)] ${errRing("data_filter_criteria")}`}
                      />
                      {fieldErrors.data_filter_criteria && (
                        <p className="text-[11px] font-medium text-[var(--text-danger)] mt-1">{fieldErrors.data_filter_criteria}</p>
                      )}
                    </div>
                  </div>
                )}

                {formType === "Alur" && (
                  <div>
                    <label htmlFor="detail_notes" className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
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
                      <p className="text-[11px] font-medium text-[var(--text-danger)] mt-1">{fieldErrors.detail_notes}</p>
                    )}
                  </div>
                )}
              </fieldset>

              {/* 4. Pernyataan */}
              <div className={`rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] p-4 ${errRing("agreed")}`}>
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
                  <p className="text-[11px] font-medium text-[var(--text-danger)] mt-1.5 pl-6">{fieldErrors.agreed}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-semibold hover:brightness-110 disabled:opacity-50 transition"
              >
                <Send className="w-4 h-4" />
                {submitting ? "Mengirim..." : "Kirim Permintaan"}
              </button>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
