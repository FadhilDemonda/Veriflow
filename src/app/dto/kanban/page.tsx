"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  FileSpreadsheet,
  LayoutGrid,
  List,
  Plus,
  Search,
  X,
} from "lucide-react";
import { DtoShell } from "@/components/DtoShell";
import { ModernSelect } from "@/components/ModernSelect";
import { VerifyTicketModal, type VerifyMode } from "@/components/VerifyTicketModal";
import { AddToRecapConfirmModal } from "@/components/AddToRecapConfirmModal";
import {
  getDefaultMonthLabel,
  getTodayDateStr,
  RecapFormModal,
  type RecapFormState,
} from "@/components/RecapFormModal";
import { useDtoWorkspace } from "@/lib/use-dto-workspace";
import { getCurrentMonthKey, isTicketInMonth } from "@/lib/date-filter";
import { getAvatarTone } from "@/lib/ui-colors";
import { buildUatLink, getTaskCategory, STATUS_LABELS } from "@/lib/workflow";
import { copyToClipboard } from "@/lib/clipboard";
import { DEFAULT_RECAP_MASTER, DEFAULT_UNIT_OPTIONS } from "@/lib/form-templates";
import type { MasterRecapOptions } from "@/lib/master-data";
import {
  broadcastRecapUpdated,
  buildRecapFormStateFromTicket,
  getUnrecappedDoneTicketsForUser,
  useRecappedTicketIds,
} from "@/lib/recap-prompt";
import type { TaskCategory, TicketStatus, TicketSummary } from "@/types/domain";

const BOARD_COLUMNS: Array<{
  key: TicketStatus;
  title: string;
  dotClass: string;
  colClass: string;
  countClass: string;
}> = [
  {
    key: "SUBMITTED",
    title: "Verifikasi",
    dotClass: "bg-[var(--kb-req-dot)]",
    colClass: "bg-[var(--kb-req-bg)] border-[var(--kb-req-border)]",
    countClass: "bg-[var(--bg-surface)]/80 border-[var(--kb-req-border)] text-[var(--text-main)]",
  },
  {
    key: "ON_HOLD",
    title: "Ditunda",
    dotClass: "bg-[var(--kb-hold-dot)]",
    colClass: "bg-[var(--kb-hold-bg)] border-[var(--kb-hold-border)]",
    countClass: "bg-[var(--bg-surface)]/80 border-[var(--kb-hold-border)] text-[var(--st-hold-text)]",
  },
  {
    key: "REJECTED",
    title: "Ditolak",
    dotClass: "bg-[var(--kb-rej-dot)]",
    colClass: "bg-[var(--kb-rej-bg)] border-[var(--kb-rej-border)]",
    countClass: "bg-[var(--bg-surface)]/80 border-[var(--kb-rej-border)] text-[var(--st-rej-text)]",
  },
  {
    key: "IN_PROGRESS",
    title: "Dikerjakan",
    dotClass: "bg-[var(--kb-prog-dot)]",
    colClass: "bg-[var(--kb-prog-bg)] border-[var(--kb-prog-border)]",
    countClass: "bg-[var(--bg-surface)]/80 border-[var(--kb-prog-border)] text-[var(--text-main)]",
  },
  {
    key: "UAT_REVIEW",
    title: "Menunggu UAT",
    dotClass: "bg-[var(--kb-uat-dot)]",
    colClass: "bg-[var(--kb-uat-bg)] border-[var(--kb-uat-border)]",
    countClass: "bg-[var(--bg-surface)]/80 border-[var(--kb-uat-border)] text-[var(--text-main)]",
  },
  {
    key: "REVISION",
    title: "Revisi",
    dotClass: "bg-[var(--kb-rev-dot)]",
    colClass: "bg-[var(--kb-rev-bg)] border-[var(--kb-rev-border)]",
    countClass: "bg-[var(--bg-surface)]/80 border-[var(--kb-rev-border)] text-[var(--text-main)]",
  },
  {
    key: "DONE",
    title: "Selesai",
    dotClass: "bg-[var(--kb-done-dot)]",
    colClass: "bg-[var(--kb-done-bg)] border-[var(--kb-done-border)]",
    countClass: "bg-[var(--bg-surface)]/80 border-[var(--kb-done-border)] text-[var(--text-main)]",
  },
];

const LIST_GROUPS: Array<{
  key: TicketStatus;
  title: string;
  dotClass: string;
  headerClass: string;
  badgeClass: string;
}> = BOARD_COLUMNS.map((c) => ({
  key: c.key,
  title: c.title,
  dotClass: c.dotClass,
  headerClass: c.colClass,
  badgeClass: c.countClass,
}));

export default function DtoKanbanPage() {
  const router = useRouter();
  const { loading, error: workspaceError, user, users, tickets, reload } = useDtoWorkspace();
  const [viewMode, setViewMode] = useState<"BOARD" | "LIST">("BOARD");
  const [picFilter, setPicFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | TaskCategory>("ALL");
  const [monthFilter, setMonthFilter] = useState<string>(() => getCurrentMonthKey());
  const [statusFilter, setStatusFilter] = useState<"ALL" | TicketStatus>("ALL");
  const [query, setQuery] = useState("");
  const { recappedTicketIds, loaded: recapLoaded } = useRecappedTicketIds();
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [recapConfirmTicket, setRecapConfirmTicket] = useState<TicketSummary | null>(null);
  const [recapModalOpen, setRecapModalOpen] = useState(false);
  const [savingRecap, setSavingRecap] = useState(false);
  const [recapFormError, setRecapFormError] = useState("");
  const [masterOptionsLoaded, setMasterOptionsLoaded] = useState(false);
  const [masterOptions, setMasterOptions] = useState<MasterRecapOptions>({
    units: [...DEFAULT_UNIT_OPTIONS],
    ruang_lingkup: [...DEFAULT_RECAP_MASTER.ruang_lingkup],
    jenis_kegiatan: [...DEFAULT_RECAP_MASTER.jenis_kegiatan],
    digitalisasi: [...DEFAULT_RECAP_MASTER.digitalisasi],
    jenis_digital: [...DEFAULT_RECAP_MASTER.jenis_digital],
    analisis: [...DEFAULT_RECAP_MASTER.analisis],
  });
  const [recapFormState, setRecapFormState] = useState<RecapFormState>(() => ({
    period_month: getDefaultMonthLabel(),
    work_scope: "TIM",
    unit: "",
    work_type: "VISUALISASI",
    title: "",
    description: "",
    pillar: "DIGITAL",
    platform: "SUPERSET",
    analytics_type: "DESCRIPTIVE",
    query_doc_url: "",
    deliverable_url: "",
    executor_nik: "",
    date_str: getTodayDateStr(),
  }));
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TicketStatus | null>(null);
  const [toast, setToast] = useState("");
  const [copiedId, setCopiedId] = useState("");
  const [verifyState, setVerifyState] = useState<{
    open: boolean;
    mode: VerifyMode;
    ticket: TicketSummary | null;
  }>({ open: false, mode: "WORK", ticket: null });
  const boardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("view") === "list") {
        setViewMode("LIST");
      }
    }
  }, []);

  const unrecappedMyTickets = useMemo(
    () =>
      recapLoaded && user
        ? getUnrecappedDoneTicketsForUser(tickets, recappedTicketIds, user.nik)
        : [],
    [recapLoaded, user, tickets, recappedTicketIds]
  );

  useEffect(() => {
    if (viewMode !== "BOARD" || loading) return;
    const board = boardRef.current;
    if (!board) return;

    const handleWheel = (e: WheelEvent) => {
      if (getComputedStyle(board).overflowY !== "hidden") return;
      if (e.ctrlKey || e.shiftKey || e.deltaY === 0 || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) {
        return;
      }

      const cardsEl = (e.target as HTMLElement | null)?.closest("[data-kanban-cards]") as HTMLElement | null;
      if (cardsEl && cardsEl.scrollHeight > cardsEl.clientHeight + 1) {
        return;
      }

      if (board.scrollWidth > board.clientWidth) {
        e.preventDefault();
        board.scrollLeft += e.deltaY;
      }
    };

    board.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      board.removeEventListener("wheel", handleWheel);
    };
  }, [viewMode, loading]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[var(--text-muted)]">
        Memuat Kanban Board...
      </div>
    );
  }

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  }

  const q = query.trim().toLowerCase();
  const visibleTickets = tickets.filter((t) => {
    if (!isTicketInMonth(t, monthFilter)) return false;
    if (picFilter === "MINE" && t.executor_nik !== user.nik) return false;
    if (picFilter !== "ALL" && picFilter !== "MINE" && t.executor_nik !== picFilter) return false;
    if (categoryFilter !== "ALL" && getTaskCategory(t) !== categoryFilter) return false;
    if (viewMode === "LIST" && statusFilter !== "ALL" && t.status !== statusFilter) return false;
    if (q) {
      const hit =
        t.title.toLowerCase().includes(q) ||
        t.unit.toLowerCase().includes(q) ||
        t.ticket_id.toLowerCase().includes(q) ||
        t.requester_name.toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });

  async function moveTicket(ticket: TicketSummary, target: TicketStatus) {
    if (ticket.status === target) return;

    if (target === "UAT_REVIEW") {
      router.push(`/dto/tickets/${ticket.ticket_id}?action=submit-uat`);
      return;
    }

    if ((ticket.status === "SUBMITTED" || ticket.status === "ON_HOLD") && target === "IN_PROGRESS") {
      setVerifyState({ open: true, mode: "WORK", ticket });
      return;
    }

    if ((ticket.status === "SUBMITTED" || ticket.status === "IN_PROGRESS") && target === "ON_HOLD") {
      setVerifyState({ open: true, mode: "HOLD", ticket });
      return;
    }

    if ((ticket.status === "SUBMITTED" || ticket.status === "ON_HOLD") && target === "REJECTED") {
      setVerifyState({ open: true, mode: "REJECT", ticket });
      return;
    }

    const action =
      ticket.status === "IN_PROGRESS" && target === "SUBMITTED"
        ? "RETURN_TO_REQUEST"
        : (ticket.status === "ON_HOLD" || ticket.status === "REJECTED") && target === "SUBMITTED"
        ? "REOPEN_REQUEST"
        : target === "DONE" && ticket.source_type === "INTERNAL_TASK"
        ? "COMPLETE_INTERNAL"
        : null;

    if (!action) {
      notify(
        target === "DONE"
          ? "Request Unit tidak bisa langsung Selesai; harus disetujui via Link UAT."
          : "Gunakan halaman detail tiket untuk alur UAT / revisi."
      );
      return;
    }

    const res = await fetch(`/api/dto/tickets/${ticket.ticket_id}/transition`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, version: ticket.version }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || "Gagal memindahkan kartu.");
      return;
    }
    await reload();
    if (action === "COMPLETE_INTERNAL" && !recappedTicketIds.has(ticket.ticket_id)) {
      setRecapConfirmTicket(ticket);
    }
  }

  async function openRecapModalForTicket(ticket: TicketSummary) {
    let opts = masterOptions;
    if (!masterOptionsLoaded) {
      try {
        const res = await fetch("/api/dto/master-recap", { cache: "no-store" });
        if (res.ok) {
          const json = await res.json();
          if (json?.master) {
            opts = json.master as MasterRecapOptions;
            setMasterOptions(opts);
            setMasterOptionsLoaded(true);
          }
        }
      } catch {
        // fallback to default masterOptions
      }
    }
    setRecapFormError("");
    setRecapFormState(
      buildRecapFormStateFromTicket(ticket, {
        fallbackNik: user?.nik,
        jenisKegiatanOptions: opts.jenis_kegiatan,
      })
    );
    setRecapModalOpen(true);
  }

  async function handleSaveRecapModal(e: FormEvent) {
    e.preventDefault();
    setRecapFormError("");
    setSavingRecap(true);
    try {
      const res = await fetch("/api/dto/recap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(recapFormState),
      });
      const json = await res.json();
      if (!res.ok) {
        setRecapFormError(json.error || "Gagal menyimpan rekapan.");
        return;
      }
      setRecapModalOpen(false);
      broadcastRecapUpdated();
      notify("Berhasil ditambahkan ke Rekapan DTO.");
    } catch {
      setRecapFormError("Koneksi bermasalah saat menyimpan rekapan.");
    } finally {
      setSavingRecap(false);
    }
  }

  function handleDragStart(e: DragEvent, ticketId: string) {
    setDragId(ticketId);
    e.dataTransfer.setData("text/plain", ticketId);
  }

  async function handleDrop(e: DragEvent, col: TicketStatus) {
    e.preventDefault();
    setDragOverCol(null);
    const id = dragId || e.dataTransfer.getData("text/plain");
    setDragId(null);
    const ticket = tickets.find((t) => t.ticket_id === id);
    if (ticket) await moveTicket(ticket, col);
  }

  async function copyUat(ticket: TicketSummary) {
    const ok = await copyToClipboard(buildUatLink(ticket, window.location.origin));
    if (ok) {
      setCopiedId(ticket.ticket_id);
      setTimeout(() => setCopiedId(""), 2000);
    }
  }

  function toggleGroup(key: string) {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <DtoShell user={user} tickets={tickets} breadcrumb="Kanban & Proyek" lockViewport={viewMode === "BOARD"}>
      <div className={viewMode === "BOARD" ? "flex flex-col gap-4 md:flex-1 md:min-h-0" : "space-y-5"}>
        {workspaceError ? (
          <div className="shrink-0 rounded-xl bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] p-4 text-sm text-[var(--st-rev-text)]">
            {workspaceError}
          </div>
        ) : null}

        <div className="shrink-0 relative z-20 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-main)]">Kanban &amp; Proyek DTO</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* View Switcher ala ClickUp */}
            <div
              role="group"
              aria-label="Mode tampilan"
              className="inline-flex rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-1"
            >
              <button
                type="button"
                onClick={() => setViewMode("BOARD")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition ${
                  viewMode === "BOARD"
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Board
              </button>
              <button
                type="button"
                onClick={() => setViewMode("LIST")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition ${
                  viewMode === "LIST"
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                }`}
              >
                <List className="w-3.5 h-3.5" />
                List
              </button>
            </div>

            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Cari tiket"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari judul, unit, kode..."
                className="w-full rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] pl-8 pr-3 py-1.5 text-xs text-[var(--text-main)] placeholder:text-[var(--text-subtle)]"
              />
            </div>

            <ModernSelect
              ariaLabel="Filter PIC"
              value={picFilter}
              onChange={(val) => setPicFilter(val)}
              options={[
                { value: "ALL", label: "Semua PIC" },
                { value: "MINE", label: `Saya Sendiri (${user.name})` },
                ...users.map((u) => ({ value: u.nik, label: u.name })),
              ]}
              className="min-w-[150px]"
            />

            <div
              role="group"
              aria-label="Filter kategori"
              className="inline-flex rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-1 text-xs"
            >
              {(
                [
                  { key: "ALL", label: "Semua" },
                  { key: "SPRINT", label: "Sprint" },
                  { key: "PROJEK", label: "Projek" },
                ] as const
              ).map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setCategoryFilter(c.key)}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                    categoryFilter === c.key
                      ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-2.5 py-1">
              <Calendar className="w-3.5 h-3.5 text-[var(--accent-bright)] shrink-0" />
              <input
                type="month"
                aria-label="Filter bulan"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-2 py-1 text-xs text-[var(--text-main)]"
              />
              <button
                type="button"
                onClick={() => setMonthFilter(getCurrentMonthKey())}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition ${
                  monthFilter === getCurrentMonthKey()
                    ? "bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]"
                    : "bg-[var(--bg-surface-2)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-main)]"
                }`}
              >
                Bulan Ini
              </button>
              <button
                type="button"
                onClick={() => setMonthFilter("")}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition ${
                  !monthFilter
                    ? "bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]"
                    : "bg-[var(--bg-surface-2)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-main)]"
                }`}
              >
                Semua
              </button>
            </div>
          </div>
        </div>

        {!bannerDismissed && unrecappedMyTickets.length > 0 && (
          <div className="shrink-0 rounded-xl bg-[var(--st-hold-bg)] border border-[var(--st-hold-border)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--st-hold-text)]">
                <FileSpreadsheet className="w-4 h-4 shrink-0" />
                Ada {unrecappedMyTickets.length} tiket Selesai milikmu belum masuk Rekapan DTO:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {unrecappedMyTickets.slice(0, 3).map((t) => (
                  <button
                    key={t.ticket_id}
                    type="button"
                    onClick={() => openRecapModalForTicket(t)}
                    title={`Tambah ${t.ticket_id} ke Rekapan DTO`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--st-hold-border)] text-[11px] font-semibold text-[var(--text-main)] hover:border-[var(--accent)] transition max-w-[220px]"
                  >
                    <span className="font-mono text-[var(--accent-bright)] shrink-0">
                      {t.ticket_id}
                    </span>
                    <span className="truncate">{t.title}</span>
                  </button>
                ))}
                {unrecappedMyTickets.length > 3 && (
                  <Link
                    href="/dto/recap?unrecapped=1"
                    className="text-[11px] font-semibold text-[var(--st-hold-text)] underline hover:opacity-80 px-1"
                  >
                    +{unrecappedMyTickets.length - 3} lainnya
                  </Link>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="Tutup pengingat rekapan"
              className="p-1 rounded-lg text-[var(--st-hold-text)] hover:bg-black/5 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {viewMode === "BOARD" ? (
          <div
            ref={boardRef}
            className="kanban-board-scroll flex gap-3.5 overflow-x-auto md:overflow-y-hidden pb-3 items-start md:items-stretch md:flex-1 md:min-h-0 overscroll-x-contain"
          >
              {BOARD_COLUMNS.map((col) => {
                const items = visibleTickets.filter((t) => t.status === col.key);
                const isOver = dragOverCol === col.key;
                return (
                  <div
                    key={col.key}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverCol(col.key);
                    }}
                    onDragLeave={() => setDragOverCol(null)}
                    onDrop={(e) => handleDrop(e, col.key)}
                    className={`w-[280px] sm:w-[295px] shrink-0 rounded-2xl border p-3.5 flex flex-col gap-3 min-h-[280px] md:min-h-0 md:max-h-full transition ${col.colClass} ${
                      isOver ? "ring-2 ring-[var(--accent)]" : ""
                    }`}
                  >
                    <div className="shrink-0 flex items-center justify-between gap-2 pb-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${col.dotClass}`} />
                        <h2 className="text-sm font-bold text-[var(--text-main)] truncate">
                          {col.title}
                        </h2>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[11px] font-mono font-bold shrink-0 ${col.countClass}`}
                      >
                        {items.length}
                      </span>
                    </div>

                    {col.key === "IN_PROGRESS" && (
                      <Link
                        href="/dto/new"
                        className="shrink-0 flex items-center justify-center gap-1.5 py-1.5 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/70 text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--accent)]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Tambah Tugas Internal
                      </Link>
                    )}

                    <div
                      data-kanban-cards
                      className="kanban-col-scroll space-y-2.5 md:flex-1 md:min-h-0 md:overflow-y-auto overscroll-y-contain px-1.5 -mx-1.5 py-1"
                    >
                      {items.length === 0 ? (
                        <p className="text-xs text-[var(--text-subtle)] text-center py-6">Kosong</p>
                      ) : (
                        items.map((t) => {
                          const pic = users.find((u) => u.nik === t.executor_nik);
                          const picLabel = pic?.name || t.executor_nik || "—";
                          const category = getTaskCategory(t);
                          const neededDate = String(t.form_payload?.needed_date ?? "").trim();
                          const priority = String(t.form_payload?.priority ?? "").trim();
                          return (
                            <div
                              key={t.ticket_id}
                              draggable
                              onDragStart={(e) => handleDragStart(e, t.ticket_id)}
                              className="kanban-card rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3.5 space-y-2.5 cursor-grab active:cursor-grabbing hover:border-[var(--border-strong)]"
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-[11px] font-mono font-bold text-[var(--text-subtle)]">
                                  {t.ticket_id}
                                </span>
                                <div className="flex items-center gap-1 min-w-0">
                                  {category && (
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                        category === "SPRINT"
                                          ? "bg-[var(--st-prog-bg)] text-[var(--st-prog-text)]"
                                          : "bg-[var(--sec-violet-soft)] text-[var(--sec-violet-text)]"
                                      }`}
                                    >
                                      {category}
                                    </span>
                                  )}
                                  <span className="px-2 py-0.5 rounded-md bg-[var(--bg-surface-2)] text-[10px] font-semibold text-[var(--accent-bright)] truncate max-w-[110px]">
                                    {t.unit}
                                  </span>
                                </div>
                              </div>

                              <Link
                                href={`/dto/tickets/${t.ticket_id}`}
                                className="block text-[13px] font-semibold text-[var(--text-main)] hover:text-[var(--accent-bright)] line-clamp-2 leading-snug"
                              >
                                {t.title}
                              </Link>

                              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                                {pic ? (
                                  <span className="inline-flex items-center gap-1.5 min-w-0">
                                    {pic.avatar_url ? (
                                      <img
                                        src={pic.avatar_url}
                                        alt={pic.name}
                                        className="w-5 h-5 rounded-full object-cover border border-[var(--border-subtle)] shrink-0"
                                      />
                                    ) : (
                                      <span
                                        className={`w-5 h-5 rounded-full border flex items-center justify-center text-[9px] font-bold shrink-0 ${getAvatarTone(pic.nik)}`}
                                      >
                                        {pic.name.slice(0, 2)}
                                      </span>
                                    )}
                                    <span className="truncate font-medium text-[var(--text-main)]">
                                      {picLabel}
                                    </span>
                                  </span>
                                ) : (
                                  <span className="truncate text-[var(--text-subtle)]">
                                    Belum ada PIC
                                  </span>
                                )}
                                {t.date_str && (
                                  <span className="font-mono text-[10px] text-[var(--text-subtle)] shrink-0">
                                    {t.date_str}
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-1">
                                {t.status === "SUBMITTED" && (
                                  <>
                                    <Link
                                      href={`/dto/tickets/${t.ticket_id}`}
                                      className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-[11px] font-semibold text-[var(--text-main)] hover:border-[var(--accent)]"
                                    >
                                      Lihat
                                    </Link>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setVerifyState({ open: true, mode: "WORK", ticket: t })
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-[11px] font-semibold hover:brightness-110"
                                    >
                                      Verifikasi <ArrowRight className="w-3 h-3" />
                                    </button>
                                  </>
                                )}
                                {t.status === "ON_HOLD" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setVerifyState({ open: true, mode: "WORK", ticket: t })
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-[11px] font-semibold hover:brightness-110"
                                  >
                                    Lanjutkan <ArrowRight className="w-3 h-3" />
                                  </button>
                                )}
                                {t.status === "REJECTED" && (
                                  <Link
                                    href={`/dto/tickets/${t.ticket_id}`}
                                    className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-[11px] font-semibold text-[var(--text-main)] hover:border-[var(--accent)]"
                                  >
                                    Lihat
                                  </Link>
                                )}
                                {(t.status === "IN_PROGRESS" || t.status === "REVISION") && (
                                  <Link
                                    href={`/dto/tickets/${t.ticket_id}?action=submit-uat`}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-[11px] font-semibold text-[var(--text-main)] hover:border-[var(--accent)]"
                                  >
                                    Kirim UAT
                                  </Link>
                                )}
                                {t.status === "UAT_REVIEW" && (
                                  <button
                                    type="button"
                                    onClick={() => copyUat(t)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-[11px] font-semibold hover:brightness-110"
                                  >
                                    {copiedId === t.ticket_id ? (
                                      <Check className="w-3 h-3" />
                                    ) : (
                                      <Copy className="w-3 h-3" />
                                    )}
                                    {copiedId === t.ticket_id ? "Tersalin" : "Link UAT"}
                                  </button>
                                )}
                                {t.status === "DONE" && recapLoaded && (
                                  recappedTicketIds.has(t.ticket_id) ? (
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[var(--st-done-bg)] border border-[var(--st-done-border)] text-[var(--st-done-text)] text-[10px] font-semibold whitespace-nowrap">
                                      <Check className="w-2.5 h-2.5 shrink-0" />
                                      Direkap
                                    </span>
                                  ) : (
                                    <Link
                                      href="/dto/recap?unrecapped=1"
                                      className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[var(--st-hold-bg)] border border-[var(--st-hold-border)] text-[var(--st-hold-text)] text-[10px] font-semibold whitespace-nowrap hover:brightness-95"
                                    >
                                      Belum direkap
                                    </Link>
                                  )
                                )}
                                {(priority || neededDate) && (
                                  <div className="ml-auto inline-flex items-center gap-1 shrink-0">
                                    {priority && (
                                      <span
                                        title="Prioritas"
                                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border whitespace-nowrap ${
                                          priority === "Tinggi"
                                            ? "bg-[var(--st-rev-bg)] border-[var(--st-rev-border)] text-[var(--st-rev-text)]"
                                            : priority === "Sedang"
                                              ? "bg-[var(--st-hold-bg)] border-[var(--st-hold-border)] text-[var(--st-hold-text)]"
                                              : "bg-[var(--bg-surface-2)] border-[var(--border-subtle)] text-[var(--text-muted)]"
                                        }`}
                                      >
                                        {priority}
                                      </span>
                                    )}
                                    {neededDate && (
                                      <span
                                        title="Tanggal tenggat"
                                        className="inline-flex items-center gap-0.5 text-[10px] font-mono text-[var(--text-muted)] shrink-0 whitespace-nowrap"
                                      >
                                        <Calendar className="w-2.5 h-2.5 text-[var(--accent-bright)] shrink-0" />
                                        {neededDate}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
        ) : (
          /* LIST VIEW (ClickUp-style) */
          <div className="space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div role="tablist" aria-label="Filter status list" className="flex flex-wrap gap-1.5">
                {(
                  [
                    { key: "ALL", label: "Semua" },
                    ...LIST_GROUPS.map((g) => ({ key: g.key, label: g.title })),
                  ] as Array<{ key: "ALL" | TicketStatus; label: string }>
                ).map((tab) => {
                  const active = statusFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setStatusFilter(tab.key)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                        active
                          ? "bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]"
                          : "bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-main)]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              {LIST_GROUPS.filter((g) => statusFilter === "ALL" || statusFilter === g.key).map(
                (grp) => {
                  const items = visibleTickets.filter((t) => t.status === grp.key);
                  if (statusFilter === "ALL" && items.length === 0) return null;
                  const collapsed = Boolean(collapsedGroups[grp.key]);
                  return (
                    <section
                      key={grp.key}
                      className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => toggleGroup(grp.key)}
                        className={`w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left transition hover:brightness-[0.98] ${
                          collapsed ? "" : "border-b"
                        } ${grp.headerClass}`}
                      >
                        <div className="flex items-center gap-2">
                          {collapsed ? (
                            <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
                          )}
                          <span className={`w-2.5 h-2.5 rounded-full ${grp.dotClass}`} />
                          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-main)]">
                            {grp.title}
                          </h2>
                          <span
                            className={`px-2 py-0.5 rounded-full border text-[11px] font-mono font-bold ${grp.badgeClass}`}
                          >
                            {items.length}
                          </span>
                        </div>
                      </button>

                      {!collapsed &&
                        (items.length === 0 ? (
                          <p className="p-4 text-xs text-[var(--text-muted)]">
                            Tidak ada tiket pada status {STATUS_LABELS[grp.key]}.
                          </p>
                        ) : (
                          <div className="divide-y divide-[var(--border-subtle)]">
                            {items.map((t) => {
                              const pic = users.find((u) => u.nik === t.executor_nik);
                              const category = getTaskCategory(t);
                              return (
                                <div
                                  key={t.ticket_id}
                                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--bg-surface-2)]/60 transition"
                                >
                                  <div className="min-w-0 flex-1 space-y-1">
                                    <div className="flex flex-wrap items-center gap-1">
                                      <span className="font-mono text-[11px] font-bold text-[var(--text-muted)]">
                                        {t.ticket_id}
                                      </span>
                                      <span className="px-2 py-0.5 rounded-md bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[10px] font-semibold text-[var(--accent-bright)]">
                                        {t.unit}
                                      </span>
                                      {category && (
                                        <span
                                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                            category === "SPRINT"
                                              ? "bg-[var(--st-prog-bg)] text-[var(--st-prog-text)]"
                                              : "bg-[var(--sec-violet-soft)] text-[var(--sec-violet-text)]"
                                          }`}
                                        >
                                          {category}
                                        </span>
                                      )}
                                      <Link
                                        href={`/dto/tickets/${t.ticket_id}`}
                                        className="text-sm font-semibold text-[var(--text-main)] hover:text-[var(--accent-bright)] truncate"
                                      >
                                        {t.title}
                                      </Link>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
                                      <span>Pemohon: {t.requester_name || "-"}</span>
                                      <span>•</span>
                                      <span>PIC: {pic?.name || t.executor_nik || "Belum ada"}</span>
                                      {t.date_str && (
                                        <>
                                          <span>•</span>
                                          <span>{t.date_str}</span>
                                        </>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                    {t.status === "SUBMITTED" && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setVerifyState({ open: true, mode: "WORK", ticket: t })
                                          }
                                          className="px-2.5 py-1 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-[11px] font-semibold hover:brightness-110"
                                        >
                                          Kerjakan
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setVerifyState({ open: true, mode: "HOLD", ticket: t })
                                          }
                                          className="px-2.5 py-1 rounded-lg bg-[var(--st-hold-bg)] border border-[var(--st-hold-border)] text-[var(--st-hold-text)] text-[11px] font-semibold hover:brightness-95"
                                        >
                                          Tunda
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setVerifyState({ open: true, mode: "REJECT", ticket: t })
                                          }
                                          className="px-2.5 py-1 rounded-lg bg-[var(--st-rej-bg)] border border-[var(--st-rej-border)] text-[var(--st-rej-text)] text-[11px] font-semibold hover:brightness-95"
                                        >
                                          Tolak
                                        </button>
                                      </>
                                    )}
                                    {t.status === "ON_HOLD" && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setVerifyState({ open: true, mode: "WORK", ticket: t })
                                        }
                                        className="px-2.5 py-1 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-[11px] font-semibold hover:brightness-110"
                                      >
                                        Lanjutkan
                                      </button>
                                    )}
                                    {t.status === "DONE" && recapLoaded && (
                                      recappedTicketIds.has(t.ticket_id) ? (
                                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--st-done-bg)] border border-[var(--st-done-border)] text-[var(--st-done-text)] text-[11px] font-semibold">
                                          <Check className="w-3 h-3" />
                                          Direkap
                                        </span>
                                      ) : (
                                        <Link
                                          href="/dto/recap?unrecapped=1"
                                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--st-hold-bg)] border border-[var(--st-hold-border)] text-[var(--st-hold-text)] text-[11px] font-semibold hover:brightness-95"
                                        >
                                          Belum direkap
                                        </Link>
                                      )
                                    )}
                                    <Link
                                      href={`/dto/tickets/${t.ticket_id}`}
                                      className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-main)] hover:border-[var(--accent)]"
                                    >
                                      Buka
                                    </Link>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ))}
                    </section>
                  );
                }
              )}
              {visibleTickets.length === 0 && (
                <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-8 text-center text-sm text-[var(--text-muted)]">
                  Tidak ada tiket yang cocok dengan filter saat ini.
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <VerifyTicketModal
        open={verifyState.open}
        mode={verifyState.mode}
        ticket={verifyState.ticket}
        users={users}
        currentUserNik={user.nik}
        onClose={() => setVerifyState((prev) => ({ ...prev, open: false }))}
        onDone={reload}
      />

      <AddToRecapConfirmModal
        open={Boolean(recapConfirmTicket)}
        ticketId={recapConfirmTicket?.ticket_id ?? ""}
        ticketTitle={recapConfirmTicket?.title ?? ""}
        onLater={() => setRecapConfirmTicket(null)}
        onConfirm={() => {
          const target = recapConfirmTicket;
          setRecapConfirmTicket(null);
          if (target) {
            void openRecapModalForTicket(target);
          }
        }}
      />

      <RecapFormModal
        open={recapModalOpen}
        onClose={() => setRecapModalOpen(false)}
        formState={recapFormState}
        setFormState={setRecapFormState}
        onSubmit={handleSaveRecapModal}
        saving={savingRecap}
        formError={recapFormError}
        masterOptions={masterOptions}
        users={users}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-medium text-[var(--text-main)] shadow-lg"
        >
          {toast}
        </div>
      )}
    </DtoShell>
  );
}
