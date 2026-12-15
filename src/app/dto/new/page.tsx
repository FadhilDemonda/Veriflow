"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Paperclip, Plus, Send, Trash2, Upload, X } from "lucide-react";
import { DtoShell } from "@/components/DtoShell";
import { ModernSelect } from "@/components/ModernSelect";
import {
  DATA_FORMAT_OPTIONS,
  DATA_PURPOSE_OPTIONS,
  DEFAULT_UNIT_OPTIONS,
  FORM_FIELD_TYPES,
  FORM_OUTPUT_OPTIONS,
  PRIORITY_OPTIONS,
  REQUESTER_ROLE_OPTIONS,
  REQUEST_FORM_TYPES,
  getDefaultNeededDate,
  getPriorityHint,
  type DataColumnRow,
  type DashboardScopeRow,
  type FormFieldRow,
  type RequestFormType,
} from "@/lib/form-templates";
import type { MasterFormTypeOption } from "@/lib/master-data";
import {
  MAX_ATTACHMENTS_PER_TICKET,
  UPLOAD_ACCEPT_ATTR,
  parseAttachments,
  serializeAttachments,
  validateUploadMeta,
  type AttachmentItem,
} from "@/lib/upload-validation";
import { useDtoWorkspace } from "@/lib/use-dto-workspace";

export default function DtoNewTaskPage() {
  const router = useRouter();
  const { loading, error: workspaceError, user, users, tickets } = useDtoWorkspace();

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

  // Pengaturan Tugas Internal
  const [formType, setFormType] = useState<RequestFormType>("Permintaan Dashboard");
  const [taskCategory, setTaskCategory] = useState<"" | "SPRINT" | "PROJEK">("");
  const [executorNik, setExecutorNik] = useState("");
  const [status, setStatus] = useState<"SUBMITTED" | "IN_PROGRESS" | "DONE">("IN_PROGRESS");
  const picInitialized = useRef(false);

  // 1. Identitas Pemohon (opsional)
  const [requesterName, setRequesterName] = useState("");
  const [requesterRole, setRequesterRole] = useState("");
  const [unit, setUnit] = useState("");
  const [requesterWa, setRequesterWa] = useState("");

  // 2. Kebutuhan Umum (opsional)
  const [title, setTitle] = useState("");
  const [goal, setGoal] = useState("");
  const [priority, setPriority] = useState("");
  const [priorityReason, setPriorityReason] = useState("");
  const [neededDate, setNeededDate] = useState("");
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [manualAttachmentUrl, setManualAttachmentUrl] = useState("");
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState("");

  // 3. Rincian Dashboard (opsional)
  const [dashboardRows, setDashboardRows] = useState<DashboardScopeRow[]>([
    { scope: "", insight: "" },
  ]);
  const [dashboardPeriod, setDashboardPeriod] = useState("");
  const [dashboardAccess, setDashboardAccess] = useState("");

  // 3. Rincian Form (opsional)
  const [formFields, setFormFields] = useState<FormFieldRow[]>([
    { name: "", type: "Teks", options: "", required: "Ya", validation: "" },
  ]);
  const [approvalFlow, setApprovalFlow] = useState("");
  const [formOutputs, setFormOutputs] = useState<string[]>([]);

  // 3. Rincian Data (opsional)
  const [dataPurpose, setDataPurpose] = useState("");
  const [dataPurposeOther, setDataPurposeOther] = useState("");
  const [dataDateStart, setDataDateStart] = useState("");
  const [dataDateEnd, setDataDateEnd] = useState("");
  const [dataColumns, setDataColumns] = useState<DataColumnRow[]>([{ name: "", note: "" }]);
  const [dataFilterCriteria, setDataFilterCriteria] = useState("");
  const [dataFormat, setDataFormat] = useState("");

  // 3. Rincian Alur / lainnya (opsional)
  const [detailNotes, setDetailNotes] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/public/form-config", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.units?.length) setUnitOptions(data.units);
        if (data?.formTypes?.length) setFormTypes(data.formTypes);
        if (data?.fieldOptions) {
          setFieldOptions((prev) => ({
            requester_role: data.fieldOptions.requester_role?.length
              ? data.fieldOptions.requester_role
              : prev.requester_role,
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

  useEffect(() => {
    if (user?.nik && !picInitialized.current) {
      picInitialized.current = true;
      setExecutorNik(user.nik);
    }
  }, [user]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[var(--text-muted)]">
        Memuat form tugas...
      </div>
    );
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    if (attachments.length + files.length > MAX_ATTACHMENTS_PER_TICKET) {
      setError(`Maksimal ${MAX_ATTACHMENTS_PER_TICKET} file lampiran per permintaan.`);
      e.target.value = "";
      return;
    }

    for (const file of files) {
      const check = validateUploadMeta({
        name: file.name,
        size: file.size,
        mimeType: file.type,
      });
      if (!check.ok) {
        setError(`${file.name}: ${check.error}`);
        e.target.value = "";
        return;
      }
    }

    setUploadingFile(true);
    setError("");
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadStatusText(
          files.length > 1 ? `Mengunggah ${i + 1}/${files.length}...` : "Mengunggah..."
        );
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/public/upload", { method: "POST", body: fd });
        const json = await res.json();
        if (!res.ok) {
          setError(`${file.name}: ${json.error || "Gagal mengunggah file lampiran."}`);
          break;
        }
        setAttachments((prev) => [
          ...prev,
          {
            url: json.url || json.path,
            name: json.original_name || file.name,
          },
        ]);
      }
    } catch {
      setError("Gagal mengunggah file lampiran.");
    } finally {
      e.target.value = "";
      setUploadingFile(false);
      setUploadStatusText("");
    }
  }

  function toggleFormOutput(opt: string) {
    setFormOutputs((prev) =>
      prev.includes(opt) ? prev.filter((item) => item !== opt) : [...prev, opt]
    );
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (uploadingFile) return;
    setError("");

    const payload: Record<string, unknown> = {};
    if (taskCategory) payload.task_category = taskCategory;
    if (requesterRole.trim()) payload.requester_role = requesterRole.trim();
    if (goal.trim()) payload.goal = goal.trim();
    if (priority.trim()) payload.priority = priority.trim();
    if (priority === "Tinggi" && priorityReason.trim()) {
      payload.priority_reason = priorityReason.trim();
    }
    const manualItems = parseAttachments(manualAttachmentUrl);
    const serializedAttachments = serializeAttachments([...attachments, ...manualItems]);

    if (neededDate.trim()) payload.needed_date = neededDate.trim();
    if (serializedAttachments.attachment_url) {
      payload.attachment_url = serializedAttachments.attachment_url;
    }
    if (serializedAttachments.attachment_name) {
      payload.attachment_name = serializedAttachments.attachment_name;
    }

    if (formType === "Permintaan Dashboard") {
      const validRows = dashboardRows.filter((r) => r.scope.trim() || r.insight.trim());
      if (validRows.length > 0) payload.dashboard_rows = validRows;
      if (dashboardPeriod.trim()) payload.period_mode = dashboardPeriod.trim();
      if (dashboardAccess.trim()) payload.access_scope = dashboardAccess.trim();
    } else if (formType === "Permintaan Form") {
      const validFields = formFields.filter((f) => f.name.trim());
      if (validFields.length > 0) payload.form_fields = validFields;
      if (approvalFlow.trim()) payload.approval_flow = approvalFlow.trim();
      if (formOutputs.length > 0) payload.form_outputs = formOutputs;
    } else if (formType === "Permintaan Data") {
      if (dataPurpose.trim()) {
        payload.data_purpose =
          dataPurpose === "Lainnya" && dataPurposeOther.trim()
            ? `Lainnya: ${dataPurposeOther.trim()}`
            : dataPurpose;
      }
      if (dataDateStart.trim()) payload.period_start = dataDateStart.trim();
      if (dataDateEnd.trim()) payload.period_end = dataDateEnd.trim();
      const validCols = dataColumns.filter((c) => c.name.trim());
      if (validCols.length > 0) payload.data_columns = validCols;
      if (dataFilterCriteria.trim()) payload.filter_criteria = dataFilterCriteria.trim();
      if (dataFormat.trim()) payload.output_format = dataFormat.trim();
    } else {
      if (detailNotes.trim()) payload.detail_notes = detailNotes.trim();
    }

    setSaving(true);
    try {
      const res = await fetch("/api/dto/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          form_type: formType,
          requester_name: requesterName.trim(),
          requester_wa: requesterWa.trim(),
          unit: unit.trim(),
          title: title.trim(),
          executor_nik: executorNik,
          status,
          form_payload: Object.keys(payload).length > 0 ? payload : undefined,
          attachment_url: serializedAttachments.attachment_url,
          attachment_name: serializedAttachments.attachment_name,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal membuat tugas.");
        return;
      }
      router.push(`/dto/tickets/${json.ticket.ticket_id}`);
    } catch {
      setError("Koneksi bermasalah.");
    } finally {
      setSaving(false);
    }
  }

  const activeTemplate = formTypes.find((t) => t.value === formType);

  return (
    <DtoShell user={user} tickets={tickets} breadcrumb="Tambah Tugas DTO">
      <div className="max-w-3xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-main)]">Tambah Tugas DTO</h1>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              Format disamakan dengan Form Permintaan Unit — seluruh kolom bersifat opsional.
            </p>
          </div>
          <Link
            href="/dto/requests"
            className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)]"
          >
            ← Kembali
          </Link>
        </div>

        {(error || workspaceError) && (
          <div
            role="alert"
            className="rounded-xl bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] p-4 text-sm text-[var(--st-rev-text)]"
          >
            {error || workspaceError}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          noValidate
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 sm:p-8 space-y-7"
        >
          {/* Jenis Permintaan, Kategori, PIC & Status Awal */}
          <div className="rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] p-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label
                  htmlFor="nt-form-type"
                  className="block text-xs font-semibold uppercase tracking-wider text-[var(--accent-bright)] mb-1.5"
                >
                  Jenis Permintaan
                </label>
                <ModernSelect
                  id="nt-form-type"
                  size="md"
                  value={formType}
                  onChange={(val) => {
                    setFormType(val as RequestFormType);
                    setError("");
                  }}
                  options={formTypes.map((ft) => ({
                    value: ft.value,
                    label: ft.label,
                  }))}
                />
              </div>

              <div>
                <label
                  htmlFor="nt-category"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
                >
                  Kategori Tugas
                </label>
                <ModernSelect
                  id="nt-category"
                  size="md"
                  value={taskCategory}
                  onChange={(val) => setTaskCategory(val as "" | "SPRINT" | "PROJEK")}
                  placeholder="Belum ditentukan"
                  options={[
                    { value: "", label: "Belum ditentukan" },
                    { value: "SPRINT", label: "Sprint" },
                    { value: "PROJEK", label: "Projek" },
                  ]}
                />
              </div>

              <div>
                <label
                  htmlFor="nt-pic"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
                >
                  PIC
                </label>
                <ModernSelect
                  id="nt-pic"
                  size="md"
                  value={executorNik}
                  onChange={setExecutorNik}
                  placeholder="Pilih PIC..."
                  options={[
                    { value: "", label: "Belum ditentukan" },
                    ...users.map((u) => ({
                      value: u.nik,
                      label: `${u.name} (${u.nik})`,
                    })),
                  ]}
                />
              </div>

              <div>
                <label
                  htmlFor="nt-status"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
                >
                  Status Awal
                </label>
                <ModernSelect
                  id="nt-status"
                  size="md"
                  value={status}
                  onChange={(val) => setStatus(val as "SUBMITTED" | "IN_PROGRESS" | "DONE")}
                  options={[
                    { value: "SUBMITTED", label: "Verifikasi" },
                    { value: "IN_PROGRESS", label: "Dikerjakan" },
                    { value: "DONE", label: "Selesai" },
                  ]}
                />
              </div>
            </div>

            {activeTemplate && (
              <p className="text-xs text-[var(--text-muted)]">{activeTemplate.subtitle}</p>
            )}
          </div>

          {/* 1. Identitas Pemohon */}
          <fieldset className="space-y-4">
            <legend className="text-sm font-bold text-[var(--text-main)] border-b border-[var(--border-subtle)] pb-2 w-full">
              1. Identitas Pemohon
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="nt-requester-name"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
                >
                  Nama Pemohon
                </label>
                <input
                  id="nt-requester-name"
                  value={requesterName}
                  onChange={(e) => setRequesterName(e.target.value)}
                  placeholder="Contoh: dr. Rina / Kepala Unit Ranap"
                  className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)]"
                />
              </div>
              <div>
                <label
                  htmlFor="nt-requester-role"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
                >
                  Jabatan Pemohon
                </label>
                <ModernSelect
                  id="nt-requester-role"
                  size="md"
                  value={requesterRole}
                  onChange={setRequesterRole}
                  placeholder="Pilih jabatan pemohon..."
                  options={[
                    { value: "", label: "— Kosong —" },
                    ...fieldOptions.requester_role.map((r) => ({ value: r, label: r })),
                  ]}
                />
              </div>
              <div>
                <label
                  htmlFor="nt-unit"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
                >
                  Unit / Instalasi
                </label>
                <ModernSelect
                  id="nt-unit"
                  size="md"
                  value={unit}
                  onChange={setUnit}
                  placeholder="Pilih unit / instalasi..."
                  options={[
                    { value: "", label: "— Kosong (Default: DTO) —" },
                    ...unitOptions.map((u) => ({ value: u, label: u })),
                  ]}
                />
              </div>
              <div>
                <label
                  htmlFor="nt-requester-wa"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
                >
                  No. WA / Ext yang Bisa Dihubungi
                </label>
                <input
                  id="nt-requester-wa"
                  value={requesterWa}
                  onChange={(e) => setRequesterWa(e.target.value)}
                  placeholder="081234567890"
                  className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)]"
                />
              </div>
            </div>
          </fieldset>

          {/* 2. Kebutuhan Umum */}
          <fieldset className="space-y-4">
            <legend className="text-sm font-bold text-[var(--text-main)] border-b border-[var(--border-subtle)] pb-2 w-full">
              2. Kebutuhan Umum
            </legend>
            <div>
              <label
                htmlFor="nt-title"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
              >
                Judul Permintaan
              </label>
              <input
                id="nt-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Dashboard Monitoring E-Klaim Rawat Inap"
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)]"
              />
            </div>
            <div>
              <label
                htmlFor="nt-goal"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
              >
                Tujuan / Keputusan Apa yang Akan Diambil dari Hasil Ini?
              </label>
              <textarea
                id="nt-goal"
                rows={3}
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="Jelaskan tujuan utama dan keputusan yang ingin didukung..."
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)]"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="nt-priority"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
                >
                  Prioritas
                </label>
                <ModernSelect
                  id="nt-priority"
                  size="md"
                  value={priority}
                  onChange={(val) => {
                    setPriority(val);
                    if (val) setNeededDate(getDefaultNeededDate(val));
                    if (val !== "Tinggi") setPriorityReason("");
                  }}
                  placeholder="Pilih prioritas..."
                  options={[
                    { value: "", label: "— Kosong —" },
                    ...fieldOptions.priority.map((p) => {
                      const hint = getPriorityHint(p);
                      return { value: p, label: `${p}${hint ? ` — ${hint}` : ""}` };
                    }),
                  ]}
                />
              </div>
              <div>
                <label
                  htmlFor="nt-needed-date"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
                >
                  Tanggal Dibutuhkan
                </label>
                <input
                  id="nt-needed-date"
                  type="date"
                  value={neededDate}
                  onChange={(e) => setNeededDate(e.target.value)}
                  className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)]"
                />
              </div>
            </div>
            {priority === "Tinggi" && (
              <div>
                <label
                  htmlFor="nt-priority-reason"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
                >
                  Alasan butuh hari ini <span className="font-normal">(opsional)</span>
                </label>
                <input
                  id="nt-priority-reason"
                  type="text"
                  value={priorityReason}
                  onChange={(e) => setPriorityReason(e.target.value)}
                  placeholder="Mis. dibutuhkan untuk rapat direksi / audit akreditasi..."
                  className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)]"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                Lampiran Contoh (foto, Excel, format lama)
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <label className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-2)] text-xs font-semibold text-[var(--text-main)] cursor-pointer hover:border-[var(--accent)] shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingFile
                    ? uploadStatusText || "Mengunggah..."
                    : attachments.length > 0
                    ? "Tambah File"
                    : "Upload File"}
                  <input
                    type="file"
                    multiple
                    accept={UPLOAD_ACCEPT_ATTR}
                    className="hidden"
                    onChange={handleFileUpload}
                    disabled={uploadingFile}
                  />
                </label>
                <input
                  type="text"
                  value={manualAttachmentUrl}
                  onChange={(e) => setManualAttachmentUrl(e.target.value)}
                  placeholder="Atau tempel link Google Drive / dokumen contoh..."
                  className="flex-1 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2 text-xs text-[var(--text-main)]"
                />
              </div>
              {attachments.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {attachments.map((att, idx) => (
                    <span
                      key={`${att.url}-${idx}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-xs text-[var(--text-success)]"
                    >
                      <Paperclip className="w-3 h-3 shrink-0" />
                      <a
                        href={att.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:underline max-w-[220px] truncate"
                      >
                        {att.name}
                      </a>
                      <button
                        type="button"
                        aria-label={`Hapus lampiran ${att.name}`}
                        onClick={() =>
                          setAttachments((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-[var(--text-muted)] hover:text-[var(--text-danger)]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </fieldset>

          {/* 3. Rincian Dinamis Sesuai Jenis Permintaan */}
          <fieldset className="space-y-4">
            <legend className="text-sm font-bold text-[var(--text-main)] border-b border-[var(--border-subtle)] pb-2 w-full">
              3. Rincian {formType}
            </legend>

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
                          value={row.scope}
                          onChange={(e) => {
                            const next = [...dashboardRows];
                            next[idx] = { ...next[idx], scope: e.target.value };
                            setDashboardRows(next);
                          }}
                          placeholder="Cakupan / ruang lingkup data"
                          className="w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                        />
                      </div>
                      <div className="sm:col-span-6">
                        <input
                          value={row.insight}
                          onChange={(e) => {
                            const next = [...dashboardRows];
                            next[idx] = { ...next[idx], insight: e.target.value };
                            setDashboardRows(next);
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
                </div>

                <div>
                  <label
                    htmlFor="nt-dashboard-period"
                    className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
                  >
                    Periode Data
                  </label>
                  <input
                    id="nt-dashboard-period"
                    type="text"
                    value={dashboardPeriod}
                    onChange={(e) => setDashboardPeriod(e.target.value)}
                    placeholder="Contoh: Berjalan harian, Jan–Des 2026, 3 bulan terakhir..."
                    className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2 text-sm text-[var(--text-main)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="nt-dashboard-access"
                    className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
                  >
                    Siapa Saja yang Boleh Mengakses Dashboard?
                  </label>
                  <textarea
                    id="nt-dashboard-access"
                    rows={2}
                    value={dashboardAccess}
                    onChange={(e) => setDashboardAccess(e.target.value)}
                    placeholder="Sebutkan unit / jabatan yang berhak mengakses..."
                    className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2 text-sm text-[var(--text-main)]"
                  />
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
                          value={field.name}
                          onChange={(e) => {
                            const next = [...formFields];
                            next[idx] = { ...next[idx], name: e.target.value };
                            setFormFields(next);
                          }}
                          placeholder="Nama field"
                          className="sm:col-span-4 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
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
                </div>

                <div>
                  <label
                    htmlFor="nt-approval-flow"
                    className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
                  >
                    Perlu Alur Persetujuan? Jelaskan
                  </label>
                  <textarea
                    id="nt-approval-flow"
                    rows={2}
                    value={approvalFlow}
                    onChange={(e) => setApprovalFlow(e.target.value)}
                    placeholder="Mis. setelah diisi staff, perlu disetujui kepala unit..."
                    className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2 text-sm text-[var(--text-main)]"
                  />
                </div>

                <div>
                  <p className="text-xs font-medium text-[var(--text-muted)] mb-2">
                    Output yang Diinginkan
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {fieldOptions.form_outputs.map((opt) => (
                      <label
                        key={opt}
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-xs text-[var(--text-main)] cursor-pointer"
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
                </div>
              </div>
            )}

            {formType === "Permintaan Data" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="nt-data-purpose"
                      className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
                    >
                      Keperluan Data
                    </label>
                    <select
                      id="nt-data-purpose"
                      value={dataPurpose}
                      onChange={(e) => setDataPurpose(e.target.value)}
                      className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                    >
                      <option value="">— Kosong —</option>
                      {fieldOptions.data_purpose.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="nt-data-format"
                      className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
                    >
                      Format Output
                    </label>
                    <select
                      id="nt-data-format"
                      value={dataFormat}
                      onChange={(e) => setDataFormat(e.target.value)}
                      className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                    >
                      <option value="">— Kosong —</option>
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
                    <label
                      htmlFor="nt-data-start"
                      className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
                    >
                      Periode Data — Dari
                    </label>
                    <input
                      id="nt-data-start"
                      type="date"
                      value={dataDateStart}
                      onChange={(e) => setDataDateStart(e.target.value)}
                      className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="nt-data-end"
                      className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
                    >
                      Periode Data — Sampai
                    </label>
                    <input
                      id="nt-data-end"
                      type="date"
                      value={dataDateEnd}
                      onChange={(e) => setDataDateEnd(e.target.value)}
                      className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                    />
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
                        value={col.name}
                        onChange={(e) => {
                          const next = [...dataColumns];
                          next[idx] = { ...next[idx], name: e.target.value };
                          setDataColumns(next);
                        }}
                        placeholder="Nama kolom (mis. No. RM, Tanggal Masuk)"
                        className="sm:col-span-5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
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
                </div>

                <div>
                  <label
                    htmlFor="nt-data-filter"
                    className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
                  >
                    Kriteria Filter Data
                  </label>
                  <textarea
                    id="nt-data-filter"
                    rows={2}
                    value={dataFilterCriteria}
                    onChange={(e) => setDataFilterCriteria(e.target.value)}
                    placeholder="Mis. hanya pasien BPJS, rawat inap, diagnosis tertentu..."
                    className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2 text-sm text-[var(--text-main)]"
                  />
                </div>
              </div>
            )}

            {formType !== "Permintaan Dashboard" &&
              formType !== "Permintaan Form" &&
              formType !== "Permintaan Data" && (
                <div>
                  <label
                    htmlFor="nt-detail-notes"
                    className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
                  >
                    Rincian Kebutuhan {formType}
                  </label>
                  <textarea
                    id="nt-detail-notes"
                    rows={4}
                    value={detailNotes}
                    onChange={(e) => setDetailNotes(e.target.value)}
                    placeholder="Jelaskan langkah alur kerja / persetujuan antar unit yang dibutuhkan..."
                    className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-main)]"
                  />
                </div>
              )}
          </fieldset>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving || uploadingFile}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-semibold hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              <Send className="w-4 h-4" />
              {uploadingFile
                ? uploadStatusText || "Menunggu unggahan..."
                : saving
                ? "Menyimpan..."
                : "Simpan Tugas"}
            </button>
          </div>
        </form>
      </div>
    </DtoShell>
  );
}
