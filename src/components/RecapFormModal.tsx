"use client";

import { type FormEvent } from "react";
import { X } from "lucide-react";
import { ModernSelect } from "@/components/ModernSelect";
import { MultiLinkInput } from "@/components/MultiLinkInput";
import { useDialogA11y } from "@/lib/use-dialog-a11y";
import type { MasterRecapOptions } from "@/lib/master-data";
import type { PublicDtoUser } from "@/types/domain";

export function getDefaultMonthLabel(): string {
  return new Date().toLocaleDateString("id-ID", { month: "long", year: "numeric" });
}

export function getTodayDateStr(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getFullYear()}`;
}

export interface RecapFormState {
  recap_id?: string;
  source_ticket_id?: string;
  period_month: string;
  work_scope: string;
  unit: string;
  work_type: string;
  title: string;
  description: string;
  pillar: string;
  platform: string;
  analytics_type: string;
  query_doc_url: string;
  deliverable_url: string;
  executor_nik: string;
  date_str: string;
}

function withCurrentOption(list: string[], current: string): string[] {
  const clean = current.trim();
  if (!clean || list.includes(clean)) return list;
  return [clean, ...list];
}

interface RecapFormModalProps {
  open: boolean;
  onClose: () => void;
  formState: RecapFormState;
  setFormState: (next: RecapFormState) => void;
  onSubmit: (e: FormEvent) => void;
  saving: boolean;
  formError: string;
  masterOptions: MasterRecapOptions;
  users: PublicDtoUser[];
}

export function RecapFormModal({
  open,
  onClose,
  formState,
  setFormState,
  onSubmit,
  saving,
  formError,
  masterOptions,
  users,
}: RecapFormModalProps) {
  const formDialogRef = useDialogA11y(open, onClose);

  if (!open) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        ref={formDialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="recap-modal-title"
        className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-2xl max-w-4xl w-full p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto focus:outline-none shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 id="recap-modal-title" className="text-base font-bold text-[var(--text-main)]">
            {formState.recap_id ? "Edit Rekapan DTO" : "Tambah Rekapan DTO"}
            {formState.source_ticket_id ? ` (${formState.source_ticket_id})` : ""}
          </h2>
          <button
            type="button"
            aria-label="Tutup form rekapan"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {formError && (
          <div className="rounded-xl bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] p-3 text-xs text-[var(--st-rev-text)]">
            {formError}
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-3 pb-12">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="recap-period" className="block text-xs text-[var(--text-muted)] mb-1">
                Bulan
              </label>
              <input
                id="recap-period"
                value={formState.period_month}
                onChange={(e) => setFormState({ ...formState, period_month: e.target.value })}
                placeholder="Desember 2026"
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
              />
            </div>
            <div>
              <label htmlFor="recap-scope" className="block text-xs text-[var(--text-muted)] mb-1">
                Ruang Lingkup
              </label>
              <ModernSelect
                id="recap-scope"
                value={formState.work_scope}
                onChange={(val) => setFormState({ ...formState, work_scope: val })}
                placeholder="Pilih ruang lingkup..."
                allowCustom
                clearable
                options={withCurrentOption(
                  masterOptions.ruang_lingkup,
                  formState.work_scope
                ).map((s) => ({ value: s, label: s }))}
              />
            </div>
            <div>
              <label htmlFor="recap-date" className="block text-xs text-[var(--text-muted)] mb-1">
                Tanggal
              </label>
              <input
                id="recap-date"
                value={formState.date_str}
                onChange={(e) => setFormState({ ...formState, date_str: e.target.value })}
                placeholder="09/12/2026"
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6">
              <label htmlFor="recap-unit" className="block text-xs text-[var(--text-muted)] mb-1">
                Unit
              </label>
              <ModernSelect
                id="recap-unit"
                value={formState.unit}
                onChange={(val) => setFormState({ ...formState, unit: val })}
                placeholder="Pilih unit..."
                allowCustom
                clearable
                options={withCurrentOption(masterOptions.units, formState.unit).map((u) => ({
                  value: u,
                  label: u,
                }))}
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="recap-type" className="block text-xs text-[var(--text-muted)] mb-1">
                Jenis Kegiatan
              </label>
              <ModernSelect
                id="recap-type"
                value={formState.work_type}
                onChange={(val) => setFormState({ ...formState, work_type: val })}
                placeholder="Pilih jenis kegiatan..."
                allowCustom
                clearable
                options={withCurrentOption(
                  masterOptions.jenis_kegiatan,
                  formState.work_type
                ).map((j) => ({ value: j, label: j }))}
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="recap-pic" className="block text-xs text-[var(--text-muted)] mb-1">
                PIC
              </label>
              <ModernSelect
                id="recap-pic"
                value={formState.executor_nik}
                onChange={(val) => setFormState({ ...formState, executor_nik: val })}
                options={[
                  { value: "", label: "-- Pilih PIC --" },
                  ...users.map((u) => ({ value: u.nik, label: u.name })),
                ]}
              />
            </div>
          </div>

          <div>
            <label htmlFor="recap-title" className="block text-xs text-[var(--text-muted)] mb-1">
              Judul
            </label>
            <input
              id="recap-title"
              value={formState.title}
              onChange={(e) => setFormState({ ...formState, title: e.target.value })}
              className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
            />
          </div>

          <div>
            <label htmlFor="recap-desc" className="block text-xs text-[var(--text-muted)] mb-1">
              Deskripsi
            </label>
            <textarea
              id="recap-desc"
              rows={2}
              value={formState.description}
              onChange={(e) => setFormState({ ...formState, description: e.target.value })}
              className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="recap-pillar" className="block text-xs text-[var(--text-muted)] mb-1">
                Digitalisasi / Pilar
              </label>
              <ModernSelect
                id="recap-pillar"
                value={formState.pillar}
                onChange={(val) => setFormState({ ...formState, pillar: val })}
                placeholder="Pilih digitalisasi..."
                allowCustom
                clearable
                options={withCurrentOption(masterOptions.digitalisasi, formState.pillar).map(
                  (d) => ({ value: d, label: d })
                )}
              />
            </div>
            <div>
              <label
                htmlFor="recap-platform"
                className="block text-xs text-[var(--text-muted)] mb-1"
              >
                Platform / Jenis Digital
              </label>
              <ModernSelect
                id="recap-platform"
                value={formState.platform}
                onChange={(val) => setFormState({ ...formState, platform: val })}
                placeholder="Pilih platform..."
                allowCustom
                clearable
                options={withCurrentOption(masterOptions.jenis_digital, formState.platform).map(
                  (p) => ({ value: p, label: p })
                )}
              />
            </div>
            <div>
              <label
                htmlFor="recap-analytics"
                className="block text-xs text-[var(--text-muted)] mb-1"
              >
                Analitik
              </label>
              <ModernSelect
                id="recap-analytics"
                value={formState.analytics_type}
                onChange={(val) => setFormState({ ...formState, analytics_type: val })}
                placeholder="Pilih analitik..."
                allowCustom
                clearable
                options={withCurrentOption(masterOptions.analisis, formState.analytics_type).map(
                  (a) => ({ value: a, label: a })
                )}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="recap-qurl" className="block text-xs text-[var(--text-muted)] mb-1">
                Link Query / Dataset
              </label>
              <MultiLinkInput
                id="recap-qurl"
                value={formState.query_doc_url}
                onChange={(val) => setFormState({ ...formState, query_doc_url: val })}
                placeholder="Masukkan link query / dataset..."
              />
            </div>
            <div>
              <label htmlFor="recap-durl" className="block text-xs text-[var(--text-muted)] mb-1">
                Link Output
              </label>
              <MultiLinkInput
                id="recap-durl"
                value={formState.deliverable_url}
                onChange={(val) => setFormState({ ...formState, deliverable_url: val })}
                placeholder="Masukkan link hasil / output..."
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-muted)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110 disabled:opacity-50"
            >
              {saving ? "Menyimpan..." : "Simpan Rekapan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
