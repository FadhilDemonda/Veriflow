"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Inbox,
  PauseCircle,
  XCircle,
} from "lucide-react";
import { DtoShell } from "@/components/DtoShell";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { useDtoWorkspace } from "@/lib/use-dto-workspace";
import { getCurrentMonthRange, isTicketInDateRange, type DateRange } from "@/lib/date-filter";
import { getTaskCategory, STATUS_LABELS } from "@/lib/workflow";
import { getAvatarTone } from "@/lib/ui-colors";
import type { RecapEntry, TaskCategory, TicketStatus, TicketSummary } from "@/types/domain";

const STATUS_BADGE_CLASSES: Record<TicketStatus, string> = {
  SUBMITTED: "bg-[var(--st-req-bg)] border-[var(--st-req-border)] text-[var(--st-req-text)]",
  IN_PROGRESS: "bg-[var(--st-prog-bg)] border-[var(--st-prog-border)] text-[var(--st-prog-text)]",
  UAT_REVIEW: "bg-[var(--st-uat-bg)] border-[var(--st-uat-border)] text-[var(--st-uat-text)]",
  REVISION: "bg-[var(--st-rev-bg)] border-[var(--st-rev-border)] text-[var(--st-rev-text)]",
  DONE: "bg-[var(--st-done-bg)] border-[var(--st-done-border)] text-[var(--st-done-text)]",
  ON_HOLD: "bg-[var(--st-hold-bg)] border-[var(--st-hold-border)] text-[var(--st-hold-text)]",
  REJECTED: "bg-[var(--st-rej-bg)] border-[var(--st-rej-border)] text-[var(--st-rej-text)]",
};

const UNFINISHED_STATUSES = new Set<TicketStatus>(["IN_PROGRESS", "UAT_REVIEW", "REVISION"]);

function WorkloadDonut({
  done,
  unfinished,
  size = 76,
}: {
  done: number;
  unfinished: number;
  size?: number;
}) {
  const total = done + unfinished;
  const strokeWidth = 9;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const doneLen = total > 0 ? (done / total) * circumference : 0;
  const unfinishedLen = total > 0 ? (unfinished / total) * circumference : 0;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--bg-surface-2)"
          strokeWidth={strokeWidth}
        />
        {total > 0 && unfinished > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--st-prog-dot)"
            strokeWidth={strokeWidth}
            strokeDasharray={`${unfinishedLen} ${circumference}`}
            strokeDashoffset={0}
            strokeLinecap="butt"
          />
        )}
        {total > 0 && done > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--st-done-dot)"
            strokeWidth={strokeWidth}
            strokeDasharray={`${doneLen} ${circumference}`}
            strokeDashoffset={-unfinishedLen}
            strokeLinecap="butt"
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="text-base font-extrabold text-[var(--text-main)] tabular-nums">
          {total}
        </span>
        <span className="text-[9px] font-medium text-[var(--text-muted)] mt-0.5">task</span>
      </div>
    </div>
  );
}

export default function DtoWorkloadPage() {
  const { loading, error, user, users, tickets } = useDtoWorkspace();
  const [sourceMode, setSourceMode] = useState<"REQUEST" | "RECAP">("REQUEST");
  const [recapEntries, setRecapEntries] = useState<RecapEntry[]>([]);
  const [dateRange, setDateRange] = useState<DateRange>(() => getCurrentMonthRange());
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | TaskCategory>("ALL");
  const [selectedNik, setSelectedNik] = useState<string>("");
  const [detailTab, setDetailTab] = useState<"UNFINISHED" | "DONE">("UNFINISHED");

  useEffect(() => {
    let active = true;
    fetch("/api/dto/recap", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.entries)) {
          setRecapEntries(data.entries);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (!isTicketInDateRange(t, dateRange)) return false;
      if (categoryFilter !== "ALL" && getTaskCategory(t) !== categoryFilter) return false;
      return true;
    });
  }, [tickets, dateRange, categoryFilter]);

  const filteredRecaps = useMemo(() => {
    return recapEntries.filter((e) => isTicketInDateRange(e, dateRange));
  }, [recapEntries, dateRange]);

  const activeUsers = useMemo(
    () => users.filter((u) => u.is_active),
    [users]
  );

  const effectiveSelectedNik = useMemo(() => {
    if (selectedNik && activeUsers.some((u) => u.nik === selectedNik)) return selectedNik;
    if (user && activeUsers.some((u) => u.nik === user.nik)) return user.nik;
    return activeUsers[0]?.nik ?? "";
  }, [selectedNik, activeUsers, user]);

  const queueCounts = useMemo(() => {
    let submitted = 0;
    let onHold = 0;
    let rejected = 0;
    let unfinished = 0;
    let done = 0;

    for (const t of filteredTickets) {
      if (t.status === "SUBMITTED") submitted += 1;
      else if (t.status === "ON_HOLD") onHold += 1;
      else if (t.status === "REJECTED") rejected += 1;
      else if (UNFINISHED_STATUSES.has(t.status)) unfinished += 1;
      else if (t.status === "DONE") done += 1;
    }
    return { submitted, onHold, rejected, unfinished, done };
  }, [filteredTickets]);

  const workloadByUser = useMemo(() => {
    if (sourceMode === "RECAP") {
      return activeUsers.map((u) => {
        const userRecaps = filteredRecaps.filter((e) => e.executor_nik === u.nik);
        return {
          user: u,
          unfinishedItems: [] as TicketSummary[],
          doneItems: [] as TicketSummary[],
          recapItems: userRecaps,
          inProgress: 0,
          uatReview: 0,
          revision: 0,
          doneCount: userRecaps.length,
          unfinishedCount: 0,
          total: userRecaps.length,
        };
      });
    }

    return activeUsers.map((u) => {
      const userTickets = filteredTickets.filter((t) => t.executor_nik === u.nik);
      const unfinishedItems: TicketSummary[] = [];
      const doneItems: TicketSummary[] = [];
      let inProgress = 0;
      let uatReview = 0;
      let revision = 0;

      for (const t of userTickets) {
        if (UNFINISHED_STATUSES.has(t.status)) {
          unfinishedItems.push(t);
          if (t.status === "IN_PROGRESS") inProgress += 1;
          else if (t.status === "UAT_REVIEW") uatReview += 1;
          else if (t.status === "REVISION") revision += 1;
        } else if (t.status === "DONE") {
          doneItems.push(t);
        }
      }

      return {
        user: u,
        unfinishedItems,
        doneItems,
        recapItems: [] as RecapEntry[],
        inProgress,
        uatReview,
        revision,
        doneCount: doneItems.length,
        unfinishedCount: unfinishedItems.length,
        total: unfinishedItems.length + doneItems.length,
      };
    });
  }, [sourceMode, activeUsers, filteredTickets, filteredRecaps]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[var(--text-muted)]">
        Memuat Workload Tim DTO...
      </div>
    );
  }

  const selectedWorkload = workloadByUser.find((w) => w.user.nik === effectiveSelectedNik);
  const maxUserTotal = Math.max(1, ...workloadByUser.map((w) => w.total));
  const detailItems = selectedWorkload
    ? detailTab === "UNFINISHED"
      ? selectedWorkload.unfinishedItems
      : selectedWorkload.doneItems
    : [];

  return (
    <DtoShell user={user} tickets={tickets} breadcrumb="Workload">
      <div className="space-y-6">
        {error && (
          <div className="rounded-xl bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] p-4 text-sm text-[var(--st-rev-text)]">
            {error}
          </div>
        )}

        {/* Header & Filter */}
        <section className="space-y-3">
          <h1 className="text-2xl font-bold text-[var(--text-main)]">Workload Tim DTO</h1>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Sumber data workload"
                className="inline-flex rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-1"
              >
                {(
                  [
                    { key: "REQUEST", label: "By Request" },
                    { key: "RECAP", label: "By Rekapan" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setSourceMode(tab.key);
                      if (tab.key === "RECAP") setDetailTab("DONE");
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      sourceMode === tab.key
                        ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {sourceMode === "REQUEST" && (
                <div
                  role="group"
                  aria-label="Filter kategori task"
                  className="inline-flex rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-1"
                >
                  {(
                    [
                      { key: "ALL", label: "Semua" },
                      { key: "SPRINT", label: "Sprint" },
                      { key: "PROJEK", label: "Projek" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setCategoryFilter(tab.key)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                        categoryFilter === tab.key
                          ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                          : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <DateRangeFilter value={dateRange} onChange={setDateRange} />
          </div>
        </section>

        {/* Card Ringkasan Terpisah: Status Request Non-Workload + Total Workload */}
        <section
          className={`grid gap-3 ${
            sourceMode === "RECAP"
              ? "grid-cols-1 sm:grid-cols-2"
              : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
          }`}
        >
          {(sourceMode === "RECAP"
            ? [
                {
                  label: "Jumlah Rekapan",
                  val: filteredRecaps.length,
                  icon: Inbox,
                  iconWrap:
                    "bg-[var(--st-req-bg)] text-[var(--st-req-text)] border border-[var(--st-req-border)]",
                },
                {
                  label: "Selesai (Tim)",
                  val: filteredRecaps.length,
                  icon: CheckCircle2,
                  iconWrap:
                    "bg-[var(--st-done-bg)] text-[var(--st-done-text)] border border-[var(--st-done-border)]",
                },
              ]
            : [
                {
                  label: "Jumlah Request",
                  val: filteredTickets.length,
                  icon: Inbox,
                  iconWrap:
                    "bg-[var(--st-req-bg)] text-[var(--st-req-text)] border border-[var(--st-req-border)]",
                },
                {
                  label: "Ditunda",
                  val: queueCounts.onHold,
                  icon: PauseCircle,
                  iconWrap:
                    "bg-[var(--st-hold-bg)] text-[var(--st-hold-text)] border border-[var(--st-hold-border)]",
                },
                {
                  label: "Ditolak",
                  val: queueCounts.rejected,
                  icon: XCircle,
                  iconWrap:
                    "bg-[var(--st-rej-bg)] text-[var(--st-rej-text)] border border-[var(--st-rej-border)]",
                },
                {
                  label: "Belum Selesai (Tim)",
                  val: queueCounts.unfinished,
                  icon: Clock,
                  iconWrap:
                    "bg-[var(--st-prog-bg)] text-[var(--st-prog-text)] border border-[var(--st-prog-border)]",
                },
                {
                  label: "Selesai (Tim)",
                  val: queueCounts.done,
                  icon: CheckCircle2,
                  iconWrap:
                    "bg-[var(--st-done-bg)] text-[var(--st-done-text)] border border-[var(--st-done-border)]",
                },
              ]
          ).map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 shadow-sm"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-[var(--text-muted)] truncate">
                    {card.label}
                  </p>
                  <p className="text-2xl font-bold text-[var(--text-main)] mt-1">{card.val}</p>
                </div>
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${card.iconWrap}`}
                >
                  <Icon className="w-4 h-4" />
                </span>
              </div>
            );
          })}
        </section>

        {/* Bar Chart Perbandingan per User */}
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[var(--text-main)]">
                Perbandingan Workload per Anggota
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Perbandingan jumlah task Belum Selesai dan Selesai antar anggota tim.
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[var(--st-prog-dot)]" />
                Belum Selesai
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[var(--st-done-dot)]" />
                Selesai
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            {workloadByUser.map((w) => {
              const unfinishedPct = (w.unfinishedCount / maxUserTotal) * 100;
              const donePctBar = (w.doneCount / maxUserTotal) * 100;
              const selected = w.user.nik === effectiveSelectedNik;

              return (
                <button
                  key={w.user.nik}
                  type="button"
                  onClick={() => setSelectedNik(w.user.nik)}
                  className={`w-full flex items-center gap-3 rounded-xl px-2.5 py-1.5 text-left transition-colors ${
                    selected
                      ? "bg-[var(--bg-surface-2)] ring-1 ring-[var(--accent)]/40"
                      : "hover:bg-[var(--bg-surface-2)]/60"
                  }`}
                >
                  <span className="w-24 sm:w-32 text-xs font-semibold text-[var(--text-main)] truncate shrink-0">
                    {w.user.name}
                  </span>
                  <div className="flex-1 h-5 rounded-lg bg-[var(--bg-surface-2)] overflow-hidden flex">
                    {w.unfinishedCount > 0 && (
                      <div
                        title={`Belum Selesai: ${w.unfinishedCount}`}
                        className="h-full bg-[var(--st-prog-dot)] transition-all"
                        style={{ width: `${unfinishedPct}%` }}
                      />
                    )}
                    {w.doneCount > 0 && (
                      <div
                        title={`Selesai: ${w.doneCount}`}
                        className="h-full bg-[var(--st-done-dot)] transition-all"
                        style={{ width: `${donePctBar}%` }}
                      />
                    )}
                  </div>
                  <span className="w-24 text-right text-[11px] font-mono text-[var(--text-muted)] shrink-0 tabular-nums">
                    <strong className="text-[var(--st-prog-text)]">
                      {w.unfinishedCount}
                    </strong>{" "}
                    /{" "}
                    <strong className="text-[var(--st-done-text)]">{w.doneCount}</strong>{" "}
                    <span className="text-[var(--text-subtle)]">({w.total})</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Grid Kartu Workload per User */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-[var(--text-main)]">
            Ringkasan Workload per Anggota ({workloadByUser.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {workloadByUser.map((w) => {
              const selected = w.user.nik === effectiveSelectedNik;
              const donePct = w.total > 0 ? Math.round((w.doneCount / w.total) * 100) : 0;

              return (
                <button
                  key={w.user.nik}
                  type="button"
                  onClick={() => setSelectedNik(w.user.nik)}
                  className={`text-left rounded-2xl border p-4 space-y-3 transition-all ${
                    selected
                      ? "bg-[var(--bg-surface)] border-[var(--accent)] ring-2 ring-[var(--accent)]/20 shadow-md"
                      : "bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {w.user.avatar_url ? (
                        <img
                          src={w.user.avatar_url}
                          alt={w.user.name}
                          className="w-9 h-9 rounded-full object-cover border border-[var(--border-subtle)] shrink-0"
                        />
                      ) : (
                        <span
                          className={`w-9 h-9 rounded-full border flex items-center justify-center text-xs font-bold shrink-0 ${getAvatarTone(
                            w.user.nik
                          )}`}
                        >
                          {w.user.name.slice(0, 2)}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[var(--text-main)] truncate">
                          {w.user.name}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {w.user.focus || w.user.full_name}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-[var(--text-subtle)] shrink-0">
                      {w.total} task
                    </span>
                  </div>

                  {/* Donut Pie Chart + Highlight Jumlah Task */}
                  <div className="flex items-center gap-3.5">
                    <WorkloadDonut
                      done={w.doneCount}
                      unfinished={w.unfinishedCount}
                    />
                    <div className="flex-1 grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-[var(--st-prog-bg)] border border-[var(--st-prog-border)] px-3 py-2">
                        <p className="text-[10px] font-medium text-[var(--st-prog-text)]">
                          Belum Selesai
                        </p>
                        <p className="text-xl font-extrabold text-[var(--st-prog-text)] leading-tight mt-0.5 tabular-nums">
                          {w.unfinishedCount}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[var(--st-done-bg)] border border-[var(--st-done-border)] px-3 py-2">
                        <p className="text-[10px] font-medium text-[var(--st-done-text)]">Selesai</p>
                        <p className="text-xl font-extrabold text-[var(--st-done-text)] leading-tight mt-0.5 tabular-nums">
                          {w.doneCount}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Breakdown */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]">
                    {sourceMode === "RECAP" ? (
                      <span>Sumber: Rekapan DTO</span>
                    ) : (
                      <span>
                        Dikerjakan: <strong>{w.inProgress}</strong> • UAT:{" "}
                        <strong>{w.uatReview}</strong> • Revisi:{" "}
                        <strong>{w.revision}</strong>
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded-full border font-mono text-[11px] font-bold ${
                        w.total === 0
                          ? "bg-[var(--bg-surface-2)] border-[var(--border-subtle)] text-[var(--text-muted)]"
                          : donePct >= 70
                            ? "bg-[var(--st-done-bg)] border-[var(--st-done-border)] text-[var(--st-done-text)]"
                            : donePct >= 40
                              ? "bg-[var(--st-hold-bg)] border-[var(--st-hold-border)] text-[var(--st-hold-text)]"
                              : "bg-[var(--st-rev-bg)] border-[var(--st-rev-border)] text-[var(--st-rev-text)]"
                      }`}
                    >
                      {donePct}% selesai
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Detail Workload User Terpilih */}
        {selectedWorkload && (
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-4 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[var(--border-subtle)] pb-3.5">
              <div>
                <h2 className="text-base font-bold text-[var(--text-main)]">
                  Detail Workload: {selectedWorkload.user.full_name} ({selectedWorkload.user.name})
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Klik salah satu item untuk membuka detail tiket.
                </p>
              </div>

              {sourceMode === "REQUEST" && (
                <div className="inline-flex rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] p-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setDetailTab("UNFINISHED")}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      detailTab === "UNFINISHED"
                        ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                    }`}
                  >
                    Belum Selesai ({selectedWorkload.unfinishedItems.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailTab("DONE")}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      detailTab === "DONE"
                        ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                    }`}
                  >
                    Selesai ({selectedWorkload.doneItems.length})
                  </button>
                </div>
              )}
            </div>

            {sourceMode === "RECAP" ? (
              selectedWorkload.recapItems.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-muted)]">
                  Belum ada catatan Rekapan DTO pada rentang tanggal ini.
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {selectedWorkload.recapItems.map((entry) => (
                    <Link
                      key={entry.recap_id}
                      href={
                        entry.source_ticket_id
                          ? `/dto/tickets/${entry.source_ticket_id}`
                          : "/dto/recap"
                      }
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3 px-2 rounded-xl hover:bg-[var(--bg-surface-2)] transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="font-mono font-bold text-[var(--accent-bright)]">
                            {entry.source_ticket_id || entry.recap_id}
                          </span>
                          {entry.work_type && (
                            <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[10px] font-semibold text-[var(--text-muted)]">
                              {entry.work_type}
                            </span>
                          )}
                          {entry.platform && (
                            <span className="px-1.5 py-0.5 rounded bg-[var(--st-done-bg)] border border-[var(--st-done-border)] text-[var(--st-done-text)] text-[10px] font-semibold">
                              {entry.platform}
                            </span>
                          )}
                          {entry.unit && (
                            <span className="text-[var(--text-muted)] truncate">{entry.unit}</span>
                          )}
                        </div>
                        <p className="text-sm font-semibold text-[var(--text-main)] truncate">
                          {entry.title || "(Tanpa judul)"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-[11px] font-mono text-[var(--text-muted)]">
                        {entry.period_month && <span>{entry.period_month}</span>}
                        {entry.date_str && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-[var(--accent-bright)]" />
                            {entry.date_str}
                          </span>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              )
            ) : detailItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-muted)]">
                Tidak ada task pada kategori{" "}
                <strong>{detailTab === "UNFINISHED" ? "Belum Selesai" : "Selesai"}</strong> di
                rentang tanggal ini.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {detailItems.map((t) => {
                  const cat = getTaskCategory(t);
                  const priority = String(t.form_payload?.priority ?? "").trim();
                  const neededDate = String(t.form_payload?.needed_date ?? "").trim();
                  return (
                    <Link
                      key={t.ticket_id}
                      href={`/dto/tickets/${t.ticket_id}`}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3 px-2 rounded-xl hover:bg-[var(--bg-surface-2)] transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="font-mono font-bold text-[var(--accent-bright)]">
                            {t.ticket_id}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[10px] font-semibold text-[var(--text-muted)]">
                            {cat}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${STATUS_BADGE_CLASSES[t.status]}`}
                          >
                            {STATUS_LABELS[t.status]}
                          </span>
                          {t.revision_count > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-[var(--st-hold-bg)] border border-[var(--st-hold-border)] text-[var(--st-hold-text)] text-[10px] font-semibold">
                              Maintenance {t.revision_count}x
                            </span>
                          )}
                          <span className="text-[var(--text-muted)] truncate">{t.unit}</span>
                        </div>
                        <p className="text-sm font-semibold text-[var(--text-main)] truncate">
                          {t.title}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 text-[11px]">
                        {priority && (
                          <span
                            className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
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
                          <span className="inline-flex items-center gap-1 font-mono text-[var(--text-muted)]">
                            <Calendar className="w-3 h-3 text-[var(--accent-bright)]" />
                            {neededDate}
                          </span>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>
    </DtoShell>
  );
}
