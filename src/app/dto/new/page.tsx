"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus } from "lucide-react";
import { DtoShell } from "@/components/DtoShell";
import { useDtoWorkspace } from "@/lib/use-dto-workspace";

export default function DtoNewTaskPage() {
  const router = useRouter();
  const { loading, user, users, tickets } = useDtoWorkspace();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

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
    setSaving(true);
    const fd = new FormData(e.currentTarget);

    try {
      const res = await fetch("/api/dto/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: String(fd.get("title") ?? ""),
          unit: String(fd.get("unit") ?? "DTO"),
          work_type: String(fd.get("work_type") ?? "APLIKASI"),
          description: String(fd.get("description") ?? ""),
          period_month: String(fd.get("period_month") ?? ""),
          work_scope: String(fd.get("work_scope") ?? "INDIVIDU"),
          pillar: String(fd.get("pillar") ?? "DIGITAL"),
          platform: String(fd.get("platform") ?? ""),
          analytics_type: String(fd.get("analytics_type") ?? ""),
          query_doc_url: String(fd.get("query_doc_url") ?? ""),
          deliverable_url: String(fd.get("deliverable_url") ?? ""),
          executor_nik: String(fd.get("executor_nik") ?? user?.nik ?? ""),
          date_str: String(fd.get("date_str") ?? ""),
          status: String(fd.get("status") ?? "IN_PROGRESS"),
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
                name="title"
                required
                placeholder="cth: OPTIMASI QUERY BILLING RANAP"
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2 text-sm text-[var(--text-main)]"
              />
            </div>

            <div>
              <label htmlFor="nt-unit" className="block text-xs font-medium text-[var(--text-main)] mb-1.5">
                Unit / Domain
              </label>
              <input
                id="nt-unit"
                name="unit"
                defaultValue="DTO"
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2 text-sm text-[var(--text-main)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="nt-type" className="block text-xs font-medium text-[var(--text-main)] mb-1.5">
                Jenis
              </label>
              <select
                id="nt-type"
                name="work_type"
                defaultValue="APLIKASI"
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2 text-sm text-[var(--text-main)]"
              >
                <option value="VISUALISASI">VISUALISASI</option>
                <option value="APLIKASI">APLIKASI</option>
              </select>
            </div>

            <div>
              <label htmlFor="nt-pic" className="block text-xs font-medium text-[var(--text-main)] mb-1.5">
                PIC
              </label>
              <select
                id="nt-pic"
                name="executor_nik"
                defaultValue={user.nik}
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2 text-sm text-[var(--text-main)]"
              >
                {users.map((u) => (
                  <option key={u.nik} value={u.nik}>
                    {u.name} ({u.nik})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="nt-status" className="block text-xs font-medium text-[var(--text-main)] mb-1.5">
                Status Awal
              </label>
              <select
                id="nt-status"
                name="status"
                defaultValue="IN_PROGRESS"
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3.5 py-2 text-sm text-[var(--text-main)]"
              >
                <option value="SUBMITTED">Request</option>
                <option value="IN_PROGRESS">Dikerjakan</option>
                <option value="DONE">Selesai</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="nt-desc" className="block text-xs font-medium text-[var(--text-main)] mb-1.5">
              Deskripsi
            </label>
            <textarea
              id="nt-desc"
              name="description"
              rows={3}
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
                name="period_month"
                placeholder="Desember 2026"
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
              />
            </div>
            <div>
              <label htmlFor="nt-scope" className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Skala
              </label>
              <input
                id="nt-scope"
                name="work_scope"
                defaultValue="INDIVIDU"
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
              />
            </div>
            <div>
              <label htmlFor="nt-date" className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Tanggal (DD/MM/YYYY)
              </label>
              <input
                id="nt-date"
                name="date_str"
                placeholder="09/12/2026"
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
              />
            </div>
            <div>
              <label htmlFor="nt-pillar" className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Pilar
              </label>
              <input
                id="nt-pillar"
                name="pillar"
                defaultValue="DIGITAL"
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
              />
            </div>
            <div>
              <label htmlFor="nt-platform" className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Platform
              </label>
              <input
                id="nt-platform"
                name="platform"
                placeholder="SUPERSET / POSTGRESQL / APPSCRIPT"
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
              />
            </div>
            <div>
              <label htmlFor="nt-analitik" className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Analitik
              </label>
              <input
                id="nt-analitik"
                name="analytics_type"
                placeholder="DESCRIPTIVE / OPERATIONAL"
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="nt-qurl" className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Link Query (Herbarium)
              </label>
              <input
                id="nt-qurl"
                name="query_doc_url"
                placeholder="https://herbariumm.netlify.app/..."
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
              />
            </div>
            <div>
              <label htmlFor="nt-durl" className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Link Output
              </label>
              <input
                id="nt-durl"
                name="deliverable_url"
                placeholder="http://192.168.0.88:8088/superset/..."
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
