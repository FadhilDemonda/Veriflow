"use client";

import { useState } from "react";
import Link from "next/link";
import { Calendar, ChevronDown, ChevronRight, Search } from "lucide-react";
import { DtoShell } from "@/components/DtoShell";
import { VerifyTicketModal, type VerifyMode } from "@/components/VerifyTicketModal";
import { useDtoWorkspace } from "@/lib/use-dto-workspace";
import { getCurrentMonthKey, isTicketInMonth } from "@/lib/date-filter";
import { getTaskCategory, STATUS_LABELS } from "@/lib/workflow";
import type { TicketStatus, TicketSummary } from "@/types/domain";

type BacklogStatus = "SUBMITTED" | "ON_HOLD" | "REJECTED";

const BACKLOG_GROUPS: Array<{
  key: BacklogStatus;
  title: string;
  dotClass: string;
  headerClass: string;
  badgeClass: string;
  cardClass: string;
}> = [
  {
    key: "SUBMITTED",
    title: "Perlu Verifikasi",
    dotClass: "bg-[var(--kb-req-dot)]",
    headerClass: "bg-[var(--kb-req-bg)] border-[var(--kb-req-border)]",
    badgeClass: "bg-[var(--bg-surface)]/80 border-[var(--kb-req-border)] text-[var(--text-main)]",
    cardClass: "t-verif-pink",
  },
  {
    key: "ON_HOLD",
    title: "Ditunda",
    dotClass: "bg-[var(--st-hold-dot)]",
    headerClass: "bg-[var(--st-hold-bg)] border-[var(--st-hold-border)]",
    badgeClass: "bg-[var(--bg-surface)]/80 border-[var(--st-hold-border)] text-[var(--st-hold-text)]",
    cardClass: "t-backlog-hold",
  },
  {
    key: "REJECTED",
    title: "Ditolak",
    dotClass: "bg-[var(--st-rej-dot)]",
    headerClass: "bg-[var(--st-rej-bg)] border-[var(--st-rej-border)]",
    badgeClass: "bg-[var(--bg-surface)]/80 border-[var(--st-rej-border)] text-[var(--st-rej-text)]",
    cardClass: "t-backlog-rej",
  },
];

export default function DtoVerifikasiPage() {
  const { loading, error: workspaceError, user, users, tickets, reload } = useDtoWorkspace();
  const [statusTab, setStatusTab] = useState<BacklogStatus | "ALL">("SUBMITTED");
  const [monthFilter, setMonthFilter] = useState<string>("");
  const [query, setQuery] = useState("");
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [verifyState, setVerifyState] = useState<{
    open: boolean;
    mode: VerifyMode;
    ticket: TicketSummary | null;
  }>({ open: false, mode: "WORK", ticket: null });

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[var(--text-muted)]">
        Memuat Verifikasi &amp; Backlog...
      </div>
    );
  }

  const q = query.trim().toLowerCase();
  const backlogTickets = tickets.filter((t) => {
    if (t.status !== "SUBMITTED" && t.status !== "ON_HOLD" && t.status !== "REJECTED") {
      return false;
    }
    if (!isTicketInMonth(t, monthFilter)) return false;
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

  const countByStatus: Record<BacklogStatus, number> = {
    SUBMITTED: backlogTickets.filter((t) => t.status === "SUBMITTED").length,
    ON_HOLD: backlogTickets.filter((t) => t.status === "ON_HOLD").length,
    REJECTED: backlogTickets.filter((t) => t.status === "REJECTED").length,
  };

  function toggleGroup(key: string) {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  const tabs: Array<{ key: BacklogStatus | "ALL"; label: string; count: number }> = [
    { key: "SUBMITTED", label: "Perlu Verifikasi", count: countByStatus.SUBMITTED },
    { key: "ON_HOLD", label: "Ditunda", count: countByStatus.ON_HOLD },
    { key: "REJECTED", label: "Ditolak", count: countByStatus.REJECTED },
    { key: "ALL", label: "Semua Backlog", count: backlogTickets.length },
  ];

  const visibleGroups = BACKLOG_GROUPS.filter(
    (g) => statusTab === "ALL" || statusTab === g.key
  );

  return (
    <DtoShell user={user} tickets={tickets} breadcrumb="Verifikasi & Backlog">
      <div className="space-y-5">
        {workspaceError ? (
          <div className="rounded-xl bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] p-4 text-sm text-[var(--st-rev-text)]">
            {workspaceError}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-main)]">Verifikasi &amp; Backlog</h1>
            <p className="text-sm text-[var(--text-muted)] mt-0.5">
              Tinjau request masuk, tentukan PIC &amp; kategori untuk dikerjakan, atau kelola backlog ditunda dan ditolak.
            </p>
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

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div role="tablist" aria-label="Filter status backlog" className="flex flex-wrap gap-1.5">
            {tabs.map((tab) => {
              const active = statusTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusTab(tab.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                    active
                      ? "bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]"
                      : "bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-main)]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono text-[11px] opacity-85">({tab.count})</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-64">
            <Search className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Cari tiket backlog"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari judul, unit, kode..."
              className="w-full rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] pl-8 pr-3 py-2 text-xs text-[var(--text-main)] placeholder:text-[var(--text-subtle)]"
            />
          </div>
        </div>

        <div className="space-y-5">
          {visibleGroups.map((grp) => {
            const items = backlogTickets.filter((t) => t.status === grp.key);
            if (statusTab === "ALL" && items.length === 0) return null;
            const collapsed = Boolean(collapsedGroups[grp.key]);
            return (
              <section key={grp.key} className="space-y-3.5">
                <button
                  type="button"
                  onClick={() => toggleGroup(grp.key)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-left transition hover:brightness-[0.98] ${grp.headerClass}`}
                >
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
                </button>

                {!collapsed &&
                  (items.length === 0 ? (
                    <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 text-xs text-[var(--text-muted)]">
                      Tidak ada tiket pada status {STATUS_LABELS[grp.key as TicketStatus]}.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                      {items.map((t) => {
                        const pic = users.find((u) => u.nik === t.executor_nik);
                        const category = getTaskCategory(t);
                        return (
                          <article
                            key={t.ticket_id}
                            className={`ticket-card p-[18px] cursor-pointer ${grp.cardClass}`}
                          >
                            <div className="space-y-2.5 pb-4">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="text-[11px] font-mono font-semibold text-[var(--text-muted)] shrink-0">
                                    {t.ticket_id}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-md bg-[var(--bg-surface)]/85 border border-[var(--border-subtle)] text-[10px] font-semibold text-[var(--accent-bright)] truncate">
                                    {t.unit}
                                  </span>
                                  {category && (
                                    <span
                                      className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${
                                        category === "SPRINT"
                                          ? "bg-[var(--st-prog-bg)] border-[var(--st-prog-border)] text-[var(--st-prog-text)]"
                                          : "bg-[var(--sec-violet-soft)] border-[var(--sec-violet-border)] text-[var(--sec-violet-text)]"
                                      }`}
                                    >
                                      {category}
                                    </span>
                                  )}
                                </div>
                                {t.date_str && (
                                  <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                                    {t.date_str}
                                  </span>
                                )}
                              </div>

                              <h3 className="text-sm font-bold text-[var(--text-main)] leading-snug">
                                <Link
                                  href={`/dto/tickets/${t.ticket_id}`}
                                  className="hover:text-[var(--accent-bright)] transition-colors line-clamp-2 after:absolute after:inset-0"
                                >
                                  {t.title}
                                </Link>
                              </h3>
                            </div>

                            <div className="ticket-perforation space-y-3">
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
                                <span className="truncate">
                                  Pemohon:{" "}
                                  <strong className="font-semibold text-[var(--text-main)]">
                                    {t.requester_name || "-"}
                                  </strong>
                                </span>
                                <span aria-hidden="true">•</span>
                                <span className="truncate">
                                  PIC:{" "}
                                  <strong className="font-semibold text-[var(--text-main)]">
                                    {pic?.name || t.executor_nik || "Belum ada"}
                                  </strong>
                                </span>
                              </div>

                              <div className="relative z-10 flex flex-wrap items-center gap-1.5">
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
                                <Link
                                  href={`/dto/tickets/${t.ticket_id}`}
                                  className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface)]/85 border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-main)] hover:border-[var(--accent)]"
                                >
                                  Buka
                                </Link>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ))}
              </section>
            );
          })}

          {statusTab === "ALL" && backlogTickets.length === 0 && (
            <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-8 text-center text-sm text-[var(--text-muted)]">
              Tidak ada tiket backlog yang cocok dengan filter saat ini.
            </div>
          )}
        </div>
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
    </DtoShell>
  );
}
