"use client";

import Link from "next/link";
import { ArrowRight, Check, Copy, PauseCircle, UserCheck, XCircle } from "lucide-react";
import type { PublicDtoUser, TicketStatus, TicketSummary } from "@/types/domain";
import { getTaskCategory, STATUS_LABELS } from "@/lib/workflow";

interface TicketStubCardProps {
  ticket: TicketSummary;
  users: PublicDtoUser[];
  busy?: boolean;
  onClaimPic?: (ticket: TicketSummary) => void;
  onVerify?: (ticket: TicketSummary) => void;
  onStartWork?: (ticket: TicketSummary) => void;
  onHold?: (ticket: TicketSummary) => void;
  onReject?: (ticket: TicketSummary) => void;
  onCopyUatLink?: (ticket: TicketSummary) => void;
  copiedId?: string;
  hideStatusBadge?: boolean;
}

const CARD_TONE: Record<TicketStatus, { cardClass: string; badgeStyle: string; dotVar: string }> = {
  SUBMITTED: {
    cardClass: "t-request",
    badgeStyle: "bg-[var(--st-req-bg)] text-[var(--st-req-text)]",
    dotVar: "var(--st-req-dot)",
  },
  IN_PROGRESS: {
    cardClass: "t-progress",
    badgeStyle: "bg-[var(--st-prog-bg)] text-[var(--st-prog-text)]",
    dotVar: "var(--st-prog-dot)",
  },
  REVISION: {
    cardClass: "t-revision",
    badgeStyle: "bg-[var(--st-rev-bg)] text-[var(--st-rev-text)]",
    dotVar: "var(--st-rev-dot)",
  },
  UAT_REVIEW: {
    cardClass: "t-uat",
    badgeStyle: "bg-[var(--st-uat-bg)] text-[var(--st-uat-text)]",
    dotVar: "var(--st-uat-dot)",
  },
  DONE: {
    cardClass: "t-done",
    badgeStyle: "bg-[var(--st-done-bg)] text-[var(--st-done-text)]",
    dotVar: "var(--st-done-dot)",
  },
  ON_HOLD: {
    cardClass: "t-hold",
    badgeStyle: "bg-[var(--st-hold-bg)] text-[var(--st-hold-text)]",
    dotVar: "var(--st-hold-dot)",
  },
  REJECTED: {
    cardClass: "t-rejected",
    badgeStyle: "bg-[var(--st-rej-bg)] text-[var(--st-rej-text)]",
    dotVar: "var(--st-rej-dot)",
  },
};

export function TicketStubCard({
  ticket,
  busy = false,
  onClaimPic,
  onVerify,
  onStartWork,
  onHold,
  onReject,
  onCopyUatLink,
  copiedId,
  hideStatusBadge = false,
}: TicketStubCardProps) {
  const tone = CARD_TONE[ticket.status];
  const category = getTaskCategory(ticket);

  return (
    <article className={`ticket-card p-[18px] cursor-pointer ${tone.cardClass}`}>
      {/* Bagian Atas: Kode/Unit + Soft Status Pill + Judul saja */}
      <div className="space-y-2.5 pb-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[11px] font-mono font-semibold text-[var(--text-muted)] shrink-0">
              {ticket.ticket_id}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[10px] font-semibold text-[var(--accent-bright)] truncate">
              {ticket.unit}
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
          {!hideStatusBadge && (
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${tone.badgeStyle}`}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: tone.dotVar }}
              />
              {STATUS_LABELS[ticket.status]}
            </span>
          )}
        </div>

        <h3 className="text-sm font-bold text-[var(--text-main)] leading-snug">
          <Link
            href={`/dto/tickets/${ticket.ticket_id}`}
            className="hover:text-[var(--accent-bright)] transition-colors line-clamp-2 after:absolute after:inset-0"
          >
            {ticket.title}
          </Link>
        </h3>
      </div>

      {/* Bagian Bawah: Prioritas, Tenggat, Pemohon + Tombol Aksi */}
      <div className="ticket-perforation flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              title="Prioritas"
              className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold shrink-0 ${
                String(ticket.form_payload?.priority ?? "") === "Tinggi"
                  ? "bg-[var(--st-rev-bg)] border-[var(--st-rev-border)] text-[var(--st-rev-text)]"
                  : String(ticket.form_payload?.priority ?? "") === "Sedang"
                    ? "bg-[var(--st-hold-bg)] border-[var(--st-hold-border)] text-[var(--st-hold-text)]"
                    : "bg-[var(--bg-surface-2)] border-[var(--border-subtle)] text-[var(--text-main)]"
              }`}
            >
              {String(ticket.form_payload?.priority ?? "").trim() || "-"}
            </span>
            <span title="Tenggat" className="text-[11px] font-mono text-[var(--text-muted)] truncate">
              {String(ticket.form_payload?.needed_date ?? "").trim() || "-"}
            </span>
          </div>
          <span className="h-5 w-px bg-[var(--border-subtle)] shrink-0" aria-hidden="true" />
          <div className="flex flex-col text-[11px] leading-tight min-w-0">
            <span className="text-[var(--text-subtle)]">Pemohon</span>
            <span className="font-medium text-[var(--text-main)] truncate">
              {ticket.requester_name || "-"}
            </span>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-1.5 shrink-0">
          {ticket.status === "SUBMITTED" && onVerify ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onVerify(ticket)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110 disabled:opacity-50"
            >
              Verifikasi
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : null}

          {ticket.status === "SUBMITTED" && !onVerify && !ticket.executor_nik && onClaimPic ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onClaimPic(ticket)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)] disabled:opacity-50"
            >
              <UserCheck className="w-3.5 h-3.5" />
              Ambil PIC
            </button>
          ) : null}

          {ticket.status === "SUBMITTED" && onHold ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onHold(ticket)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--st-hold-bg)] border border-[var(--st-hold-border)] text-xs font-semibold text-[var(--st-hold-text)] hover:brightness-110 disabled:opacity-50"
            >
              <PauseCircle className="w-3.5 h-3.5" />
              Tunda
            </button>
          ) : null}

          {ticket.status === "SUBMITTED" && onReject ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onReject(ticket)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--st-rej-bg)] border border-[var(--st-rej-border)] text-xs font-semibold text-[var(--st-rej-text)] hover:brightness-110 disabled:opacity-50"
            >
              <XCircle className="w-3.5 h-3.5" />
              Tolak
            </button>
          ) : null}

          {ticket.status === "SUBMITTED" && onStartWork ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onStartWork(ticket)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110 disabled:opacity-50"
            >
              Kerjakan
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : null}

          {ticket.status === "UAT_REVIEW" && onCopyUatLink ? (
            <button
              type="button"
              onClick={() => onCopyUatLink(ticket)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110"
            >
              {copiedId === ticket.ticket_id ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedId === ticket.ticket_id ? "Tersalin" : "Link UAT"}
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
