"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type { TicketLog, TicketStatus, UatItem, UatItemStatus } from "@/types/domain";
import { STATUS_LABELS, safeExternalUrls } from "@/lib/workflow";
import { ThemeToggle } from "@/components/ThemeToggle";

interface PublicUatData {
  ticket: {
    ticket_id: string;
    title: string;
    description: string;
    unit: string;
    work_type: string;
    platform: string;
    deliverable_url: string;
    query_doc_url: string;
    requester_name: string;
    status: TicketStatus;
    revision_count: number;
    current_uat_cycle: number;
    updated_at: string;
    pic_name: string;
  };
  uatItems: UatItem[];
  logs: TicketLog[];
}

export default function PublicUatLinkPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const ticketId = params.id;
  const token = searchParams.get("token") ?? "";

  const [data, setData] = useState<PublicUatData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [showRevisionForm, setShowRevisionForm] = useState(false);
  const [revisionNote, setRevisionNote] = useState("");
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [toast, setToast] = useState("");

  const loadData = useCallback(async () => {
    if (!token) {
      setError("Link UAT tidak lengkap (token tidak ditemukan).");
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(
        `/api/public/tickets/${encodeURIComponent(ticketId)}?token=${encodeURIComponent(token)}`
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Link UAT tidak valid.");
        return;
      }
      setData(json as PublicUatData);
    } catch {
      setError("Gagal memuat halaman UAT.");
    } finally {
      setLoading(false);
    }
  }, [ticketId, token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2800);
  }

  async function updateItemStatus(itemId: string, status: UatItemStatus, note?: string) {
    if (!data) return;
    setBusyId(itemId);
    try {
      const res = await fetch(
        `/api/public/tickets/${encodeURIComponent(ticketId)}/uat/${encodeURIComponent(itemId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token,
            status,
            reviewer_note: note ?? "",
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || "Gagal memperbarui poin UAT.");
        return;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              uatItems: prev.uatItems.map((u) => (u.item_id === itemId ? json.item : u)),
            }
          : prev
      );
    } finally {
      setBusyId("");
    }
  }

  async function submitDecision(decision: "APPROVE" | "REVISION") {
    if (decision === "REVISION" && !revisionNote.trim()) {
      notify("Tuliskan catatan revisi terlebih dahulu.");
      return;
    }
    setSubmittingDecision(true);
    try {
      const res = await fetch(
        `/api/public/tickets/${encodeURIComponent(ticketId)}/uat-decision`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token,
            decision,
            revision_note: revisionNote.trim(),
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || "Gagal menyimpan keputusan UAT.");
        return;
      }
      setShowRevisionForm(false);
      setRevisionNote("");
      notify(
        decision === "APPROVE"
          ? "Request disetujui dan selesai!"
          : "Permintaan revisi dikirim ke Tim DTO."
      );
      await loadData();
    } finally {
      setSubmittingDecision(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[var(--text-muted)]">
        Memuat lembar UAT...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center px-5">
        <div className="max-w-md w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 text-center space-y-4">
          <AlertCircle className="w-8 h-8 text-[var(--st-rev-text)] mx-auto" />
          <h1 className="text-lg font-bold text-[var(--text-main)]">Akses Link UAT Ditolak</h1>
          <p className="text-sm text-[var(--text-muted)]">{error || "Data tidak ditemukan."}</p>
          <Link
            href="/"
            className="inline-block px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-semibold"
          >
            Kembali ke Form Request
          </Link>
        </div>
      </div>
    );
  }

  const { ticket, uatItems, logs } = data;
  const activeItems = uatItems.filter((u) => u.uat_cycle === ticket.current_uat_cycle);
  const allPass = activeItems.length > 0 && activeItems.every((u) => u.status === "PASS");
  const isUatReview = ticket.status === "UAT_REVIEW";
  const latestRevisionLog =
    logs.find((l) => (l.action === "UAT_REVISION" || l.action === "REVISION_REQUEST") && l.note.trim()) ??
    null;
  const deliverableHrefs = safeExternalUrls(ticket.deliverable_url);
  const queryHrefs = safeExternalUrls(ticket.query_doc_url);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[var(--sb-border)] bg-[var(--bg-sidebar)]">
        <div className="max-w-4xl mx-auto px-5 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-[var(--sb-active-bg)] text-[var(--sb-active-text)] flex items-center justify-center font-bold text-sm">
              D
            </span>
            <div>
              <p className="text-sm font-semibold text-[var(--sb-text)] leading-tight">
                {ticket.ticket_id} • Review UAT
              </p>
              <p className="text-[11px] text-[var(--sb-muted)]">
                Pemohon: {ticket.requester_name} ({ticket.unit})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[var(--text-main)]">
              {STATUS_LABELS[ticket.status]}
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-5 py-8 space-y-6">
        {/* Keterangan Request & Link Hasil */}
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 space-y-4 shadow-sm">
          <div>
            <p className="text-xs font-medium text-[var(--text-muted)]">
              {ticket.unit} • {ticket.work_type}
              {ticket.pic_name ? ` • PIC: ${ticket.pic_name}` : ""}
            </p>
            <h1 className="text-xl font-bold text-[var(--text-main)] mt-1">{ticket.title}</h1>
          </div>

          <p className="text-sm text-[var(--text-muted)] whitespace-pre-line">{ticket.description}</p>

          {(ticket.status === "ON_HOLD" || ticket.status === "REJECTED") && (() => {
            const actionName = ticket.status === "ON_HOLD" ? "HOLD_TICKET" : "REJECT_TICKET";
            const reasonLog = [...logs].reverse().find((l) => l.action === actionName);
            return (
              <div
                className={`rounded-xl border p-4 space-y-1 ${
                  ticket.status === "ON_HOLD"
                    ? "bg-[var(--st-hold-bg)] border-[var(--st-hold-border)] text-[var(--st-hold-text)]"
                    : "bg-[var(--st-rej-bg)] border-[var(--st-rej-border)] text-[var(--st-rej-text)]"
                }`}
              >
                <p className="text-xs font-bold uppercase tracking-wider">
                  {ticket.status === "ON_HOLD" ? "Status: Ditunda" : "Status: Ditolak"}
                </p>
                <p className="text-sm">
                  {reasonLog?.note ||
                    (ticket.status === "ON_HOLD"
                      ? "Permintaan sedang ditunda sementara oleh Tim DTO."
                      : "Permintaan ini tidak dapat dilanjutkan oleh Tim DTO.")}
                </p>
              </div>
            );
          })()}

          {(deliverableHrefs.length > 0 || queryHrefs.length > 0) && (
            <div className="flex flex-wrap gap-2.5 pt-2">
              {deliverableHrefs.map((href, idx) => (
                <a
                  key={`d-${idx}`}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110 transition"
                >
                  {deliverableHrefs.length > 1
                    ? `Buka Hasil ${idx + 1} (${ticket.platform || "Output"})`
                    : `Buka Hasil (${ticket.platform || "Output"})`}
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ))}
              {queryHrefs.map((href, idx) => (
                <a
                  key={`q-${idx}`}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)] transition"
                >
                  {queryHrefs.length > 1
                    ? `Lihat Dokumentasi Query ${idx + 1}`
                    : "Lihat Dokumentasi Query"}
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ))}
            </div>
          )}
        </section>

        {/* Checklist UAT */}
        {ticket.current_uat_cycle > 0 ? (
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 space-y-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[var(--text-main)]">
                  Form UAT — Siklus ke-{ticket.current_uat_cycle}
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {isUatReview
                    ? "Default setiap poin adalah Sesuai. Ubah ke Perlu revisi jika ada bagian yang perlu diperbaiki."
                    : ticket.status === "DONE"
                    ? "UAT telah disetujui dan request selesai."
                    : "Menunggu perbaikan dari Tim DTO."}
                </p>
              </div>
              <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[var(--text-main)]">
                {activeItems.filter((i) => i.status === "PASS").length}/{activeItems.length} Sesuai
              </span>
            </div>

            <div className="space-y-3">
              {activeItems.map((item) => (
                <div
                  key={item.item_id}
                  className="bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] rounded-xl p-4 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-sm font-medium text-[var(--text-main)]">
                      {item.order_no}. {item.criterion}
                    </p>

                    {isUatReview ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyId === item.item_id}
                          onClick={() => updateItemStatus(item.item_id, "PASS", item.reviewer_note)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                            item.status === "PASS"
                              ? "bg-[var(--st-done-bg)] border-[var(--st-done-border)] text-[var(--st-done-text)]"
                              : "bg-[var(--bg-surface)] border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Sesuai
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.item_id}
                          onClick={() => updateItemStatus(item.item_id, "FAIL", item.reviewer_note)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                            item.status === "FAIL"
                              ? "bg-[var(--st-rev-bg)] border-[var(--st-rev-border)] text-[var(--st-rev-text)]"
                              : "bg-[var(--bg-surface)] border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                          }`}
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Perlu revisi
                        </button>
                      </div>
                    ) : (
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                          item.status === "PASS"
                            ? "bg-[var(--st-done-bg)] text-[var(--st-done-text)]"
                            : item.status === "FAIL"
                            ? "bg-[var(--st-rev-bg)] text-[var(--st-rev-text)]"
                            : "bg-[var(--bg-surface)] text-[var(--text-muted)]"
                        }`}
                      >
                        {item.status === "PASS"
                          ? "Sesuai"
                          : item.status === "FAIL"
                          ? "Perlu revisi"
                          : "Belum dicek"}
                      </span>
                    )}
                  </div>

                  {isUatReview ? (
                    <input
                      type="text"
                      defaultValue={item.reviewer_note}
                      placeholder="Catatan opsional untuk poin ini..."
                      onBlur={(e) => {
                        if (e.target.value !== item.reviewer_note) {
                          updateItemStatus(item.item_id, item.status, e.target.value);
                        }
                      }}
                      className="w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-main)] placeholder:text-[var(--text-subtle)]"
                    />
                  ) : item.reviewer_note ? (
                    <p className="text-xs text-[var(--text-muted)]">Catatan: {item.reviewer_note}</p>
                  ) : null}
                </div>
              ))}
            </div>

            {ticket.status === "REVISION" && latestRevisionLog && (
              <div className="bg-[var(--bg-surface-2)] border border-[var(--st-rev-border)] rounded-xl p-4 space-y-1">
                <p className="text-xs font-semibold text-[var(--text-main)]">
                  Catatan Revisi
                </p>
                <p className="text-sm text-[var(--text-muted)] whitespace-pre-wrap">
                  {latestRevisionLog.note}
                </p>
              </div>
            )}

            {(isUatReview || ticket.status === "DONE") && (
              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  {isUatReview && (
                    <button
                      type="button"
                      disabled={!allPass || submittingDecision}
                      onClick={() => submitDecision("APPROVE")}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--cta-approve-bg)] text-white text-sm font-semibold hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed transition"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      Setujui &amp; Selesai
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={submittingDecision}
                    onClick={() => setShowRevisionForm((v) => !v)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--cta-reject-bg)] text-white text-sm font-semibold hover:brightness-110 transition"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Revisi / Tambahan
                  </button>
                </div>

                {showRevisionForm && (
                  <div className="bg-[var(--bg-surface-2)] border border-[var(--st-rev-border)] rounded-xl p-4 space-y-3">
                    <label
                      htmlFor="uat-revision-note"
                      className="block text-xs font-semibold text-[var(--text-main)]"
                    >
                      Catatan Revisi (otomatis masuk ke daftar tugas Tim DTO)
                    </label>
                    <textarea
                      id="uat-revision-note"
                      rows={3}
                      value={revisionNote}
                      onChange={(e) => setRevisionNote(e.target.value)}
                      placeholder="Jelaskan bagian yang perlu diperbaiki..."
                      className="w-full rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] px-3.5 py-2.5 text-sm text-[var(--text-main)]"
                    />
                    <button
                      type="button"
                      disabled={submittingDecision}
                      onClick={() => submitDecision("REVISION")}
                      className="px-4 py-2 rounded-xl bg-[var(--cta-reject-bg)] text-white text-xs font-bold hover:brightness-110 transition"
                    >
                      Kirim Permintaan Revisi
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        ) : (
          <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 text-sm text-[var(--text-muted)]">
            Tim DTO sedang memproses request ini. Form UAT akan muncul di link ini saat hasil
            siap direview.
          </section>
        )}
      </main>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-semibold shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
