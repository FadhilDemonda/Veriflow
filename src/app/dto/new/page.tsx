"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus } from "lucide-react";
import { DtoShell } from "@/components/DtoShell";
import { ModernSelect } from "@/components/ModernSelect";
import { DEFAULT_RECAP_MASTER, DEFAULT_UNIT_OPTIONS } from "@/lib/form-templates";
import type { MasterRecapOptions } from "@/lib/master-data";
import { useDtoWorkspace } from "@/lib/use-dto-workspace";

const DEFAULT_MASTER_OPTIONS: MasterRecapOptions = {
  units: [...DEFAULT_UNIT_OPTIONS],
  ruang_lingkup: [...DEFAULT_RECAP_MASTER.ruang_lingkup],
  jenis_kegiatan: [...DEFAULT_RECAP_MASTER.jenis_kegiatan],
  digitalisasi: [...DEFAULT_RECAP_MASTER.digitalisasi],
  jenis_digital: [...DEFAULT_RECAP_MASTER.jenis_digital],
  analisis: [...DEFAULT_RECAP_MASTER.analisis],
};

export default function DtoNewTaskPage() {
  const router = useRouter();
  const { loading, user, users, tickets } = useDtoWorkspace();
  const [masterOptions, setMasterOptions] = useState<MasterRecapOptions>(DEFAULT_MASTER_OPTIONS);

  const [title, setTitle] = useState("");
  const [unit, setUnit] = useState("");
  const [workType, setWorkType] = useState("");
  const [executorNik, setExecutorNik] = useState("");
  const [status, setStatus] = useState<"SUBMITTED" | "IN_PROGRESS" | "DONE">("IN_PROGRESS");
  const [description, setDescription] = useState("");
  const [periodMonth, setPeriodMonth] = useState("");
  const [workScope, setWorkScope] = useState("");
  const [dateStr, setDateStr] = useState("");
  const [pillar, setPillar] = useState("");
  const [platform, setPlatform] = useState("");
  const [analyticsType, setAnalyticsType] = useState("");
  const [queryDocUrl, setQueryDocUrl] = useState("");
  const [deliverableUrl, setDeliverableUrl] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/dto/master-recap", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.units?.length) {
          setMasterOptions(data);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (user?.nik && !executorNik) {
      setExecutorNik(user.nik);
    }
  }, [user, executorNik]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[var(--text-muted)]">
        Memuat form tugas...
      </div>
    );
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (!unit.trim()) {
      setError("Unit / Domain wajib dipilih.");
      return;
    }
    if (!workType.trim()) {
      setError("Jenis kegiatan wajib dipilih.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/dto/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          unit,
          work_type: workType,
          description,
          period_month: periodMonth,
          work_scope: workScope,
          pillar,
          platform,
          analytics_type: analyticsType,
          query_doc_url: queryDocUrl,
          deliverable_url: deliverableUrl,
          executor_nik: executorNik || user?.nik || "",
          date_str: dateStr,
          status,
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

  return (
    <DtoShell user={user} tickets={tickets} breadcrumb="Tambah Tugas DTO">
      <div className="max-w-3xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-main)]">Tambah Tugas Internal DTO</h1>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              Catat pekerjaan internal tim DTO agar langsung terlacak di Kanban &amp; Rekapan DTO.
            </p>
          </div>
          <Link
            href="/dto/requests"
            className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)]"
          >
            ← Kembali
          </Link>
        </div>

        {error ? (
          <div className="rounded-xl bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] p-4 text-sm text-[var(--st-rev-text)]">
            {error}
          </div>
        ) : null}

        <form
          onSubmit={handleSubmit}
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="nt-title" className="block text-xs font-medium text-[var(--text-main)] mb-1.5">
                Judul Tugas <span className="text-[var(--st-rev-text)]">*</span>
              </label>
              <input
                id="nt-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Masukkan judul tugas..."
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2 text-sm text-[var(--text-main)]"
              />
            </div>

            <div>
              <label htmlFor="nt-unit" className="block text-xs font-medium text-[var(--text-main)] mb-1.5">
                Unit / Domain <span className="text-[var(--st-rev-text)]">*</span>
              </label>
              <ModernSelect
                id="nt-unit"
                size="md"
                value={unit}
                onChange={setUnit}
                placeholder="Pilih unit / domain..."
                options={masterOptions.units.map((u) => ({ value: u, label: u }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="nt-type" className="block text-xs font-medium text-[var(--text-main)] mb-1.5">
                Jenis Kegiatan <span className="text-[var(--st-rev-text)]">*</span>
              </label>
              <ModernSelect
                id="nt-type"
                size="md"
                value={workType}
                onChange={setWorkType}
                placeholder="Pilih jenis kegiatan..."
                options={masterOptions.jenis_kegiatan.map((j) => ({ value: j, label: j }))}
              />
            </div>

            <div>
              <label htmlFor="nt-pic" className="block text-xs font-medium text-[var(--text-main)] mb-1.5">
                PIC
              </label>
              <ModernSelect
                id="nt-pic"
                size="md"
                value={executorNik}
                onChange={setExecutorNik}
                placeholder="Pilih PIC..."
                options={users.map((u) => ({
                  value: u.nik,
                  label: `${u.name} (${u.nik})`,
                }))}
              />
            </div>

            <div>
              <label htmlFor="nt-status" className="block text-xs font-medium text-[var(--text-main)] mb-1.5">
                Status Awal
              </label>
              <ModernSelect
                id="nt-status"
                size="md"
                value={status}
                onChange={(val) => setStatus(val as "SUBMITTED" | "IN_PROGRESS" | "DONE")}
                options={[
                  { value: "SUBMITTED", label: "Request" },
                  { value: "IN_PROGRESS", label: "Dikerjakan" },
                  { value: "DONE", label: "Selesai" },
                ]}
              />
            </div>
          </div>

          <div>
            <label htmlFor="nt-desc" className="block text-xs font-medium text-[var(--text-main)] mb-1.5">
              Deskripsi
            </label>
            <textarea
              id="nt-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detail pekerjaan internal..."
              className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2 text-sm text-[var(--text-main)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[var(--border-subtle)]">
            <div>
              <label htmlFor="nt-month" className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Bulan
              </label>
              <input
                id="nt-month"
                value={periodMonth}
                onChange={(e) => setPeriodMonth(e.target.value)}
                placeholder="Contoh: Desember 2026"
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
              />
            </div>
            <div>
              <label htmlFor="nt-scope" className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Ruang Lingkup
              </label>
              <ModernSelect
                id="nt-scope"
                value={workScope}
                onChange={setWorkScope}
                placeholder="Pilih ruang lingkup..."
                options={masterOptions.ruang_lingkup.map((s) => ({ value: s, label: s }))}
              />
            </div>
            <div>
              <label htmlFor="nt-date" className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Tanggal (DD/MM/YYYY)
              </label>
              <input
                id="nt-date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                placeholder="DD/MM/YYYY"
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
              />
            </div>
            <div>
              <label htmlFor="nt-pillar" className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Digitalisasi / Pilar
              </label>
              <ModernSelect
                id="nt-pillar"
                value={pillar}
                onChange={setPillar}
                placeholder="Pilih digitalisasi..."
                options={masterOptions.digitalisasi.map((d) => ({ value: d, label: d }))}
              />
            </div>
            <div>
              <label htmlFor="nt-platform" className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Platform / Jenis Digital
              </label>
              <ModernSelect
                id="nt-platform"
                value={platform}
                onChange={setPlatform}
                placeholder="Pilih platform..."
                options={masterOptions.jenis_digital.map((p) => ({ value: p, label: p }))}
              />
            </div>
            <div>
              <label htmlFor="nt-analitik" className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Analitik
              </label>
              <ModernSelect
                id="nt-analitik"
                value={analyticsType}
                onChange={setAnalyticsType}
                placeholder="Pilih analitik..."
                options={masterOptions.analisis.map((a) => ({ value: a, label: a }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="nt-qurl" className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Link Query / Dataset
              </label>
              <input
                id="nt-qurl"
                value={queryDocUrl}
                onChange={(e) => setQueryDocUrl(e.target.value)}
                placeholder="Masukkan link query / dataset..."
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
              />
            </div>
            <div>
              <label htmlFor="nt-durl" className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Link Output
              </label>
              <input
                id="nt-durl"
                value={deliverableUrl}
                onChange={(e) => setDeliverableUrl(e.target.value)}
                placeholder="Masukkan link hasil / output..."
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-semibold hover:brightness-110 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              {saving ? "Menyimpan..." : "Simpan Tugas DTO"}
            </button>
          </div>
        </form>
      </div>
    </DtoShell>
  );
}
