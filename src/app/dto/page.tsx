"use client";

import { useState } from "react";
import { Clock, Inbox, RotateCcw, Send } from "lucide-react";
import { DtoShell } from "@/components/DtoShell";
import { ModernSelect } from "@/components/ModernSelect";
import { TicketStubCard } from "@/components/TicketStubCard";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { VerifyTicketModal, type VerifyMode } from "@/components/VerifyTicketModal";
import { useDtoWorkspace } from "@/lib/use-dto-workspace";
import { getCurrentMonthRange, isTicketInDateRange, type DateRange } from "@/lib/date-filter";
import { buildUatLink, getTaskCategory } from "@/lib/workflow";
import { copyToClipboard } from "@/lib/clipboard";
import type { TaskCategory, TicketSummary } from "@/types/domain";

export default function DtoTodayPage() {
  const { loading, error, user, users, tickets, reload } = useDtoWorkspace();
  const [dateRange, setDateRange] = useState<DateRange>(() => getCurrentMonthRange());
  const [picFilter, setPicFilter] = useState<string>("MINE");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | TaskCategory>("ALL");
  const [busyId, setBusyId] = useState("");
  const [actionError, setActionError] = useState("");
  const [copiedId, setCopiedId] = useState("");
  const [verifyState, setVerifyState] = useState<{
    open: boolean;
    mode: VerifyMode;
    ticket: TicketSummary | null;
  }>({ open: false, mode: "WORK", ticket: null });

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[var(--text-muted)]">
        Memuat Ruang DTO...
      </div>
    );
  }

  const dateFilteredTickets = tickets.filter((t) => isTicketInDateRange(t, dateRange));
  const picFilteredTickets = dateFilteredTickets.filter((t) => {
    if (picFilter === "MINE" && t.executor_nik !== user.nik) return false;
    if (picFilter !== "ALL" && picFilter !== "MINE" && t.executor_nik !== picFilter) return false;
    if (categoryFilter !== "ALL" && getTaskCategory(t) !== categoryFilter) return false;
    return true;
  });

  const inProgressLabel = picFilter === "MINE" ? "Tugas Saya" : "Dikerjakan";

  const requestList = dateFilteredTickets.filter((t) => t.status === "SUBMITTED");
  const inProgressList = picFilteredTickets.filter((t) => t.status === "IN_PROGRESS");
  const revisionList = picFilteredTickets.filter((t) => t.status === "REVISION");
  const uatReviewList = picFilteredTickets.filter((t) => t.status === "UAT_REVIEW");

  async function handleClaimPic(ticket: TicketSummary) {
    setActionError("");
    setBusyId(ticket.ticket_id);
    try {
      const res = await fetch(`/api/dto/tickets/${ticket.ticket_id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ executor_nik: user?.nik, version: ticket.version }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setActionError(json.error || "Gagal mengambil tugas.");
        return;
      }
      await reload();
    } catch {
      setActionError("Koneksi bermasalah saat mengambil tugas.");
    } finally {
      setBusyId("");
    }
  }

  function openVerify(mode: VerifyMode, ticket: TicketSummary) {
    setActionError("");
    setVerifyState({ open: true, mode, ticket });
  }

  async function handleCopyUatLink(ticket: TicketSummary) {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const ok = await copyToClipboard(buildUatLink(ticket, origin));
    if (ok) {
      setCopiedId(ticket.ticket_id);
      setTimeout(() => setCopiedId(""), 2000);
    }
  }

  const sections: Array<{
    title: string;
    emptyText: string;
    items: TicketSummary[];
    dotClass: string;
    badgeClass: string;
  }> = [
    {
      title: "Perlu Verifikasi",
      emptyText: "Tidak ada antrean verifikasi baru pada rentang tanggal ini.",
      items: requestList,
      dotClass: "bg-[var(--st-req-dot)]",
      badgeClass: "bg-[var(--st-req-bg)] border-[var(--st-req-border)] text-[var(--st-req-text)]",
    },
    {
      title: inProgressLabel,
      emptyText:
        picFilter === "MINE"
          ? "Tidak ada tugas aktif Anda pada rentang tanggal ini."
          : "Tidak ada tiket berstatus Dikerjakan pada rentang tanggal ini.",
      items: inProgressList,
      dotClass: "bg-[var(--st-prog-dot)]",
      badgeClass: "bg-[var(--st-prog-bg)] border-[var(--st-prog-border)] text-[var(--st-prog-text)]",
    },
    {
      title: "Revisi",
      emptyText: "Tidak ada tiket berstatus Revisi pada rentang tanggal ini.",
      items: revisionList,
      dotClass: "bg-[var(--st-rev-dot)]",
      badgeClass: "bg-[var(--st-rev-bg)] border-[var(--st-rev-border)] text-[var(--st-rev-text)]",
    },
    {
      title: "Menunggu UAT",
      emptyText:
        picFilter === "MINE"
          ? "Tidak ada tiket Anda yang sedang menunggu UAT pemohon pada rentang tanggal ini."
          : "Tidak ada tiket berstatus Menunggu UAT pada rentang tanggal ini.",
      items: uatReviewList,
      dotClass: "bg-[var(--st-uat-dot)]",
      badgeClass: "bg-[var(--st-uat-bg)] border-[var(--st-uat-border)] text-[var(--st-uat-text)]",
    },
  ];

  return (
    <DtoShell user={user} tickets={tickets} breadcrumb="Hari Ini">
      <div className="space-y-7">
        {(error || actionError) ? (
          <div className="rounded-xl bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] p-4 text-sm text-[var(--st-rev-text)]">
            {actionError || error}
          </div>
        ) : null}

        <section className="space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-[var(--text-main)]">
                Halo, {user.full_name}
              </h1>
              <p className="text-sm text-[var(--text-muted)] mt-1">
                Fokus pekerjaan aktif hari ini: Perlu Verifikasi, {inProgressLabel}, Revisi, dan Menunggu UAT.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <ModernSelect
                ariaLabel="Filter PIC"
                value={picFilter}
                onChange={(val) => setPicFilter(val)}
                options={[
                  { value: "ALL", label: "Semua PIC" },
                  { value: "MINE", label: `Saya Sendiri (${user.name})` },
                  ...users.map((u) => ({ value: u.nik, label: u.name })),
                ]}
                className="min-w-[165px]"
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
                    className={`px-2.5 py-1 rounded-lg font-medium transition ${
                      categoryFilter === c.key
                        ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              <DateRangeFilter value={dateRange} onChange={setDateRange} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[
              {
                label: "Perlu Verifikasi",
                val: requestList.length,
                icon: Inbox,
                iconWrap: "bg-[var(--st-req-bg)] text-[var(--st-req-text)] border border-[var(--st-req-border)]",
              },
              {
                label: inProgressLabel,
                val: inProgressList.length,
                icon: Clock,
                iconWrap: "bg-[var(--st-prog-bg)] text-[var(--st-prog-text)] border border-[var(--st-prog-border)]",
              },
              {
                label: "Revisi",
                val: revisionList.length,
                icon: RotateCcw,
                iconWrap: "bg-[var(--st-rev-bg)] text-[var(--st-rev-text)] border border-[var(--st-rev-border)]",
              },
              {
                label: "Menunggu UAT",
                val: uatReviewList.length,
                icon: Send,
                iconWrap: "bg-[var(--st-uat-bg)] text-[var(--st-uat-text)] border border-[var(--st-uat-border)]",
              },
            ].map((s) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.label}
                  className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl px-5 py-4 flex items-center justify-between gap-4 shadow-sm"
                >
                  <div>
                    <p className="text-xs font-medium text-[var(--text-muted)]">{s.label}</p>
                    <p className="text-2xl font-bold text-[var(--text-main)] mt-1">{s.val}</p>
                  </div>
                  <span
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${s.iconWrap}`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {sections.map((sec) => (
          <section key={sec.title} className="space-y-3.5">
            <div className="flex items-center gap-2.5">
              <span className={`w-2.5 h-2.5 rounded-full ${sec.dotClass}`} />
              <h2 className="text-base font-bold text-[var(--text-main)]">{sec.title}</h2>
              <span
                className={`px-2 py-0.5 rounded-full border text-xs font-mono font-bold ${sec.badgeClass}`}
              >
                {sec.items.length}
              </span>
            </div>

            {sec.items.length === 0 ? (
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 text-xs text-[var(--text-muted)]">
                {sec.emptyText}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {sec.items.map((t) => (
                  <TicketStubCard
                    key={t.ticket_id}
                    ticket={t}
                    users={users}
                    busy={busyId === t.ticket_id}
                    onVerify={(item) => openVerify("WORK", item)}
                    onCopyUatLink={handleCopyUatLink}
                    copiedId={copiedId}
                    hideStatusBadge
                  />
                ))}
              </div>
            )}
          </section>
        ))}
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
