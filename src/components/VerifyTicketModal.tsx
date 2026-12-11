"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, PauseCircle, X, XCircle } from "lucide-react";
import { ModernSelect } from "@/components/ModernSelect";
import { useDialogA11y } from "@/lib/use-dialog-a11y";
import { getTaskCategory } from "@/lib/workflow";
import type { PublicDtoUser, TaskCategory, Ticket, TicketSummary } from "@/types/domain";

export type VerifyMode = "WORK" | "HOLD" | "REJECT";

interface VerifyTicketModalProps {
  open: boolean;
  mode: VerifyMode;
  ticket: TicketSummary | Ticket | null;
  users: PublicDtoUser[];
  currentUserNik: string;
  onClose: () => void;
  onDone: () => Promise<void> | void;
}

export function VerifyTicketModal({
  open,
  mode,
  ticket,
  users,
  currentUserNik,
  onClose,
  onDone,
}: VerifyTicketModalProps) {
  const dialogRef = useDialogA11y(open, onClose);
  const [activeMode, setActiveMode] = useState<VerifyMode>(mode);
  const [category, setCategory] = useState<TaskCategory>("SPRINT");
  const [executorNik, setExecutorNik] = useState("");
  const [reasonNote, setReasonNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !ticket) return;
    setActiveMode(mode);
    const existingCat = getTaskCategory(ticket);
    setCategory(existingCat || "SPRINT");
    setExecutorNik(ticket.executor_nik || currentUserNik || "");
    setReasonNote("");
    setError("");
  }, [open, ticket, currentUserNik, mode]);

  if (!open || !ticket) return null;

  const allowedModes: VerifyMode[] =
    ticket.status === "IN_PROGRESS"
      ? ["HOLD"]
      : ticket.status === "ON_HOLD"
      ? ["WORK", "REJECT"]
      : ["WORK", "HOLD", "REJECT"];

  const effectiveMode = allowedModes.includes(activeMode) ? activeMode : allowedModes[0];

  const titleText =
    effectiveMode === "WORK"
      ? `Verifikasi & Kerjakan — ${ticket.ticket_id}`
      : effectiveMode === "HOLD"
      ? `Tunda Request — ${ticket.ticket_id}`
      : `Tolak Request — ${ticket.ticket_id}`;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!ticket) return;
    setError("");

    if ((effectiveMode === "HOLD" || effectiveMode === "REJECT") && reasonNote.trim().length < 5) {
      setError(
        effectiveMode === "HOLD"
          ? "Alasan penundaan wajib diisi (min. 5 karakter)."
          : "Alasan penolakan wajib diisi (min. 5 karakter)."
      );
      return;
    }

    setSaving(true);
    try {
      const action =
        effectiveMode === "WORK"
          ? "START_WORK"
          : effectiveMode === "HOLD"
          ? "HOLD_TICKET"
          : "REJECT_TICKET";
      const res = await fetch(`/api/dto/tickets/${ticket.ticket_id}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          version: ticket.version,
          ...(effectiveMode === "WORK"
            ? { task_category: category, executor_nik: executorNik }
            : { reason_note: reasonNote.trim() }),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Gagal memproses verifikasi.");
        return;
      }
      await onDone();
      onClose();
    } catch {
      setError("Koneksi bermasalah saat menyimpan verifikasi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="verify-ticket-modal-title"
        className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-2xl max-w-md w-full p-5 space-y-4 focus:outline-none shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="verify-ticket-modal-title"
              className="text-base font-bold text-[var(--text-main)]"
            >
              {titleText}
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-2">{ticket.title}</p>
          </div>
          <button
            type="button"
            aria-label="Tutup dialog verifikasi"
            disabled={saving}
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {allowedModes.length > 1 && (
          <div
            role="tablist"
            aria-label="Keputusan verifikasi"
            className="grid gap-1.5 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] p-1"
            style={{ gridTemplateColumns: `repeat(${allowedModes.length}, minmax(0, 1fr))` }}
          >
            {allowedModes.map((m) => {
              const selected = effectiveMode === m;
              const label = m === "WORK" ? "Kerjakan" : m === "HOLD" ? "Tunda" : "Tolak";
              const activeClass =
                m === "REJECT"
                  ? "bg-[var(--st-rej-bg)] text-[var(--st-rej-text)] border-[var(--st-rej-border)]"
                  : m === "HOLD"
                  ? "bg-[var(--st-hold-bg)] text-[var(--st-hold-text)] border-[var(--st-hold-border)]"
                  : "bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]";
              return (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    setActiveMode(m);
                    setError("");
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                    selected
                      ? activeClass
                      : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] p-3 text-xs text-[var(--st-rev-text)]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {effectiveMode === "WORK" ? (
            <>
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[var(--text-muted)]">
                  Kategori Pekerjaan
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { value: "SPRINT", label: "Sprint", desc: "Tugas cepat / siklus singkat" },
                      { value: "PROJEK", label: "Projek", desc: "Pengembangan bertahap" },
                    ] as const
                  ).map((opt) => {
                    const active = category === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setCategory(opt.value)}
                        className={`text-left rounded-xl p-3 border transition ${
                          active
                            ? "bg-[var(--bg-surface-2)] border-[var(--accent)] ring-1 ring-[var(--accent)]"
                            : "bg-[var(--bg-surface-2)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
                        }`}
                      >
                        <p className="text-xs font-bold text-[var(--text-main)]">{opt.label}</p>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="vt-pic"
                  className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
                >
                  PIC Pelaksana
                </label>
                <ModernSelect
                  id="vt-pic"
                  size="md"
                  value={executorNik}
                  onChange={setExecutorNik}
                  options={users.map((u) => ({
                    value: u.nik,
                    label: `${u.name} (${u.nik})`,
                  }))}
                />
              </div>
            </>
          ) : (
            <div>
              <label
                htmlFor="vt-reason"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
              >
                {effectiveMode === "HOLD" ? "Alasan Penundaan *" : "Alasan Penolakan *"}
              </label>
              <textarea
                id="vt-reason"
                rows={3}
                value={reasonNote}
                onChange={(e) => setReasonNote(e.target.value)}
                placeholder={
                  effectiveMode === "HOLD"
                    ? "Mis. menunggu konfirmasi definisi data dari unit..."
                    : "Mis. data sudah tersedia di dashboard existing / duplikat..."
                }
                className="w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold hover:brightness-110 disabled:opacity-50 ${
                effectiveMode === "REJECT"
                  ? "bg-[var(--cta-reject-bg)] text-white"
                  : effectiveMode === "HOLD"
                  ? "bg-[var(--st-hold-bg)] border border-[var(--st-hold-border)] text-[var(--st-hold-text)]"
                  : "bg-[var(--accent)] text-[var(--accent-ink)]"
              }`}
            >
              {effectiveMode === "WORK" ? (
                <>
                  Mulai Kerjakan <ArrowRight className="w-3.5 h-3.5" />
                </>
              ) : effectiveMode === "HOLD" ? (
                <>
                  <PauseCircle className="w-3.5 h-3.5" /> Tunda Request
                </>
              ) : (
                <>
                  <XCircle className="w-3.5 h-3.5" /> Tolak Request
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
