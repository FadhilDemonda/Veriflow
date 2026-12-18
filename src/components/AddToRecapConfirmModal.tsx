"use client";

import { CheckCircle2, X } from "lucide-react";
import { useDialogA11y } from "@/lib/use-dialog-a11y";

interface AddToRecapConfirmModalProps {
  open: boolean;
  ticketId: string;
  ticketTitle: string;
  isMaintenance?: boolean;
  onLater: () => void;
  onConfirm: () => void;
}

/**
 * Compact confirmation dialog prompting the user to add a newly completed ticket to Rekapan DTO.
 */
export function AddToRecapConfirmModal({
  open,
  ticketId,
  ticketTitle,
  isMaintenance = false,
  onLater,
  onConfirm,
}: AddToRecapConfirmModalProps) {
  const dialogRef = useDialogA11y(open, onLater);

  if (!open) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onLater();
      }}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-recap-confirm-title"
        className="max-w-md w-full rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] p-5 space-y-4 shadow-2xl focus:outline-none"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[var(--st-done-bg)] border border-[var(--st-done-border)] text-[var(--st-done-text)] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </span>
            <div>
              <h2
                id="add-recap-confirm-title"
                className="text-base font-bold text-[var(--text-main)]"
              >
                {isMaintenance ? "Update / Maintenance Selesai!" : "Tiket Selesai!"}
              </h2>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup konfirmasi rekapan"
            onClick={onLater}
            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 text-xs">
          <div className="rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 space-y-1">
            <span className="font-mono font-bold text-[var(--accent-bright)]">{ticketId}</span>
            <p className="text-sm font-semibold text-[var(--text-main)] line-clamp-2">
              {ticketTitle}
            </p>
          </div>
          <p className="text-[var(--text-muted)] leading-relaxed">
            Mau langsung tambahkan ke Rekapan DTO sekarang? Data tiket akan otomatis terisi di
            form.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onLater}
            className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
          >
            Nanti Saja
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110 transition"
          >
            Tambah ke Rekapan
          </button>
        </div>
      </div>
    </div>
  );
}
