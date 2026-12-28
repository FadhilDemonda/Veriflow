"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Copy,
  Download,
  ExternalLink,
  Import,
  Pencil,
  Plus,
  Search,
  Settings2,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { DtoShell } from "@/components/DtoShell";
import { ColumnFilterPopover } from "@/components/ColumnFilterPopover";
import { PeriodDateFilter } from "@/components/PeriodDateFilter";
import { ModernSelect } from "@/components/ModernSelect";
import { RecapFormModal, type RecapFormState } from "@/components/RecapFormModal";
import { MasterRecapModal } from "@/components/MasterRecapModal";
import { useDialogA11y } from "@/lib/use-dialog-a11y";
import { useDtoWorkspace } from "@/lib/use-dto-workspace";
import { type DateRange } from "@/lib/date-filter";
import { broadcastRecapUpdated } from "@/lib/recap-prompt";
import {
  EMPTY_CELL_LABEL,
  RECAP_COLUMN_DEFS,
  filterRecapEntries,
  getRecapColumnOptions,
  serializeColumnFilters,
  sortRecapEntries,
  toggleRecapSort,
  type ColumnFilterRule,
  type RecapColumnFilters,
  type RecapColumnOption,
  type RecapSortKey,
  type RecapSortState,
} from "@/lib/recap-table";
import {
  formatRecapTsv,
  parseMultiUrls,
  safeExternalUrls,
} from "@/lib/workflow";
import { copyToClipboard } from "@/lib/clipboard";
import {
  DEFAULT_RECAP_MASTER,
  DEFAULT_UNIT_OPTIONS,
  getDefaultRecapWorkTypeForTicket,
} from "@/lib/form-templates";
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
  const { loading, error: workspaceError, user, users, tickets } = useDtoWorkspace();
  const [entries, setEntries] = useState<RecapEntry[]>([]);
  const [masterModalOpen, setMasterModalOpen] = useState(false);
  const [masterOptions, setMasterOptions] = useState<MasterRecapOptions>(
    DEFAULT_MASTER_RECAP_OPTIONS
  );
  const [loadingRecap, setLoadingRecap] = useState(true);
  const [recapError, setRecapError] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [monthFilter, setMonthFilter] = useState("ALL");
  const [picFilter, setPicFilter] = useState("ALL");
  const [dateRange, setDateRange] = useState<DateRange>({ startDate: "", endDate: "" });
  const [searchQuery, setSearchQuery] = useState("");
  const [sortState, setSortState] = useState<RecapSortState | null>(null);
  const [columnFilters, setColumnFilters] = useState<RecapColumnFilters>({});
  const [copiedTsv, setCopiedTsv] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [formState, setFormState] = useState<RecapFormState>(() => emptyFormState());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [importOpen, setImportOpen] = useState(false);
  const [importQuery, setImportQuery] = useState("");
  const [importPicFilter, setImportPicFilter] = useState<"MINE" | "ALL">("MINE");
  const [importOnlyUnrecapped, setImportOnlyUnrecapped] = useState(false);
  const importDialogRef = useDialogA11y(importOpen, () => setImportOpen(false));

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
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("unrecapped") === "1") {
        setImportOnlyUnrecapped(true);
        setImportPicFilter("ALL");
        setImportOpen(true);
      }
    }
    fetch("/api/dto/master-recap", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.units?.length) {
          setMasterOptions(data);
        }
      })
      .catch(() => {});
  }, [loadEntries]);

  const userMap = useMemo(() => new Map(users.map((u) => [u.nik, u])), [users]);

  const columnOptionsByKey = useMemo(() => {
    const map: Partial<Record<RecapSortKey, RecapColumnOption[]>> = {};
    for (const col of RECAP_COLUMN_DEFS) {
      if (!col.sortKey) continue;
      const baseEntries = filterRecapEntries(entries, {
        monthFilter,
        picFilter,
        dateRange,
        searchQuery,
        columnFilters,
        usersByNik: userMap,
        omitColumnFilterKey: col.sortKey,
      });
      map[col.sortKey] = getRecapColumnOptions(
        baseEntries,
        col.sortKey,
        userMap,
        columnFilters[col.sortKey]?.values ?? []
      );
    }
    return map;
  }, [entries, monthFilter, picFilter, dateRange, searchQuery, columnFilters, userMap]);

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

  function setColumnFilter(key: RecapSortKey, next: ColumnFilterRule | null) {
    setColumnFilters((prev) => {
      const updated = { ...prev };
      if (!next || next.values.length === 0) {
        delete updated[key];
      } else {
        updated[key] = next;
      }
      return updated;
    });
  }

  const filtered = filterRecapEntries(entries, {
    monthFilter,
    picFilter,
    dateRange,
    searchQuery,
    columnFilters,
    usersByNik: userMap,
  });
  const displayedEntries = sortRecapEntries(filtered, sortState, userMap);

  async function handleCopyTsv() {
    const tsv = formatRecapTsv(displayedEntries, users);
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
      work_type: getDefaultRecapWorkTypeForTicket(
        t.form_type,
        t.work_type,
        masterOptions.jenis_kegiatan
      ),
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
      broadcastRecapUpdated();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(recapId: string) {
    setRecapError("");
    setDeletingId(recapId);
    try {
      const res = await fetch(`/api/dto/recap/${encodeURIComponent(recapId)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setRecapError(json.error || "Gagal menghapus baris rekapan.");
        return;
      }
      setConfirmDeleteId(null);
      await loadEntries();
      broadcastRecapUpdated();
    } catch {
      setRecapError("Koneksi bermasalah saat menghapus rekapan.");
    } finally {
      setDeletingId(null);
    }
  }

  const csvParams = new URLSearchParams({
    month: monthFilter,
    pic: picFilter,
  });
  if (dateRange.startDate) csvParams.set("startDate", dateRange.startDate);
  if (dateRange.endDate) csvParams.set("endDate", dateRange.endDate);
  if (searchQuery.trim()) csvParams.set("q", searchQuery.trim());
  if (sortState) {
    csvParams.set("sortBy", sortState.key);
    csvParams.set("sortDir", sortState.dir);
  }
  const serializedColFilters = serializeColumnFilters(columnFilters);
  if (serializedColFilters) {
    csvParams.set("colFilters", serializedColFilters);
  }
  const csvUrl = `/api/dto/recap/csv?${csvParams.toString()}`;

  const recappedTicketIds = new Set(
    entries.map((e) => (e.source_ticket_id ?? "").trim()).filter(Boolean)
  );
  const unrecappedDoneTickets = tickets.filter(
    (t) => t.status === "DONE" && !recappedTicketIds.has(t.ticket_id)
  );
  const unrecappedMineCount = unrecappedDoneTickets.filter(
    (t) => t.executor_nik === user.nik
  ).length;

  const iq = importQuery.trim().toLowerCase();
  const importCandidates = tickets.filter((t) => {
    if (importOnlyUnrecapped && (t.status !== "DONE" || recappedTicketIds.has(t.ticket_id))) {
      return false;
    }
    if (importPicFilter === "MINE" && user?.nik && t.executor_nik !== user.nik) {
      return false;
    }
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
        {(workspaceError || recapError) && (
          <div className="rounded-xl bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] p-4 text-sm text-[var(--st-rev-text)]">
            {recapError || workspaceError}
          </div>
        )}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-main)]">Rekapan Kegiatan DTO</h1>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setImportOnlyUnrecapped(false);
                setImportOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)] whitespace-nowrap"
            >
              <Import className="w-3.5 h-3.5 text-[var(--accent-bright)]" />
              Import dari Tiket
            </button>

            <button
              type="button"
              onClick={() => setMasterModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)] whitespace-nowrap"
            >
              <Settings2 className="w-3.5 h-3.5 text-[var(--accent-bright)]" />
              Edit Master
            </button>

            <button
              type="button"
              onClick={openNewModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Rekapan
            </button>
          </div>
        </div>

        {!loadingRecap && unrecappedDoneTickets.length > 0 && (
          <div className="rounded-xl bg-[var(--st-hold-bg)] border border-[var(--st-hold-border)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-medium text-[var(--st-hold-text)]">
              Ada <strong>{unrecappedDoneTickets.length}</strong> tiket Selesai yang belum masuk
              Rekapan
              {unrecappedMineCount > 0 ? ` (${unrecappedMineCount} milik Anda)` : ""}.
            </p>
            <button
              type="button"
              onClick={() => {
                setImportPicFilter(unrecappedMineCount > 0 ? "MINE" : "ALL");
                setImportOnlyUnrecapped(true);
                setImportOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110 shrink-0"
            >
              <Import className="w-3.5 h-3.5" />
              Lihat &amp; Import
            </button>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <PeriodDateFilter
              months={months}
              monthFilter={monthFilter}
              dateRange={dateRange}
              onChange={({ monthFilter: nextMonth, dateRange: nextRange }) => {
                setMonthFilter(nextMonth);
                setDateRange(nextRange);
              }}
            />

            <ModernSelect
              ariaLabel="Filter PIC"
              value={picFilter}
              onChange={(val) => setPicFilter(val)}
              options={[
                { value: "ALL", label: "Semua PIC" },
                ...users.map((u) => ({ value: u.nik, label: u.name })),
              ]}
              className="min-w-[130px]"
            />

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

            <button
              type="button"
              onClick={handleCopyTsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)] whitespace-nowrap shrink-0"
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
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)] whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </a>
          </div>

          {Object.keys(columnFilters).length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[11px] font-medium text-[var(--text-muted)] mr-1">
                Filter kolom aktif:
              </span>
              {RECAP_COLUMN_DEFS.map((col) => {
                if (!col.sortKey) return null;
                const rule = columnFilters[col.sortKey];
                if (!rule || rule.values.length === 0) return null;
                const preview =
                  rule.values.length === 1
                    ? rule.values[0] === ""
                      ? EMPTY_CELL_LABEL
                      : rule.values[0]
                    : `${rule.values.length} nilai`;
                return (
                  <span
                    key={col.sortKey}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium bg-[var(--bg-surface-2)] border-[var(--accent)]/40 text-[var(--text-main)]"
                  >
                    <span>
                      <strong>{col.label}:</strong> {preview}
                    </span>
                    <button
                      type="button"
                      aria-label={`Hapus filter ${col.label}`}
                      onClick={() => setColumnFilter(col.sortKey!, null)}
                      className="p-0.5 rounded hover:bg-black/10"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                );
              })}
              <button
                type="button"
                onClick={() => setColumnFilters({})}
                className="px-2 py-1 rounded-lg text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:underline"
              >
                Reset semua filter kolom
              </button>
            </div>
          )}
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead style={{ background: "var(--hero-bg)" }}>
                <tr className="border-b border-[var(--sb-border)] text-white">
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">Aksi / Sumber</th>
                  {RECAP_COLUMN_DEFS.map((col) => {
                    if (!col.sortKey) {
                      return (
                        <th key={col.label} className="px-3 py-3 font-semibold whitespace-nowrap">
                          {col.label}
                        </th>
                      );
                    }
                    const isActive = sortState?.key === col.sortKey;
                    const ariaSort = isActive
                      ? sortState.dir === "asc"
                        ? "ascending"
                        : "descending"
                      : "none";
                    return (
                      <th
                        key={col.label}
                        aria-sort={ariaSort}
                        className="px-3 py-3 font-semibold whitespace-nowrap"
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setSortState((prev) => toggleRecapSort(prev, col.sortKey!))
                            }
                            className="inline-flex items-center gap-1 font-semibold text-white hover:text-[#b3cfe5] transition-colors cursor-pointer select-none"
                          >
                            <span>{col.label}</span>
                            {isActive ? (
                              sortState.dir === "asc" ? (
                                <ArrowUp className="w-3.5 h-3.5 text-[#7cc4fa] shrink-0" />
                              ) : (
                                <ArrowDown className="w-3.5 h-3.5 text-[#7cc4fa] shrink-0" />
                              )
                            ) : (
                              <ArrowUpDown className="w-3 h-3 opacity-50 shrink-0" />
                            )}
                          </button>
                          <ColumnFilterPopover
                            label={col.label}
                            options={columnOptionsByKey[col.sortKey] ?? []}
                            rule={columnFilters[col.sortKey]}
                            onApply={(next) => setColumnFilter(col.sortKey!, next)}
                          />
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {loadingRecap ? (
                  <tr>
                    <td colSpan={14} className="px-4 py-8 text-center text-[var(--text-muted)]">
                      Memuat data rekapan...
                    </td>
                  </tr>
                ) : displayedEntries.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="px-4 py-8 text-center text-[var(--text-muted)]">
                      {entries.length > 0
                        ? "Tidak ada data rekapan yang cocok dengan filter saat ini."
                        : 'Belum ada data rekapan. Klik "Import dari Tiket" atau "Tambah Rekapan".'}
                    </td>
                  </tr>
                ) : (
                  displayedEntries.map((entry) => {
                    const picName = entry.executor_nik
                      ? userMap.get(entry.executor_nik)?.name ?? entry.executor_nik
                      : "-";
                    const qUrls = safeExternalUrls(entry.query_doc_url);
                    const dUrls = safeExternalUrls(entry.deliverable_url);
                    return (
                      <tr key={entry.recap_id} className="hover:bg-[var(--bg-surface-2)]/60">
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label="Edit rekapan"
                              onClick={() => openEditModal(entry)}
                              className="p-2 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[var(--text-main)] hover:border-[var(--accent)]"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Catat update atau maintenance"
                              title="Buat baris Update / Maintenance"
                              onClick={() => openUpdateFromEntry(entry)}
                              className="p-2 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[var(--accent-bright)] hover:border-[var(--accent)]"
                            >
                              <Wrench className="w-3.5 h-3.5" />
                            </button>
                            {confirmDeleteId === entry.recap_id ? (
                              <span className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={deletingId === entry.recap_id}
                                  onClick={() => handleDelete(entry.recap_id)}
                                  className="px-2 py-1.5 rounded-lg bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] text-[11px] font-semibold text-[var(--st-rev-text)] disabled:opacity-50"
                                >
                                  {deletingId === entry.recap_id ? "..." : "Hapus"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]"
                                >
                                  Batal
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                aria-label="Hapus rekapan"
                                onClick={() => setConfirmDeleteId(entry.recap_id)}
                                className="p-2 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--st-rev-text)]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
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
                          {qUrls.length === 0 ? (
                            "-"
                          ) : (
                            <div className="flex flex-col gap-1.5">
                              {qUrls.map((url, idx) => (
                                <a
                                  key={`${entry.recap_id}-q-${idx}`}
                                  href={url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[var(--accent-bright)] hover:underline"
                                >
                                  {qUrls.length > 1 ? `Query ${idx + 1}` : "Query"}{" "}
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {dUrls.length === 0 ? (
                            "-"
                          ) : (
                            <div className="flex flex-col gap-1.5">
                              {dUrls.map((url, idx) => (
                                <a
                                  key={`${entry.recap_id}-d-${idx}`}
                                  href={url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[var(--accent-bright)] hover:underline"
                                >
                                  {dUrls.length > 1 ? `Output ${idx + 1}` : "Output"}{" "}
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              ))}
                            </div>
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
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setImportOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            ref={importDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-modal-title"
            className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-2xl max-w-2xl w-full p-5 space-y-4 max-h-[85vh] flex flex-col focus:outline-none shadow-2xl"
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

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={importQuery}
                  onChange={(e) => setImportQuery(e.target.value)}
                  placeholder="Cari kode tiket, judul, atau unit..."
                  className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] pl-9 pr-3 py-2 text-xs text-[var(--text-main)]"
                />
              </div>
              <div className="inline-flex rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] p-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setImportPicFilter("MINE")}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    importPicFilter === "MINE"
                      ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                  }`}
                >
                  PIC Saya
                </button>
                <button
                  type="button"
                  onClick={() => setImportPicFilter("ALL")}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    importPicFilter === "ALL"
                      ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                  }`}
                >
                  Semuanya
                </button>
              </div>
              <button
                type="button"
                aria-pressed={importOnlyUnrecapped}
                onClick={() => setImportOnlyUnrecapped((prev) => !prev)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors shrink-0 ${
                  importOnlyUnrecapped
                    ? "bg-[var(--st-hold-bg)] border-[var(--st-hold-border)] text-[var(--st-hold-text)]"
                    : "bg-[var(--bg-surface-2)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                }`}
              >
                Belum Direkap
              </button>
            </div>

            <div className="overflow-y-auto space-y-2 pr-1">
              {importCandidates.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--text-muted)]">
                  Tidak ada tiket yang cocok dengan filter ini.
                </p>
              ) : (
              importCandidates.map((t) => {
                const recapCount = entries.filter(
                  (e) => e.source_ticket_id === t.ticket_id
                ).length;
                return (
                  <button
                    key={t.ticket_id}
                    type="button"
                    onClick={() => handleImportTicket(t)}
                    className={`w-full text-left rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] hover:border-[var(--accent)] p-3.5 space-y-1 transition ${
                      recapCount > 0 ? "opacity-85" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-bold text-[var(--accent-bright)]">
                        {t.ticket_id} • {t.unit}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {t.revision_count > 0 && (
                          <span className="px-1.5 py-0.5 rounded-md bg-[var(--st-hold-bg)] border border-[var(--st-hold-border)] text-[var(--st-hold-text)] text-[10px] font-semibold">
                            Maintenance {t.revision_count}x
                          </span>
                        )}
                        {recapCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-md bg-[var(--st-done-bg)] border border-[var(--st-done-border)] text-[var(--st-done-text)] text-[10px] font-semibold">
                            ✓ Sudah di Rekapan ({recapCount}x)
                          </span>
                        )}
                        <span className="text-[11px] text-[var(--text-muted)]">{t.status}</span>
                      </div>
                    </div>
                    <p className="text-sm font-semibold text-[var(--text-main)]">{t.title}</p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">
                      Output: {parseMultiUrls(t.deliverable_url).join(", ") || "-"} | Query:{" "}
                      {parseMultiUrls(t.query_doc_url).join(", ") || "-"}
                    </p>
                  </button>
                );
              })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Rekapan */}
      <RecapFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        formState={formState}
        setFormState={setFormState}
        onSubmit={handleSaveForm}
        saving={saving}
        formError={formError}
        masterOptions={masterOptions}
        users={users}
      />

      <MasterRecapModal
        open={masterModalOpen}
        onClose={() => setMasterModalOpen(false)}
        masterOptions={masterOptions}
        onSaved={(next) => setMasterOptions(next)}
      />
    </DtoShell>
  );
}
