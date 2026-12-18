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
import { WorkloadActivityChart } from "@/components/WorkloadActivityChart";
import { useDtoWorkspace } from "@/lib/use-dto-workspace";
import { getCurrentMonthRange, isTicketInDateRange, type DateRange } from "@/lib/date-filter";
import { getTaskCategory, STATUS_LABELS } from "@/lib/workflow";
import { getAvatarTone } from "@/lib/ui-colors";
import {
  buildRecapActivityBars,
  buildRequestActivityBars,
  type DetailFilterTab,
} from "@/lib/workload-chart";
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
  segments,
  total,
  centerText,
  label = "",
  size = 96,
  strokeWidth = 9,
}: {
  segments: Array<{ value: number; color: string }>;
  total: number;
  centerText?: string;
  label?: string;
  size?: number;
  strokeWidth?: number;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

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
        {total > 0 &&
          segments.map((seg, idx) => {
            if (seg.value <= 0) return null;
            const len = (seg.value / total) * circumference;
            const offset = -cumulativeOffset;
            cumulativeOffset += len;
            return (
              <circle
                key={idx}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${len} ${circumference}`}
                strokeDashoffset={offset}
                strokeLinecap="butt"
              />
            );
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none text-center">
        <span className="text-base font-extrabold text-[var(--text-main)] tabular-nums">
          {centerText ?? total}
        </span>
        {label && (
          <span className="text-[10px] font-medium text-[var(--text-muted)] mt-0.5">{label}</span>
        )}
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
  const [detailPicScope, setDetailPicScope] = useState<"SELECTED" | "ALL">("SELECTED");
  const [detailTab, setDetailTab] = useState<DetailFilterTab>("ALL");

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

  const userNameByNik = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of users) {
      map.set(u.nik, u.name);
    }
    return map;
  }, [users]);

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

  const recapPillarTotals = useMemo(() => {
    let digital = 0;
    let digitisasi = 0;
    let manual = 0;
    let kosong = 0;
    for (const e of filteredRecaps) {
      const p = (e.pillar ?? "").trim().toUpperCase();
      if (p === "DIGITAL") digital += 1;
      else if (p === "DIGITISASI") digitisasi += 1;
      else if (p === "MANUAL") manual += 1;
      else kosong += 1;
    }
    return { digital, digitisasi, manual, kosong };
  }, [filteredRecaps]);

  const workloadByUser = useMemo(() => {
    if (sourceMode === "RECAP") {
      return activeUsers.map((u) => {
        const userRecaps = filteredRecaps.filter((e) => e.executor_nik === u.nik);
        let digital = 0;
        let digitisasi = 0;
        let manual = 0;
        let kosong = 0;
        for (const e of userRecaps) {
          const p = (e.pillar ?? "").trim().toUpperCase();
          if (p === "DIGITAL") digital += 1;
          else if (p === "DIGITISASI") digitisasi += 1;
          else if (p === "MANUAL") manual += 1;
          else kosong += 1;
        }
        return {
          user: u,
          unfinishedItems: [] as TicketSummary[],
          doneItems: [] as TicketSummary[],
          recapItems: userRecaps,
          inProgress: 0,
          uatReview: 0,
          revision: 0,
          digital,
          digitisasi,
          manual,
          kosong,
          doneCount: digital,
          unfinishedCount: digitisasi,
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
        digital: 0,
        digitisasi: 0,
        manual: 0,
        kosong: 0,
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

  const allUnfinishedItems = filteredTickets.filter((t) => UNFINISHED_STATUSES.has(t.status));
  const allDoneItems = filteredTickets.filter((t) => t.status === "DONE");

  const scopedUnfinishedItems =
    detailPicScope === "ALL" ? allUnfinishedItems : (selectedWorkload?.unfinishedItems ?? []);
  const scopedDoneItems =
    detailPicScope === "ALL" ? allDoneItems : (selectedWorkload?.doneItems ?? []);
  const scopedRecapItems =
    detailPicScope === "ALL" ? filteredRecaps : (selectedWorkload?.recapItems ?? []);

  const detailRequestTotal = scopedUnfinishedItems.length + scopedDoneItems.length;
  const detailItems =
    detailTab === "ALL"
      ? [...scopedUnfinishedItems, ...scopedDoneItems]
      : detailTab === "UNFINISHED"
        ? scopedUnfinishedItems
        : scopedDoneItems;

  const activityChartData =
    sourceMode === "RECAP"
      ? buildRecapActivityBars(scopedRecapItems)
      : buildRequestActivityBars(scopedUnfinishedItems, scopedDoneItems, detailTab);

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
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {(sourceMode === "RECAP"
            ? [
                {
                  label: "Jumlah Rekapan",
                  val: filteredRecaps.length,
                  icon: Inbox,
                  iconWrap: "bg-pink-600 text-white border border-pink-400/30 shadow-sm",
                },
                {
                  label: "Digital",
                  val: recapPillarTotals.digital,
                  icon: CheckCircle2,
                  iconWrap: "bg-emerald-600 text-white border border-emerald-400/30 shadow-sm",
                },
                {
                  label: "Digitisasi",
                  val: recapPillarTotals.digitisasi,
                  icon: Clock,
                  iconWrap: "bg-sky-600 text-white border border-sky-400/30 shadow-sm",
                },
                {
                  label: "Manual",
                  val: recapPillarTotals.manual,
                  icon: PauseCircle,
                  iconWrap: "bg-amber-600 text-white border border-amber-400/30 shadow-sm",
                },
                {
                  label: "Kosong",
                  val: recapPillarTotals.kosong,
                  icon: XCircle,
                  iconWrap: "bg-slate-600 text-white border border-slate-400/30 shadow-sm",
                },
              ]
            : [
                {
                  label: "Jumlah Request",
                  val: filteredTickets.length,
                  icon: Inbox,
                  iconWrap: "bg-pink-600 text-white border border-pink-400/30 shadow-sm",
                },
                {
                  label: "Ditunda",
                  val: queueCounts.onHold,
                  icon: PauseCircle,
                  iconWrap: "bg-amber-600 text-white border border-amber-400/30 shadow-sm",
                },
                {
                  label: "Ditolak",
                  val: queueCounts.rejected,
                  icon: XCircle,
                  iconWrap: "bg-rose-600 text-white border border-rose-400/30 shadow-sm",
                },
                {
                  label: "Belum Selesai (Tim)",
                  val: queueCounts.unfinished,
                  icon: Clock,
                  iconWrap: "bg-sky-600 text-white border border-sky-400/30 shadow-sm",
                },
                {
                  label: "Selesai (Tim)",
                  val: queueCounts.done,
                  icon: CheckCircle2,
                  iconWrap: "bg-emerald-600 text-white border border-emerald-400/30 shadow-sm",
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
                  <p className="text-2xl font-bold text-[var(--text-main)] mt-1 tabular-nums">
                    {card.val}
                  </p>
                </div>
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${card.iconWrap}`}
                >
                  <Icon className="w-4 h-4" strokeWidth={2.25} />
                </span>
              </div>
            );
          })}
        </section>

        {/* Bar Chart Perbandingan per User */}
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 sm:p-5 flex flex-col space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[var(--text-main)]">
                Perbandingan Workload per Anggota
              </h2>
            </div>
            {sourceMode === "RECAP" ? (
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[var(--st-done-dot)]" />
                  Digital
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[var(--st-prog-dot)]" />
                  Digitisasi
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[var(--st-hold-dot)]" />
                  Manual
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[var(--text-subtle)]" />
                  Kosong
                </span>
              </div>
            ) : (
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
            )}
          </div>

          <div className="space-y-2.5">
            {workloadByUser.map((w) => {
              const selected =
                detailPicScope === "SELECTED" && w.user.nik === effectiveSelectedNik;

              return (
                <button
                  key={w.user.nik}
                  type="button"
                  onClick={() => {
                    setSelectedNik(w.user.nik);
                    setDetailPicScope("SELECTED");
                  }}
                  className={`w-full flex items-center gap-3 rounded-xl px-2.5 py-1.5 text-left transition-colors ${
                    selected
                      ? "bg-[var(--bg-surface-2)] ring-1 ring-[var(--accent)]/40"
                      : "hover:bg-[var(--bg-surface-2)]/60"
                  }`}
                >
                  <span className="w-20 sm:w-24 text-xs font-semibold text-[var(--text-main)] truncate shrink-0">
                    {w.user.name}
                  </span>
                  {sourceMode === "RECAP" ? (
                    <>
                      <div className="flex-1 h-5 rounded-lg bg-[var(--bg-surface-2)] overflow-hidden flex">
                        {w.digital > 0 && (
                          <div
                            title={`Digital: ${w.digital}`}
                            className="h-full bg-[var(--st-done-dot)] transition-all"
                            style={{ width: `${(w.digital / maxUserTotal) * 100}%` }}
                          />
                        )}
                        {w.digitisasi > 0 && (
                          <div
                            title={`Digitisasi: ${w.digitisasi}`}
                            className="h-full bg-[var(--st-prog-dot)] transition-all"
                            style={{ width: `${(w.digitisasi / maxUserTotal) * 100}%` }}
                          />
                        )}
                        {w.manual > 0 && (
                          <div
                            title={`Manual: ${w.manual}`}
                            className="h-full bg-[var(--st-hold-dot)] transition-all"
                            style={{ width: `${(w.manual / maxUserTotal) * 100}%` }}
                          />
                        )}
                        {w.kosong > 0 && (
                          <div
                            title={`Kosong: ${w.kosong}`}
                            className="h-full bg-[var(--text-subtle)] transition-all"
                            style={{ width: `${(w.kosong / maxUserTotal) * 100}%` }}
                          />
                        )}
                      </div>
                      <span className="w-20 text-right text-[11px] font-mono text-[var(--text-muted)] shrink-0 tabular-nums">
                        <strong className="text-[var(--text-main)]">{w.total}</strong> rekapan
                      </span>
                    </>
                  ) : (
                    <>
                      <div className="flex-1 h-5 rounded-lg bg-[var(--bg-surface-2)] overflow-hidden flex">
                        {w.unfinishedCount > 0 && (
                          <div
                            title={`Belum Selesai: ${w.unfinishedCount}`}
                            className="h-full bg-[var(--st-prog-dot)] transition-all"
                            style={{ width: `${(w.unfinishedCount / maxUserTotal) * 100}%` }}
                          />
                        )}
                        {w.doneCount > 0 && (
                          <div
                            title={`Selesai: ${w.doneCount}`}
                            className="h-full bg-[var(--st-done-dot)] transition-all"
                            style={{ width: `${(w.doneCount / maxUserTotal) * 100}%` }}
                          />
                        )}
                      </div>
                      <span className="w-20 text-right text-[11px] font-mono text-[var(--text-muted)] shrink-0 tabular-nums">
                        <strong className="text-[var(--st-prog-text)]">
                          {w.unfinishedCount}
                        </strong>{" "}
                        /{" "}
                        <strong className="text-[var(--st-done-text)]">{w.doneCount}</strong>{" "}
                        <span className="text-[var(--text-subtle)]">({w.total})</span>
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Grid Kartu Workload per User */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-[var(--text-main)] px-0.5">
            Ringkasan Workload per Anggota ({workloadByUser.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {workloadByUser.map((w) => {
              const selected =
                detailPicScope === "SELECTED" && w.user.nik === effectiveSelectedNik;
              const donePct = w.total > 0 ? Math.round((w.doneCount / w.total) * 100) : 0;

              const statusRows =
                sourceMode === "RECAP"
                  ? [
                      { label: "Digital", val: w.digital, dot: "bg-[var(--st-done-dot)]" },
                      { label: "Digitisasi", val: w.digitisasi, dot: "bg-[var(--st-prog-dot)]" },
                      { label: "Manual", val: w.manual, dot: "bg-[var(--st-hold-dot)]" },
                      { label: "Kosong", val: w.kosong, dot: "bg-[var(--text-subtle)]" },
                    ]
                  : [
                      { label: "Selesai", val: w.doneCount, dot: "bg-[var(--st-done-dot)]" },
                      { label: "Belum", val: w.unfinishedCount, dot: "bg-[var(--st-prog-dot)]" },
                    ];

              const pctBadgeClass =
                w.total === 0
                  ? "bg-[var(--bg-surface-2)] border-[var(--border-subtle)] text-[var(--text-muted)]"
                  : donePct >= 80
                    ? "bg-[var(--st-done-bg)] border-[var(--st-done-border)] text-[var(--st-done-text)]"
                    : donePct >= 40
                      ? "bg-[var(--st-hold-bg)] border-[var(--st-hold-border)] text-[var(--st-hold-text)]"
                      : "bg-[var(--st-rev-bg)] border-[var(--st-rev-border)] text-[var(--st-rev-text)]";

              return (
                <button
                  key={w.user.nik}
                  type="button"
                  onClick={() => {
                    setSelectedNik(w.user.nik);
                    setDetailPicScope("SELECTED");
                  }}
                  className={`w-full text-left rounded-2xl border overflow-hidden flex flex-col transition-all ${
                    selected
                      ? "bg-[var(--bg-surface)] border-[var(--accent)] ring-2 ring-[var(--accent)]/20 shadow-md"
                      : "bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] shadow-sm"
                  }`}
                >
                  {/* Header: PP + Nama + Badge Persentase / Rekapan */}
                  <div className="workload-card-header border-b border-[var(--border-subtle)] px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {w.user.avatar_url ? (
                        <img
                          src={w.user.avatar_url}
                          alt={w.user.name}
                          className="w-11 h-11 rounded-full object-cover ring-2 ring-[var(--bg-surface)] border border-[var(--border-strong)] shadow-sm shrink-0"
                        />
                      ) : (
                        <span
                          className={`w-11 h-11 rounded-full ring-2 ring-[var(--bg-surface)] border flex items-center justify-center text-sm font-bold shadow-sm shrink-0 ${getAvatarTone(
                            w.user.nik
                          )}`}
                        >
                          {w.user.name.slice(0, 2)}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-[15px] font-extrabold tracking-tight leading-tight text-[var(--text-main)] truncate">
                          {w.user.name}
                        </p>
                        {w.user.full_name && w.user.full_name !== w.user.name && (
                          <p className="text-[11px] font-medium text-[var(--text-muted)] leading-snug truncate mt-0.5">
                            {w.user.full_name}
                          </p>
                        )}
                      </div>
                    </div>

                    {sourceMode === "REQUEST" ? (
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[11px] font-bold tabular-nums shrink-0 ${pctBadgeClass}`}
                      >
                        {donePct}%
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full border bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[10px] font-semibold text-[var(--text-muted)] tabular-nums shrink-0">
                        {w.total} rekapan
                      </span>
                    )}
                  </div>

                  {/* Body: Donut (Kiri) + Status/Pilar (Kanan) */}
                  <div className="flex-1 flex flex-row items-stretch">
                    <div className="flex-1 px-4 py-3.5 flex items-center justify-center min-w-0">
                      <WorkloadDonut
                        total={w.total}
                        centerText={String(w.total)}
                        label={sourceMode === "RECAP" ? "rekapan" : "total"}
                        size={82}
                        strokeWidth={8}
                        segments={
                          sourceMode === "RECAP"
                            ? [
                                { value: w.digital, color: "var(--st-done-dot)" },
                                { value: w.digitisasi, color: "var(--st-prog-dot)" },
                                { value: w.manual, color: "var(--st-hold-dot)" },
                                { value: w.kosong, color: "var(--text-subtle)" },
                              ]
                            : [
                                { value: w.doneCount, color: "var(--st-done-dot)" },
                                { value: w.unfinishedCount, color: "var(--st-prog-dot)" },
                              ]
                        }
                      />
                    </div>

                    <div className="flex-1 border-l border-[var(--border-subtle)] px-4 py-3.5 flex flex-col justify-center space-y-1.5 min-w-0">
                      {statusRows.map((row) => (
                        <div
                          key={row.label}
                          className="flex items-center justify-between gap-2 text-[11px]"
                        >
                          <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)] truncate">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${row.dot}`} />
                            <span className="truncate">{row.label}</span>
                          </span>
                          <strong className="text-xs font-bold text-[var(--text-main)] tabular-nums shrink-0">
                            {row.val}
                          </strong>
                        </div>
                      ))}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Detail Workload User Terpilih */}
        {(selectedWorkload || detailPicScope === "ALL") && (
          <>
            <hr className="border-t border-[var(--border-subtle)]" />
            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-4 shadow-sm">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-[var(--border-subtle)] pb-3.5">
              <div>
                <h2 className="text-base font-bold text-[var(--text-main)]">
                  {detailPicScope === "ALL" || !selectedWorkload
                    ? "Detail Workload: Semua PIC"
                    : `Detail Workload: ${selectedWorkload.user.full_name} (${selectedWorkload.user.name})`}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {selectedWorkload && (
                  <div
                    role="group"
                    aria-label="Filter PIC detail workload"
                    className="inline-flex rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] p-1"
                  >
                    <button
                      type="button"
                      onClick={() => setDetailPicScope("SELECTED")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        detailPicScope === "SELECTED"
                          ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                          : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                      }`}
                    >
                      {selectedWorkload.user.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDetailPicScope("ALL")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        detailPicScope === "ALL"
                          ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                          : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                      }`}
                    >
                      Semua PIC
                    </button>
                  </div>
                )}

                {sourceMode === "REQUEST" && (
                  <div
                    role="group"
                    aria-label="Filter status detail workload"
                    className="inline-flex rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] p-1"
                  >
                    <button
                      type="button"
                      onClick={() => setDetailTab("ALL")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        detailTab === "ALL"
                          ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                          : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                      }`}
                    >
                      Semua ({detailRequestTotal})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDetailTab("UNFINISHED")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        detailTab === "UNFINISHED"
                          ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                          : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                      }`}
                    >
                      Belum Selesai ({scopedUnfinishedItems.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDetailTab("DONE")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        detailTab === "DONE"
                          ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                          : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                      }`}
                    >
                      Selesai ({scopedDoneItems.length})
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/40 p-4 min-w-0">
                <WorkloadActivityChart
                  data={activityChartData}
                  mode={sourceMode}
                  filter={detailTab}
                />
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 max-h-[300px] overflow-y-auto min-w-0">
                {sourceMode === "RECAP" ? (
                  scopedRecapItems.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-muted)]">
                      Belum ada catatan Rekapan DTO pada rentang tanggal ini.
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--border-subtle)]">
                      {scopedRecapItems.map((entry) => (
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
                              {detailPicScope === "ALL" && (
                                <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[10px] font-medium text-[var(--text-main)]">
                                  PIC:{" "}
                                  {userNameByNik.get(entry.executor_nik) ||
                                    entry.executor_nik ||
                                    "Tanpa PIC"}
                                </span>
                              )}
                              {entry.unit && (
                                <span className="text-[var(--text-muted)] truncate">
                                  {entry.unit}
                                </span>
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
                    <strong>
                      {detailTab === "ALL"
                        ? "Semua"
                        : detailTab === "UNFINISHED"
                          ? "Belum Selesai"
                          : "Selesai"}
                    </strong>{" "}
                    di rentang tanggal ini.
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
                              <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[10px] font-semibold text-[var(--text-muted)]">
                                {cat}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${STATUS_BADGE_CLASSES[t.status]}`}
                              >
                                {STATUS_LABELS[t.status]}
                              </span>
                              {detailPicScope === "ALL" && (
                                <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[10px] font-medium text-[var(--text-main)]">
                                  PIC:{" "}
                                  {userNameByNik.get(t.executor_nik) ||
                                    t.executor_nik ||
                                    "Tanpa PIC"}
                                </span>
                              )}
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
              </div>
            </div>
          </section>
          </>
        )}
      </div>
    </DtoShell>
  );
}
