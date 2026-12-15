"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Paperclip, Plus, Save, Trash2, Upload, X } from "lucide-react";
import { ModernSelect } from "@/components/ModernSelect";
import { useDialogA11y } from "@/lib/use-dialog-a11y";
import {
  MAX_ATTACHMENTS_PER_TICKET,
  UPLOAD_ACCEPT_ATTR,
  parseAttachments,
  serializeAttachments,
  validateUploadMeta,
  type AttachmentItem,
} from "@/lib/upload-validation";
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
import type { Ticket } from "@/types/domain";

interface EditRequestModalProps {
  open: boolean;
  ticket: Ticket;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

export function EditRequestModal({ open, ticket, onClose, onSaved }: EditRequestModalProps) {
  const dialogRef = useDialogA11y(open, onClose);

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

  const [formType, setFormType] = useState<RequestFormType>("Permintaan Dashboard");
  const [requesterName, setRequesterName] = useState("");
  const [requesterRole, setRequesterRole] = useState("");
  const [unit, setUnit] = useState("");
  const [requesterWa, setRequesterWa] = useState("");

  const [title, setTitle] = useState("");
  const [goal, setGoal] = useState("");
  const [priority, setPriority] = useState("");
  const [priorityReason, setPriorityReason] = useState("");
  const [neededDate, setNeededDate] = useState("");
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [manualAttachmentUrl, setManualAttachmentUrl] = useState("");
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState("");

  const [dashboardRows, setDashboardRows] = useState<DashboardScopeRow[]>([
    { scope: "", insight: "" },
  ]);
  const [dashboardPeriod, setDashboardPeriod] = useState("");
  const [dashboardAccess, setDashboardAccess] = useState("");

  const [formFields, setFormFields] = useState<FormFieldRow[]>([
    { name: "", type: "Teks", options: "", required: "Ya", validation: "" },
  ]);
  const [approvalFlow, setApprovalFlow] = useState("");
  const [formOutputs, setFormOutputs] = useState<string[]>([]);

  const [dataPurpose, setDataPurpose] = useState("");
  const [dataPurposeOther, setDataPurposeOther] = useState("");
  const [dataDateStart, setDataDateStart] = useState("");
  const [dataDateEnd, setDataDateEnd] = useState("");
  const [dataColumns, setDataColumns] = useState<DataColumnRow[]>([{ name: "", note: "" }]);
  const [dataFilterCriteria, setDataFilterCriteria] = useState("");
  const [dataFormat, setDataFormat] = useState("");

  const [detailNotes, setDetailNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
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
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const p = (ticket.form_payload ?? {}) as Record<string, unknown>;
    const resolvedType = (ticket.form_type as RequestFormType) || "Permintaan Dashboard";

    setFormType(resolvedType);
    setRequesterName(ticket.requester_name || "");
    setRequesterRole(typeof p.requester_role === "string" ? p.requester_role : "");
    setUnit(ticket.unit || "");
    setRequesterWa(ticket.requester_wa || "");

    setTitle(ticket.title || "");
    setGoal(typeof p.goal === "string" ? p.goal : "");
    setPriority(typeof p.priority === "string" ? p.priority : "");
    setPriorityReason(typeof p.priority_reason === "string" ? p.priority_reason : "");
    setNeededDate(typeof p.needed_date === "string" ? p.needed_date : "");
    const rawUrl = ticket.attachment_url || (typeof p.attachment_url === "string" ? p.attachment_url : "");
    const rawName = ticket.attachment_name || (typeof p.attachment_name === "string" ? p.attachment_name : "");
    setAttachments(parseAttachments(rawUrl, rawName));
    setManualAttachmentUrl("");

    const rawDashRows = Array.isArray(p.dashboard_rows) ? (p.dashboard_rows as DashboardScopeRow[]) : [];
    setDashboardRows(rawDashRows.length > 0 ? rawDashRows : [{ scope: "", insight: "" }]);
    setDashboardPeriod(typeof p.period_mode === "string" ? p.period_mode : "");
    setDashboardAccess(typeof p.access_scope === "string" ? p.access_scope : "");

    const rawFormFields = Array.isArray(p.form_fields) ? (p.form_fields as FormFieldRow[]) : [];
    setFormFields(
      rawFormFields.length > 0
        ? rawFormFields
        : [{ name: "", type: "Teks", options: "", required: "Ya", validation: "" }]
    );
    setApprovalFlow(typeof p.approval_flow === "string" ? p.approval_flow : "");
    setFormOutputs(Array.isArray(p.form_outputs) ? (p.form_outputs as string[]) : []);

    const rawPurpose = typeof p.data_purpose === "string" ? p.data_purpose : "";
    if (rawPurpose.startsWith("Lainnya: ")) {
      setDataPurpose("Lainnya");
      setDataPurposeOther(rawPurpose.slice("Lainnya: ".length));
    } else {
      setDataPurpose(rawPurpose);
      setDataPurposeOther("");
    }
    setDataDateStart(typeof p.period_start === "string" ? p.period_start : "");
    setDataDateEnd(typeof p.period_end === "string" ? p.period_end : "");
    const rawCols = Array.isArray(p.data_columns) ? (p.data_columns as DataColumnRow[]) : [];
    setDataColumns(rawCols.length > 0 ? rawCols : [{ name: "", note: "" }]);
    setDataFilterCriteria(typeof p.filter_criteria === "string" ? p.filter_criteria : "");
    setDataFormat(typeof p.output_format === "string" ? p.output_format : "");

    setDetailNotes(typeof p.detail_notes === "string" ? p.detail_notes : "");
    setError("");
  }, [open, ticket]);

  if (!open) return null;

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
        fd.append("ticket_id", ticket.ticket_id);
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
    if (ticket.form_payload?.task_category) {
      payload.task_category = ticket.form_payload.task_category;
    }
    if (requesterRole.trim()) payload.requester_role = requesterRole.trim();
    if (goal.trim()) payload.goal = goal.trim();
    if (priority.trim()) payload.priority = priority.trim();
    if (priorityReason.trim()) payload.priority_reason = priorityReason.trim();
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
      const res = await fetch(`/api/dto/tickets/${ticket.ticket_id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          version: ticket.version,
          form_type: formType,
          requester_name: requesterName.trim(),
          requester_wa: requesterWa.trim(),
          unit: unit.trim(),
          title: title.trim() || ticket.title,
          form_payload: payload,
          attachment_url: serializedAttachments.attachment_url,
          attachment_name: serializedAttachments.attachment_name,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal memperbarui isi request.");
        return;
      }
      await onSaved();
      onClose();
    } catch {
      setError("Koneksi bermasalah saat menyimpan perubahan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-edit-request-title"
        className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-2xl max-w-3xl w-full p-5 sm:p-6 space-y-5 max-h-[90vh] overflow-y-auto focus:outline-none shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 id="modal-edit-request-title" className="text-base font-bold text-[var(--text-main)]">
              Edit Isi Request — {ticket.ticket_id}
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Perbarui identitas pemohon, kebutuhan umum, atau rincian permintaan.
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup popup edit request"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] p-3 text-xs text-[var(--st-rev-text)]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {/* Jenis Permintaan */}
          <div className="rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] p-4 space-y-1.5">
            <label
              htmlFor="er-form-type"
              className="block text-xs font-semibold uppercase tracking-wider text-[var(--accent-bright)]"
            >
              Jenis Permintaan
            </label>
            <ModernSelect
              id="er-form-type"
              size="md"
              value={formType}
              onChange={(val) => setFormType(val as RequestFormType)}
              options={formTypes.map((ft) => ({ value: ft.value, label: ft.label }))}
            />
          </div>

          {/* 1. Identitas Pemohon */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-bold text-[var(--text-main)] border-b border-[var(--border-subtle)] pb-1.5 w-full">
              1. Identitas Pemohon
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="er-req-name" className="block text-xs text-[var(--text-muted)] mb-1">
                  Nama Pemohon
                </label>
                <input
                  id="er-req-name"
                  value={requesterName}
                  onChange={(e) => setRequesterName(e.target.value)}
                  className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                />
              </div>
              <div>
                <label htmlFor="er-req-role" className="block text-xs text-[var(--text-muted)] mb-1">
                  Jabatan Pemohon
                </label>
                <ModernSelect
                  id="er-req-role"
                  value={requesterRole}
                  onChange={setRequesterRole}
                  placeholder="Pilih jabatan..."
                  options={[
                    { value: "", label: "— Kosong —" },
                    ...fieldOptions.requester_role.map((r) => ({ value: r, label: r })),
                  ]}
                />
              </div>
              <div>
                <label htmlFor="er-unit" className="block text-xs text-[var(--text-muted)] mb-1">
                  Unit / Instalasi
                </label>
                <ModernSelect
                  id="er-unit"
                  value={unit}
                  onChange={setUnit}
                  placeholder="Pilih unit..."
                  options={[
                    { value: "", label: "— Kosong —" },
                    ...unitOptions.map((u) => ({ value: u, label: u })),
                  ]}
                />
              </div>
              <div>
                <label htmlFor="er-req-wa" className="block text-xs text-[var(--text-muted)] mb-1">
                  No. WA / Ext
                </label>
                <input
                  id="er-req-wa"
                  value={requesterWa}
                  onChange={(e) => setRequesterWa(e.target.value)}
                  className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                />
              </div>
            </div>
          </fieldset>

          {/* 2. Kebutuhan Umum */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-bold text-[var(--text-main)] border-b border-[var(--border-subtle)] pb-1.5 w-full">
              2. Kebutuhan Umum
            </legend>
            <div>
              <label htmlFor="er-title" className="block text-xs text-[var(--text-muted)] mb-1">
                Judul Permintaan
              </label>
              <input
                id="er-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
              />
            </div>
            <div>
              <label htmlFor="er-goal" className="block text-xs text-[var(--text-muted)] mb-1">
                Tujuan / Keputusan
              </label>
              <textarea
                id="er-goal"
                rows={2}
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="er-priority" className="block text-xs text-[var(--text-muted)] mb-1">
                  Prioritas
                </label>
                <ModernSelect
                  id="er-priority"
                  value={priority}
                  onChange={(val) => {
                    setPriority(val);
                    if (val) setNeededDate(getDefaultNeededDate(val));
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
                <label htmlFor="er-needed-date" className="block text-xs text-[var(--text-muted)] mb-1">
                  Tanggal Dibutuhkan
                </label>
                <input
                  id="er-needed-date"
                  type="date"
                  value={neededDate}
                  onChange={(e) => setNeededDate(e.target.value)}
                  className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                />
              </div>
            </div>
            {(priority === "Tinggi" || priorityReason.trim().length > 0) && (
              <div>
                <label htmlFor="er-priority-reason" className="block text-xs text-[var(--text-muted)] mb-1">
                  Alasan butuh hari ini <span className="font-normal">(opsional)</span>
                </label>
                <input
                  id="er-priority-reason"
                  type="text"
                  value={priorityReason}
                  onChange={(e) => setPriorityReason(e.target.value)}
                  placeholder="Mis. dibutuhkan untuk rapat direksi / audit akreditasi..."
                  className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                />
              </div>
            )}
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">
                Lampiran Contoh
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-2)] text-xs font-semibold text-[var(--text-main)] cursor-pointer hover:border-[var(--accent)] shrink-0">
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
                  placeholder="Tambah link dokumen contoh..."
                  className="flex-1 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                />
              </div>
              {attachments.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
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
                        className="hover:underline max-w-[200px] truncate"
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

          {/* 3. Rincian Dinamis */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-bold text-[var(--text-main)] border-b border-[var(--border-subtle)] pb-1.5 w-full">
              3. Rincian {formType}
            </legend>

            {formType === "Permintaan Dashboard" && (
              <div className="space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-[var(--text-muted)]">Cakupan Data &amp; Insight</p>
                    <button
                      type="button"
                      onClick={() =>
                        setDashboardRows((prev) => [...prev, { scope: "", insight: "" }])
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-[11px] font-semibold text-[var(--text-main)]"
                    >
                      <Plus className="w-3 h-3" /> Tambah Baris
                    </button>
                  </div>
                  {dashboardRows.map((row, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] rounded-xl p-2.5"
                    >
                      <input
                        value={row.scope}
                        onChange={(e) => {
                          const next = [...dashboardRows];
                          next[idx] = { ...next[idx], scope: e.target.value };
                          setDashboardRows(next);
                        }}
                        placeholder="Cakupan / ruang lingkup"
                        className="sm:col-span-5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-main)]"
                      />
                      <input
                        value={row.insight}
                        onChange={(e) => {
                          const next = [...dashboardRows];
                          next[idx] = { ...next[idx], insight: e.target.value };
                          setDashboardRows(next);
                        }}
                        placeholder="Insight"
                        className="sm:col-span-6 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-main)]"
                      />
                      <div className="sm:col-span-1 flex justify-end">
                        {dashboardRows.length > 1 && (
                          <button
                            type="button"
                            aria-label="Hapus baris"
                            onClick={() =>
                              setDashboardRows((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-1 text-[var(--text-subtle)] hover:text-[var(--st-rev-text)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <div>
                  <label htmlFor="er-dash-period" className="block text-xs text-[var(--text-muted)] mb-1">
                    Periode Data
                  </label>
                  <input
                    id="er-dash-period"
                    value={dashboardPeriod}
                    onChange={(e) => setDashboardPeriod(e.target.value)}
                    className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                  />
                </div>
                <div>
                  <label htmlFor="er-dash-access" className="block text-xs text-[var(--text-muted)] mb-1">
                    Hak Akses Dashboard
                  </label>
                  <textarea
                    id="er-dash-access"
                    rows={2}
                    value={dashboardAccess}
                    onChange={(e) => setDashboardAccess(e.target.value)}
                    className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                  />
                </div>
              </div>
            )}

            {formType === "Permintaan Form" && (
              <div className="space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-[var(--text-muted)]">Daftar Field Form</p>
                    <button
                      type="button"
                      onClick={() =>
                        setFormFields((prev) => [
                          ...prev,
                          { name: "", type: "Teks", options: "", required: "Ya", validation: "" },
                        ])
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-[11px] font-semibold text-[var(--text-main)]"
                    >
                      <Plus className="w-3 h-3" /> Tambah Field
                    </button>
                  </div>
                  {formFields.map((field, idx) => (
                    <div
                      key={idx}
                      className="bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] rounded-xl p-2.5 space-y-2"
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
                          className="sm:col-span-4 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-main)]"
                        />
                        <select
                          value={field.type}
                          onChange={(e) => {
                            const next = [...formFields];
                            next[idx] = { ...next[idx], type: e.target.value };
                            setFormFields(next);
                          }}
                          className="sm:col-span-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-main)]"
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
                          className="sm:col-span-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-main)]"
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
                          placeholder="Validasi"
                          className="sm:col-span-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-main)]"
                        />
                        <div className="sm:col-span-1 flex justify-end">
                          {formFields.length > 1 && (
                            <button
                              type="button"
                              aria-label="Hapus field"
                              onClick={() =>
                                setFormFields((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="p-1 text-[var(--text-subtle)] hover:text-[var(--st-rev-text)]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
                          placeholder="Pilihan nilai (pisahkan dengan koma)"
                          className="w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-main)]"
                        />
                      )}
                    </div>
                  ))}
                </div>
                <div>
                  <label htmlFor="er-approval-flow" className="block text-xs text-[var(--text-muted)] mb-1">
                    Alur Persetujuan
                  </label>
                  <textarea
                    id="er-approval-flow"
                    rows={2}
                    value={approvalFlow}
                    onChange={(e) => setApprovalFlow(e.target.value)}
                    className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                  />
                </div>
                <div>
                  <p className="text-xs text-[var(--text-muted)] mb-1.5">Output yang Diinginkan</p>
                  <div className="flex flex-wrap gap-2">
                    {fieldOptions.form_outputs.map((opt) => (
                      <label
                        key={opt}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-xs text-[var(--text-main)] cursor-pointer"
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
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="er-data-purpose" className="block text-xs text-[var(--text-muted)] mb-1">
                      Keperluan Data
                    </label>
                    <select
                      id="er-data-purpose"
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
                    <label htmlFor="er-data-format" className="block text-xs text-[var(--text-muted)] mb-1">
                      Format Output
                    </label>
                    <select
                      id="er-data-format"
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
                    value={dataPurposeOther}
                    onChange={(e) => setDataPurposeOther(e.target.value)}
                    placeholder="Sebutkan keperluan data lainnya..."
                    className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                  />
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="er-data-start" className="block text-xs text-[var(--text-muted)] mb-1">
                      Periode Data — Dari
                    </label>
                    <input
                      id="er-data-start"
                      type="date"
                      value={dataDateStart}
                      onChange={(e) => setDataDateStart(e.target.value)}
                      className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="er-data-end" className="block text-xs text-[var(--text-muted)] mb-1">
                      Periode Data — Sampai
                    </label>
                    <input
                      id="er-data-end"
                      type="date"
                      value={dataDateEnd}
                      onChange={(e) => setDataDateEnd(e.target.value)}
                      className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-[var(--text-muted)]">Daftar Kolom Data</p>
                    <button
                      type="button"
                      onClick={() =>
                        setDataColumns((prev) => [...prev, { name: "", note: "" }])
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-[11px] font-semibold text-[var(--text-main)]"
                    >
                      <Plus className="w-3 h-3" /> Tambah Kolom
                    </button>
                  </div>
                  {dataColumns.map((col, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] rounded-xl p-2.5"
                    >
                      <input
                        value={col.name}
                        onChange={(e) => {
                          const next = [...dataColumns];
                          next[idx] = { ...next[idx], name: e.target.value };
                          setDataColumns(next);
                        }}
                        placeholder="Nama kolom"
                        className="sm:col-span-5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-main)]"
                      />
                      <input
                        value={col.note}
                        onChange={(e) => {
                          const next = [...dataColumns];
                          next[idx] = { ...next[idx], note: e.target.value };
                          setDataColumns(next);
                        }}
                        placeholder="Keterangan"
                        className="sm:col-span-6 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-main)]"
                      />
                      <div className="sm:col-span-1 flex justify-end">
                        {dataColumns.length > 1 && (
                          <button
                            type="button"
                            aria-label="Hapus kolom"
                            onClick={() =>
                              setDataColumns((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-1 text-[var(--text-subtle)] hover:text-[var(--st-rev-text)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <div>
                  <label htmlFor="er-data-filter" className="block text-xs text-[var(--text-muted)] mb-1">
                    Kriteria Filter Data
                  </label>
                  <textarea
                    id="er-data-filter"
                    rows={2}
                    value={dataFilterCriteria}
                    onChange={(e) => setDataFilterCriteria(e.target.value)}
                    className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                  />
                </div>
              </div>
            )}

            {formType !== "Permintaan Dashboard" &&
              formType !== "Permintaan Form" &&
              formType !== "Permintaan Data" && (
                <div>
                  <label htmlFor="er-detail-notes" className="block text-xs text-[var(--text-muted)] mb-1">
                    Rincian Kebutuhan {formType}
                  </label>
                  <textarea
                    id="er-detail-notes"
                    rows={3}
                    value={detailNotes}
                    onChange={(e) => setDetailNotes(e.target.value)}
                    className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                  />
                </div>
              )}
          </fieldset>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || uploadingFile}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-3.5 h-3.5" />
              {uploadingFile
                ? uploadStatusText || "Menunggu unggahan..."
                : saving
                ? "Menyimpan..."
                : "Simpan Perubahan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
