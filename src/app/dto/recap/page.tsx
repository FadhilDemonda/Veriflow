"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Import,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { DtoShell } from "@/components/DtoShell";
import { ModernSelect } from "@/components/ModernSelect";
import { useDialogA11y } from "@/lib/use-dialog-a11y";
import { useDtoWorkspace } from "@/lib/use-dto-workspace";
import { RECAP_HEADERS, formatRecapTsv, safeExternalUrl } from "@/lib/workflow";
import { copyToClipboard } from "@/lib/clipboard";
import { DEFAULT_RECAP_MASTER, DEFAULT_UNIT_OPTIONS } from "@/lib/form-templates";
import type { MasterRecapOptions } from "@/lib/master-data";
import type { RecapEntry, TicketSummary } from "@/types/domain";

const DEFAULT_MASTER_RECAP_OPTIONS: MasterRecapOptions = {
  units: [...DEFAULT_UNIT_OPTIONS],
  ruang_lingkup: [...DEFAULT_RECAP_MASTER.ruang_lingkup],
  jenis_kegiatan: [...DEFAULT_RECAP_MASTER.jenis_kegiatan],
  digitalisasi: [...DEFAULT_RECAP_MASTER.digitalisasi],
  jenis_digital: [...DEFAULT_RECAP_MASTER.jenis_digital],
  analisis: [...DEFAULT_RECAP_MASTER.analisis],
};

function withCurrentOption(list: string[], current: string): string[] {
  const trimmed = current.trim();
  if (!trimmed || list.includes(trimmed)) return list;
  return [trimmed, ...list];
}

interface RecapFormState {
  recap_id?: string;
  source_ticket_id: string;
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

function getDefaultMonthLabel(): string {
  return new Date().toLocaleDateString("id-ID", { month: "long", year: "numeric" });
}

function getTodayDateStr(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getFullYear()}`;
}

function emptyFormState(defaultNik = ""): RecapFormState {
  return {
    source_ticket_id: "",
    period_month: getDefaultMonthLabel(),
    work_scope: "",
    unit: "",
    work_type: "",
    title: "",
    description: "",
    pillar: "",
    platform: "",
    analytics_type: "",
    query_doc_url: "",
    deliverable_url: "",
    executor_nik: defaultNik,
    date_str: getTodayDateStr(),
  };
}

export default function DtoRecapPage() {
  const { loading, user, users, tickets } = useDtoWorkspace();
  const [entries, setEntries] = useState<RecapEntry[]>([]);
  const [masterOptions, setMasterOptions] = useState<MasterRecapOptions>(
    DEFAULT_MASTER_RECAP_OPTIONS
  );
  const [loadingRecap, setLoadingRecap] = useState(true);
  const [monthFilter, setMonthFilter] = useState("ALL");
  const [picFilter, setPicFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedTsv, setCopiedTsv] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [formState, setFormState] = useState<RecapFormState>(() => emptyFormState());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [importOpen, setImportOpen] = useState(false);
  const [importQuery, setImportQuery] = useState("");
  const importDialogRef = useDialogA11y(importOpen, () => setImportOpen(false));
  const formDialogRef = useDialogA11y(formOpen, () => setFormOpen(false));

  const loadEntries = useCallback(async () => {
    try {
      const res = await fetch("/api/dto/recap", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setEntries(json.entries ?? []);
    } finally {
      setLoadingRecap(false);
    }
  }, []);

  useEffect(() => {
    loadEntries();
    fetch("/api/dto/master-recap", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.units?.length) {
          setMasterOptions(data);
        }
      })
      .catch(() => {});
  }, [loadEntries]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[var(--text-muted)]">
        Memuat Rekapan DTO...
      </div>
    );
  }

  const months = Array.from(
    new Set(entries.map((e) => e.period_month).filter((m) => m.trim().length > 0))
  );

  const sq = searchQuery.trim().toLowerCase();
  const filtered = entries.filter((e) => {
    if (monthFilter !== "ALL" && e.period_month !== monthFilter) return false;
    if (picFilter !== "ALL" && e.executor_nik !== picFilter) return false;
    if (!sq) return true;
    return (
      e.title.toLowerCase().includes(sq) ||
      e.unit.toLowerCase().includes(sq) ||
      e.work_type.toLowerCase().includes(sq) ||
      e.description.toLowerCase().includes(sq) ||
      (e.source_ticket_id ?? "").toLowerCase().includes(sq) ||
      e.platform.toLowerCase().includes(sq) ||
      e.pillar.toLowerCase().includes(sq)
    );
  });

  const userMap = new Map(users.map((u) => [u.nik, u]));

  async function handleCopyTsv() {
    const tsv = formatRecapTsv(filtered, users);
    const ok = await copyToClipboard(tsv);
    if (ok) {
      setCopiedTsv(true);
      setTimeout(() => setCopiedTsv(false), 2200);
    }
  }

  function openNewModal() {
    setFormError("");
    setFormState(emptyFormState(user?.nik ?? ""));
    setFormOpen(true);
  }

  function openEditModal(entry: RecapEntry) {
    setFormError("");
    setFormState({
      recap_id: entry.recap_id,
      source_ticket_id: entry.source_ticket_id ?? "",
      period_month: entry.period_month,
      work_scope: entry.work_scope,
      unit: entry.unit,
      work_type: entry.work_type,
      title: entry.title,
      description: entry.description,
      pillar: entry.pillar,
      platform: entry.platform,
      analytics_type: entry.analytics_type,
      query_doc_url: entry.query_doc_url,
      deliverable_url: entry.deliverable_url,
      executor_nik: entry.executor_nik,
      date_str: entry.date_str,
    });
    setFormOpen(true);
  }

  function openUpdateFromEntry(entry: RecapEntry) {
    setFormError("");
    setFormState({
      source_ticket_id: entry.source_ticket_id ?? "",
      period_month: getDefaultMonthLabel(),
      work_scope: entry.work_scope || "TIM",
      unit: entry.unit,
      work_type: "UPDATE / MAINTENANCE",
      title: entry.title,
      description: "",
      pillar: entry.pillar || "DIGITAL",
      platform: entry.platform || "SUPERSET",
      analytics_type: entry.analytics_type || "DESCRIPTIVE",
      query_doc_url: entry.query_doc_url,
      deliverable_url: entry.deliverable_url,
      executor_nik: user?.nik || entry.executor_nik,
      date_str: getTodayDateStr(),
    });
    setFormOpen(true);
  }

  function handleImportTicket(t: TicketSummary) {
    setImportOpen(false);
    setFormError("");
    setFormState({
      source_ticket_id: t.ticket_id,
      period_month: t.period_month || getDefaultMonthLabel(),
      work_scope: t.work_scope || "TIM",
      unit: t.unit,
      work_type: t.work_type,
      title: t.title,
      description: t.description,
      pillar: t.pillar || "DIGITAL",
      platform: t.platform || (t.work_type === "APLIKASI" ? "WEB" : "SUPERSET"),
      analytics_type: t.analytics_type || "DESCRIPTIVE",
      query_doc_url: t.query_doc_url || "",
      deliverable_url: t.deliverable_url || "",
      executor_nik: t.executor_nik || user?.nik || "",
      date_str: t.date_str || getTodayDateStr(),
    });
    setFormOpen(true);
  }

  async function handleSaveForm(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!formState.unit.trim()) {
      setFormError("Unit wajib dipilih.");
      return;
    }
    if (!formState.work_type.trim()) {
      setFormError("Jenis kegiatan wajib dipilih.");
      return;
    }
    setSaving(true);
    try {
      const isEdit = Boolean(formState.recap_id);
      const url = isEdit
        ? `/api/dto/recap/${encodeURIComponent(formState.recap_id!)}`
        : "/api/dto/recap";
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formState),
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError(json.error || "Gagal menyimpan rekapan.");
        return;
      }
      setFormOpen(false);
      await loadEntries();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(recapId: string) {
    const res = await fetch(`/api/dto/recap/${encodeURIComponent(recapId)}`, {
      method: "DELETE",
    });
    if (res.ok) await loadEntries();
  }

  const csvUrl = `/api/dto/recap/csv?month=${encodeURIComponent(
    monthFilter
  )}&pic=${encodeURIComponent(picFilter)}`;

  const iq = importQuery.trim().toLowerCase();
  const importCandidates = tickets.filter((t) => {
    if (!iq) return true;
    return (
      t.title.toLowerCase().includes(iq) ||
      t.ticket_id.toLowerCase().includes(iq) ||
      t.unit.toLowerCase().includes(iq)
    );
  });

  return (
    <DtoShell user={user} tickets={tickets} breadcrumb="Rekapan DTO">
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-main)]">Rekapan Kegiatan DTO</h1>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              Berdiri sendiri dari alur tiket. Tambah manual atau import judul &amp; link dari
              Request/Tiket lalu lengkapi metadata 13 kolom.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)]"
            >
              <Import className="w-3.5 h-3.5 text-[var(--accent-bright)]" />
              Import dari Tiket
            </button>

            <button
              type="button"
              onClick={openNewModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Rekapan
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <ModernSelect
              ariaLabel="Filter bulan"
              value={monthFilter}
              onChange={(val) => setMonthFilter(val)}
              options={[
                { value: "ALL", label: "Semua Bulan" },
                ...months.map((m) => ({ value: m, label: m })),
              ]}
              className="min-w-[150px]"
            />

            <ModernSelect
              ariaLabel="Filter PIC"
              value={picFilter}
              onChange={(val) => setPicFilter(val)}
              options={[
                { value: "ALL", label: "Semua PIC" },
                ...users.map((u) => ({ value: u.nik, label: u.name })),
              ]}
              className="min-w-[140px]"
            />
          </div>

          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Cari rekapan"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul, unit, jenis, atau kode tiket..."
              className="w-full rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] pl-8 pr-3 py-2 text-xs text-[var(--text-main)] placeholder:text-[var(--text-subtle)]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyTsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)]"
            >
              {copiedTsv ? (
                <Check className="w-3.5 h-3.5 text-[var(--text-success)]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedTsv ? "Baris TSV Tersalin" : "Salin Baris (Paste Sheets)"}
            </button>

            <a
              href={csvUrl}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)]"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {users.map((u) => {
            const mine = filtered.filter((e) => e.executor_nik === u.nik);
            return (
              <div
                key={u.nik}
                className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4 flex items-center justify-between"
              >
                <div>
                  <p className="text-sm font-bold text-[var(--text-main)]">{u.name}</p>
                  <p className="text-xs text-[var(--text-muted)]">{u.focus}</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-[var(--accent-bright)]">{mine.length}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">rekapan</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-sidebar)] border-b border-[var(--sb-border)] text-[var(--sb-text)]">
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">Aksi / Sumber</th>
                  {RECAP_HEADERS.map((h) => (
                    <th key={h} className="px-3 py-3 font-semibold whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {loadingRecap ? (
                  <tr>
                    <td colSpan={14} className="px-4 py-8 text-center text-[var(--text-muted)]">
                      Memuat data rekapan...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="px-4 py-8 text-center text-[var(--text-muted)]">
                      Belum ada data rekapan. Klik &quot;Import dari Tiket&quot; atau &quot;Tambah
                      Rekapan&quot;.
                    </td>
                  </tr>
                ) : (
                  filtered.map((entry) => {
                    const picName = entry.executor_nik
                      ? userMap.get(entry.executor_nik)?.name ?? entry.executor_nik
                      : "-";
                    const qUrl = safeExternalUrl(entry.query_doc_url);
                    const dUrl = safeExternalUrl(entry.deliverable_url);
                    return (
                      <tr key={entry.recap_id} className="hover:bg-[var(--bg-surface-2)]/60">
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label="Edit rekapan"
                              onClick={() => openEditModal(entry)}
                              className="p-1.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[var(--text-main)] hover:border-[var(--accent)]"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              aria-label="Catat update atau maintenance"
                              title="Buat baris Update / Maintenance"
                              onClick={() => openUpdateFromEntry(entry)}
                              className="p-1.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[var(--accent-bright)] hover:border-[var(--accent)]"
                            >
                              <Wrench className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              aria-label="Hapus rekapan"
                              onClick={() => handleDelete(entry.recap_id)}
                              className="p-1.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--st-rev-text)]"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                            {entry.source_ticket_id && (
                              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface-2)] text-[var(--accent-bright)]">
                                {entry.source_ticket_id}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{entry.period_month || "-"}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{entry.work_scope || "-"}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap font-semibold">{entry.unit}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{entry.work_type}</td>
                        <td className="px-3 py-2.5 min-w-[200px] font-medium text-[var(--text-main)]">
                          {entry.title}
                        </td>
                        <td className="px-3 py-2.5 min-w-[240px] text-[var(--text-muted)]">
                          {entry.description}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{entry.pillar || "-"}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{entry.platform || "-"}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {entry.analytics_type || "-"}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {qUrl ? (
                            <a
                              href={qUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[var(--accent-bright)] hover:underline"
                            >
                              Query <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {dUrl ? (
                            <a
                              href={dUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[var(--accent-bright)] hover:underline"
                            >
                              Output <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap font-semibold">{picName}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{entry.date_str || "-"}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal Import dari Tiket */}
      {importOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div
            ref={importDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-modal-title"
            className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-2xl max-w-2xl w-full p-5 space-y-4 max-h-[85vh] flex flex-col focus:outline-none"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 id="import-modal-title" className="text-base font-bold text-[var(--text-main)]">
                  Import Judul &amp; Link dari Request / Tiket
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Pilih tiket untuk menyalin judul, unit, deskripsi, link query, dan link output ke
                  form rekapan.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup modal import"
                onClick={() => setImportOpen(false)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={importQuery}
                onChange={(e) => setImportQuery(e.target.value)}
                placeholder="Cari kode tiket, judul, atau unit..."
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] pl-9 pr-3 py-2 text-xs text-[var(--text-main)]"
              />
            </div>

            <div className="overflow-y-auto space-y-2 pr-1">
              {importCandidates.map((t) => (
                <button
                  key={t.ticket_id}
                  type="button"
                  onClick={() => handleImportTicket(t)}
                  className="w-full text-left rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] hover:border-[var(--accent)] p-3.5 space-y-1 transition"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold text-[var(--accent-bright)]">
                      {t.ticket_id} • {t.unit}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">{t.status}</span>
                  </div>
                  <p className="text-sm font-semibold text-[var(--text-main)]">{t.title}</p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    Output: {t.deliverable_url || "-"} | Query: {t.query_doc_url || "-"}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Rekapan */}
      {formOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div
            ref={formDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="recap-modal-title"
            className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-2xl max-w-2xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto focus:outline-none"
          >
            <div className="flex items-center justify-between">
              <h2 id="recap-modal-title" className="text-base font-bold text-[var(--text-main)]">
                {formState.recap_id ? "Edit Rekapan DTO" : "Tambah Rekapan DTO"}
                {formState.source_ticket_id ? ` (${formState.source_ticket_id})` : ""}
              </h2>
              <button
                type="button"
                aria-label="Tutup form rekapan"
                onClick={() => setFormOpen(false)}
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

            <form onSubmit={handleSaveForm} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">Bulan</label>
                  <input
                    value={formState.period_month}
                    onChange={(e) => setFormState({ ...formState, period_month: e.target.value })}
                    placeholder="Desember 2026"
                    className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">
                    Ruang Lingkup
                  </label>
                  <ModernSelect
                    value={formState.work_scope}
                    onChange={(val) => setFormState({ ...formState, work_scope: val })}
                    placeholder="Pilih ruang lingkup..."
                    options={withCurrentOption(
                      masterOptions.ruang_lingkup,
                      formState.work_scope
                    ).map((s) => ({ value: s, label: s }))}
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">Tanggal</label>
                  <input
                    value={formState.date_str}
                    onChange={(e) => setFormState({ ...formState, date_str: e.target.value })}
                    placeholder="09/12/2026"
                    className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">Unit *</label>
                  <ModernSelect
                    value={formState.unit}
                    onChange={(val) => setFormState({ ...formState, unit: val })}
                    placeholder="Pilih unit..."
                    options={withCurrentOption(masterOptions.units, formState.unit).map((u) => ({
                      value: u,
                      label: u,
                    }))}
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">
                    Jenis Kegiatan *
                  </label>
                  <ModernSelect
                    value={formState.work_type}
                    onChange={(val) => setFormState({ ...formState, work_type: val })}
                    placeholder="Pilih jenis kegiatan..."
                    options={withCurrentOption(
                      masterOptions.jenis_kegiatan,
                      formState.work_type
                    ).map((j) => ({ value: j, label: j }))}
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">PIC</label>
                  <ModernSelect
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
                <label className="block text-xs text-[var(--text-muted)] mb-1">Judul *</label>
                <input
                  required
                  value={formState.title}
                  onChange={(e) => setFormState({ ...formState, title: e.target.value })}
                  className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                />
              </div>

              <div>
                <label className="block text-xs text-[var(--text-muted)] mb-1">Deskripsi</label>
                <textarea
                  rows={2}
                  value={formState.description}
                  onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                  className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">
                    Digitalisasi / Pilar
                  </label>
                  <ModernSelect
                    value={formState.pillar}
                    onChange={(val) => setFormState({ ...formState, pillar: val })}
                    placeholder="Pilih digitalisasi..."
                    options={withCurrentOption(masterOptions.digitalisasi, formState.pillar).map(
                      (d) => ({ value: d, label: d })
                    )}
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">
                    Platform / Jenis Digital
                  </label>
                  <ModernSelect
                    value={formState.platform}
                    onChange={(val) => setFormState({ ...formState, platform: val })}
                    placeholder="Pilih platform..."
                    options={withCurrentOption(
                      masterOptions.jenis_digital,
                      formState.platform
                    ).map((p) => ({ value: p, label: p }))}
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">Analitik</label>
                  <ModernSelect
                    value={formState.analytics_type}
                    onChange={(val) => setFormState({ ...formState, analytics_type: val })}
                    placeholder="Pilih analitik..."
                    options={withCurrentOption(
                      masterOptions.analisis,
                      formState.analytics_type
                    ).map((a) => ({ value: a, label: a }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">
                    Link Query / Dataset
                  </label>
                  <input
                    value={formState.query_doc_url}
                    onChange={(e) => setFormState({ ...formState, query_doc_url: e.target.value })}
                    placeholder="Masukkan link query / dataset..."
                    className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">
                    Link Output
                  </label>
                  <input
                    value={formState.deliverable_url}
                    onChange={(e) =>
                      setFormState({ ...formState, deliverable_url: e.target.value })
                    }
                    placeholder="Masukkan link hasil / output..."
                    className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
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
      )}
    </DtoShell>
  );
}
