"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { DtoShell } from "@/components/DtoShell";
import { ModernSelect } from "@/components/ModernSelect";
import { TicketStubCard } from "@/components/TicketStubCard";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { useDtoWorkspace } from "@/lib/use-dto-workspace";
import { getCurrentMonthRange, isTicketInDateRange, type DateRange } from "@/lib/date-filter";
import { buildUatLink } from "@/lib/workflow";
import { copyToClipboard } from "@/lib/clipboard";
import type { TicketStatus, TicketSummary } from "@/types/domain";

const FILTER_TABS: Array<{ key: "ALL" | TicketStatus; label: string }> = [
  { key: "ALL", label: "Semua" },
  { key: "SUBMITTED", label: "Request" },
  { key: "IN_PROGRESS", label: "Dikerjakan" },
  { key: "REVISION", label: "Revisi" },
  { key: "UAT_REVIEW", label: "Menunggu UAT" },
  { key: "DONE", label: "Selesai" },
];

export default function DtoRequestsPage() {
  const { loading, error, user, users, tickets, reload } = useDtoWorkspace();
  const [statusFilter, setStatusFilter] = useState<"ALL" | TicketStatus>("SUBMITTED");
  const [picFilter, setPicFilter] = useState<string>("MINE");
  const [dateRange, setDateRange] = useState<DateRange>(() => getCurrentMonthRange());
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState("");
  const [actionError, setActionError] = useState("");
  const [copiedId, setCopiedId] = useState("");

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[var(--text-muted)]">
        Memuat daftar request...
      </div>
    );
  }

  const q = query.trim().toLowerCase();
  const filtered = tickets.filter((t) => {
    if (!isTicketInDateRange(t, dateRange)) return false;
    if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
    if (t.status !== "SUBMITTED") {
      if (picFilter === "MINE" && t.executor_nik !== user.nik) return false;
      if (picFilter !== "ALL" && picFilter !== "MINE" && t.executor_nik !== picFilter) return false;
    }
    if (!q) return true;
    return (
      t.title.toLowerCase().includes(q) ||
      t.unit.toLowerCase().includes(q) ||
      t.ticket_id.toLowerCase().includes(q) ||
      t.requester_name.toLowerCase().includes(q)
    );
  });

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

  async function handleStartWork(ticket: TicketSummary) {
    setActionError("");
    setBusyId(ticket.ticket_id);
    try {
      const res = await fetch(`/api/dto/tickets/${ticket.ticket_id}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "START_WORK", version: ticket.version }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setActionError(json.error || "Gagal memulai pengerjaan.");
        return;
      }
      await reload();
    } catch {
      setActionError("Koneksi bermasalah saat memulai pengerjaan.");
    } finally {
      setBusyId("");
    }
  }

  async function handleCopyUatLink(ticket: TicketSummary) {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const ok = await copyToClipboard(buildUatLink(ticket, origin));
    if (ok) {
      setCopiedId(ticket.ticket_id);
      setTimeout(() => setCopiedId(""), 2000);
    }
  }

  return (
    <DtoShell user={user} tickets={tickets} breadcrumb="Request & Proyek">
      <div className="space-y-6">
        {(error || actionError) ? (
          <div className="rounded-xl bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] p-4 text-sm text-[var(--st-rev-text)]">
            {actionError || error}
          </div>
        ) : null}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-main)]">Request &amp; Proyek DTO</h1>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              Seluruh request unit dan tugas internal Tim DTO dalam tampilan Ticket Stub.
            </p>
          </div>
          <Link
            href="/dto/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-semibold hover:brightness-110 self-start"
          >
            <Plus className="w-4 h-4" />
            Tambah Tugas DTO
          </Link>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div role="tablist" aria-label="Filter status" className="flex flex-wrap gap-1.5">
            {FILTER_TABS.map((tab) => {
              const active = statusFilter === tab.key;
              const tabLabel =
                tab.key === "IN_PROGRESS" && picFilter === "MINE" ? "Tugas Saya" : tab.label;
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
                  {tabLabel}
                </button>
              );
            })}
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
              className="min-w-[150px]"
            />
            <DateRangeFilter value={dateRange} onChange={setDateRange} />

            <div className="relative flex-1 sm:w-60">
              <Search className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Cari request"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari judul, unit, kode..."
                className="w-full rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] pl-8 pr-3 py-2 text-xs text-[var(--text-main)] placeholder:text-[var(--text-subtle)]"
              />
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-8 text-center text-sm text-[var(--text-muted)]">
            Tidak ada request atau tugas yang sesuai filter.
          </div>
        ) : statusFilter === "ALL" ? (
          <div className="space-y-6">
            {(
              [
                { key: "SUBMITTED", label: "Request", dot: "var(--st-req-dot)" },
                { key: "IN_PROGRESS", label: "Dikerjakan", dot: "var(--st-prog-dot)" },
                { key: "REVISION", label: "Revisi", dot: "var(--st-rev-dot)" },
                { key: "UAT_REVIEW", label: "Menunggu UAT", dot: "var(--st-uat-dot)" },
                { key: "DONE", label: "Selesai", dot: "var(--st-done-dot)" },
              ] as const
            )
              .map((group) => ({
                ...group,
                items: filtered.filter((t) => t.status === group.key),
              }))
              .filter((group) => group.items.length > 0)
              .map((group, idx) => (
                <section
                  key={group.key}
                  className={
                    idx > 0 ? "pt-6 border-t border-[var(--border-subtle)] space-y-3.5" : "space-y-3.5"
                  }
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: group.dot }}
                    />
                    <h2 className="text-sm font-bold text-[var(--text-main)]">{group.label}</h2>
                    <span className="text-xs font-mono text-[var(--text-muted)]">
                      ({group.items.length})
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {group.items.map((t) => (
                      <TicketStubCard
                        key={t.ticket_id}
                        ticket={t}
                        users={users}
                        busy={busyId === t.ticket_id}
                        onClaimPic={handleClaimPic}
                        onStartWork={handleStartWork}
                        onCopyUatLink={handleCopyUatLink}
                        copiedId={copiedId}
                        hideStatusBadge
                      />
                    ))}
                  </div>
                </section>
              ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((t) => (
              <TicketStubCard
                key={t.ticket_id}
                ticket={t}
                users={users}
                busy={busyId === t.ticket_id}
                onClaimPic={handleClaimPic}
                onStartWork={handleStartWork}
                onCopyUatLink={handleCopyUatLink}
                copiedId={copiedId}
                hideStatusBadge
              />
            ))}
          </div>
        )}
      </div>
    </DtoShell>
  );
}
