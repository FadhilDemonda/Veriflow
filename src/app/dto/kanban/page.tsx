"use client";

import { useState, type DragEvent } from "react";
import Link from "next/link";
import { ArrowRight, Calendar, Check, Copy, Plus } from "lucide-react";
import { DtoShell } from "@/components/DtoShell";
import { useDtoWorkspace } from "@/lib/use-dto-workspace";
import { getCurrentMonthKey, isTicketInMonth } from "@/lib/date-filter";
import { getAvatarTone } from "@/lib/ui-colors";
import { buildUatLink } from "@/lib/workflow";
import { copyToClipboard } from "@/lib/clipboard";
import type { TicketStatus, TicketSummary } from "@/types/domain";

const COLUMNS: Array<{
  key: TicketStatus;
  title: string;
  dotClass: string;
  colClass: string;
  countClass: string;
}> = [
  {
    key: "SUBMITTED",
    title: "Request",
    dotClass: "bg-[var(--kb-req-dot)]",
    colClass: "bg-[var(--kb-req-bg)] border-[var(--kb-req-border)]",
    countClass: "bg-[var(--bg-surface)]/80 border-[var(--kb-req-border)] text-[var(--text-main)]",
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

export default function DtoKanbanPage() {
  const { loading, user, users, tickets, reload } = useDtoWorkspace();
  const [scopeFilter, setScopeFilter] = useState<"ALL" | "MINE">("ALL");
  const [monthFilter, setMonthFilter] = useState<string>(() => getCurrentMonthKey());
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TicketStatus | null>(null);
  const [toast, setToast] = useState("");
  const [copiedId, setCopiedId] = useState("");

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

  const visibleTickets = tickets.filter((t) => {
    if (!isTicketInMonth(t, monthFilter)) return false;
    if (scopeFilter === "MINE" && t.executor_nik !== user.nik) return false;
    return true;
  });

  async function moveTicket(ticket: TicketSummary, target: TicketStatus) {
    if (ticket.status === target) return;

    if (target === "UAT_REVIEW") {
      window.location.href = `/dto/tickets/${ticket.ticket_id}?action=submit-uat`;
      return;
    }

    const action =
      ticket.status === "SUBMITTED" && target === "IN_PROGRESS"
        ? "START_WORK"
        : ticket.status === "IN_PROGRESS" && target === "SUBMITTED"
        ? "RETURN_TO_REQUEST"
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

  return (
    <DtoShell user={user} tickets={tickets} breadcrumb="Kanban Board">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-main)]">Kanban Board Tim DTO</h1>
            <p className="text-sm text-[var(--text-muted)] mt-0.5">
              Geser kartu atau gunakan tombol aksi cepat. Request Unit wajib lewat UAT sebelum
              Selesai.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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

            <div className="inline-flex rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-1">
              <button
                type="button"
                onClick={() => setScopeFilter("ALL")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                  scopeFilter === "ALL"
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                }`}
              >
                Semua Tim
              </button>
              <button
                type="button"
                onClick={() => setScopeFilter("MINE")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                  scopeFilter === "MINE"
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                }`}
              >
                Tugas Saya
              </button>
            </div>

            <Link
              href="/dto/new"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              Tugas Baru
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3.5 items-start">
          {COLUMNS.map((col) => {
            const colTickets = visibleTickets.filter((t) => t.status === col.key);
            const isOver = dragOverCol === col.key;
            return (
              <section
                key={col.key}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverCol(col.key);
                }}
                onDragLeave={() => setDragOverCol(null)}
                onDrop={(e) => handleDrop(e, col.key)}
                className={`rounded-2xl p-3 space-y-3 border min-h-[340px] transition-colors ${
                  isOver
                    ? "ring-2 ring-[var(--accent)] " + col.colClass
                    : col.colClass
                }`}
              >
                <div className="flex items-center justify-between px-1 pt-0.5">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${col.dotClass}`} />
                    <h2 className="text-xs font-bold tracking-tight text-[var(--text-main)]">
                      {col.title}
                    </h2>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full border text-[11px] font-mono font-semibold ${col.countClass}`}
                  >
                    {colTickets.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colTickets.map((t) => {
                    const pic = users.find((u) => u.nik === t.executor_nik);
                    return (
                      <article
                        key={t.ticket_id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, t.ticket_id)}
                        className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3.5 space-y-2.5 shadow-sm md:cursor-grab md:active:cursor-grabbing hover:border-[var(--accent)] transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-muted)]">
                          <span>{t.ticket_id}</span>
                          <span>{t.unit}</span>
                        </div>

                        <Link
                          href={`/dto/tickets/${t.ticket_id}`}
                          className="block text-xs font-bold text-[var(--text-main)] hover:text-[var(--accent-bright)] leading-snug"
                        >
                          {t.title}
                        </Link>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                            <span>Progress</span>
                            <span className="font-mono font-semibold text-[var(--text-main)]">
                              {t.work_task_total > 0
                                ? `${Math.round((t.work_task_done / t.work_task_total) * 100)}%`
                                : "0%"}
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-[var(--bg-surface-2)] overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${
                                  t.work_task_total > 0
                                    ? Math.round((t.work_task_done / t.work_task_total) * 100)
                                    : 0
                                }%`,
                                backgroundColor:
                                  t.work_task_total > 0 && t.work_task_done === t.work_task_total
                                    ? "var(--st-done-dot)"
                                    : "var(--accent)",
                              }}
                            />
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] pt-0.5">
                            <span className="inline-flex items-center gap-1.5 min-w-0">
                              {pic ? (
                                <span
                                  className={`w-5 h-5 rounded-full border text-[10px] font-bold inline-flex items-center justify-center shrink-0 ${getAvatarTone(
                                    pic.nik
                                  )}`}
                                >
                                  {pic.name.slice(0, 2)}
                                </span>
                              ) : null}
                              <span className="truncate">{pic ? pic.name : "Belum ada PIC"}</span>
                            </span>
                            <span className="font-mono shrink-0">
                              {t.work_task_done}/{t.work_task_total}
                            </span>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-1.5">
                          <Link
                            href={`/dto/tickets/${t.ticket_id}`}
                            className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)]"
                          >
                            Detail
                          </Link>

                          {t.status === "SUBMITTED" && (
                            <button
                              type="button"
                              onClick={() => moveTicket(t, "IN_PROGRESS")}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-[11px] font-semibold"
                            >
                              Kerjakan
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}

                          {t.status === "IN_PROGRESS" && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => moveTicket(t, "SUBMITTED")}
                                className="px-2 py-1 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text-main)] text-[11px] font-semibold"
                              >
                                ← Request
                              </button>
                              {t.source_type === "INTERNAL_TASK" ? (
                                <button
                                  type="button"
                                  onClick={() => moveTicket(t, "DONE")}
                                  className="px-2 py-1 rounded-lg bg-[var(--st-done-bg)] border border-[var(--st-done-border)] text-[var(--st-done-text)] text-[11px] font-semibold"
                                >
                                  Selesai ✓
                                </button>
                              ) : (
                                <Link
                                  href={`/dto/tickets/${t.ticket_id}?action=submit-uat`}
                                  className="px-2 py-1 rounded-lg bg-[var(--st-uat-bg)] border border-[var(--st-uat-border)] text-[var(--st-uat-text)] text-[11px] font-semibold"
                                >
                                  Minta UAT
                                </Link>
                              )}
                            </div>
                          )}

                          {t.status === "REVISION" &&
                            (t.source_type === "INTERNAL_TASK" ? (
                              <button
                                type="button"
                                onClick={() => moveTicket(t, "DONE")}
                                className="px-2 py-1 rounded-lg bg-[var(--st-done-bg)] border border-[var(--st-done-border)] text-[var(--st-done-text)] text-[11px] font-semibold"
                              >
                                Selesai ✓
                              </button>
                            ) : (
                              <Link
                                href={`/dto/tickets/${t.ticket_id}?action=submit-uat`}
                                className="px-2 py-1 rounded-lg bg-[var(--st-uat-bg)] border border-[var(--st-uat-border)] text-[var(--st-uat-text)] text-[11px] font-semibold"
                              >
                                Minta UAT
                              </Link>
                            ))}

                          {t.status === "UAT_REVIEW" && (
                            <button
                              type="button"
                              onClick={() => copyUat(t)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-[var(--accent-bright)] text-[11px] font-semibold"
                            >
                              {copiedId === t.ticket_id ? (
                                <Check className="w-3 h-3" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              {copiedId === t.ticket_id ? "Tersalin" : "Link UAT"}
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] text-[var(--st-rev-text)] text-xs font-semibold shadow-lg"
        >
          {toast}
        </div>
      )}
    </DtoShell>
  );
}
