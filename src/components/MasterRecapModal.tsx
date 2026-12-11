"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { useDialogA11y } from "@/lib/use-dialog-a11y";
import type { MasterRecapOptions } from "@/lib/master-data";

type MasterKey =
  | "ruang_lingkup"
  | "jenis_kegiatan"
  | "digitalisasi"
  | "jenis_digital"
  | "analisis";

const MASTER_TABS: Array<{ key: MasterKey; label: string }> = [
  { key: "ruang_lingkup", label: "Ruang Lingkup" },
  { key: "jenis_kegiatan", label: "Jenis Kegiatan" },
  { key: "digitalisasi", label: "Digitalisasi / Pilar" },
  { key: "jenis_digital", label: "Platform / Jenis Digital" },
  { key: "analisis", label: "Analitik" },
];

interface MasterRecapModalProps {
  open: boolean;
  onClose: () => void;
  masterOptions: MasterRecapOptions;
  onSaved: (next: MasterRecapOptions) => void;
}

export function MasterRecapModal({
  open,
  onClose,
  masterOptions,
  onSaved,
}: MasterRecapModalProps) {
  const dialogRef = useDialogA11y(open, onClose);
  const [activeTab, setActiveTab] = useState<MasterKey>("ruang_lingkup");
  const [draft, setDraft] = useState<Record<MasterKey, string[]>>({
    ruang_lingkup: [],
    jenis_kegiatan: [],
    digitalisasi: [],
    jenis_digital: [],
    analisis: [],
  });
  const [newItem, setNewItem] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setDraft({
      ruang_lingkup: [...masterOptions.ruang_lingkup],
      jenis_kegiatan: [...masterOptions.jenis_kegiatan],
      digitalisasi: [...masterOptions.digitalisasi],
      jenis_digital: [...masterOptions.jenis_digital],
      analisis: [...masterOptions.analisis],
    });
    setNewItem("");
    setError("");
  }, [open, masterOptions]);

  if (!open) return null;

  const currentList = draft[activeTab];

  function addItem() {
    const val = newItem.trim();
    if (!val) return;
    if (currentList.some((item) => item.toLowerCase() === val.toLowerCase())) {
      setError(`"${val}" sudah ada di daftar.`);
      return;
    }
    setError("");
    setDraft((prev) => ({
      ...prev,
      [activeTab]: [...prev[activeTab], val],
    }));
    setNewItem("");
  }

  function updateItem(idx: number, val: string) {
    setDraft((prev) => ({
      ...prev,
      [activeTab]: prev[activeTab].map((item, i) => (i === idx ? val : item)),
    }));
  }

  function removeItem(idx: number) {
    setDraft((prev) => ({
      ...prev,
      [activeTab]: prev[activeTab].filter((_, i) => i !== idx),
    }));
  }

  async function handleSave() {
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/dto/master-recap", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal menyimpan master rekapan.");
        return;
      }
      onSaved(json as MasterRecapOptions);
      onClose();
    } catch {
      setError("Koneksi bermasalah saat menyimpan master.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="master-recap-modal-title"
        className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-2xl max-w-2xl w-full p-5 sm:p-6 space-y-4 max-h-[90vh] flex flex-col focus:outline-none shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3.5">
          <div>
            <h2 id="master-recap-modal-title" className="text-base font-bold text-[var(--text-main)]">
              Edit Master Pilihan Rekapan
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Kelola daftar pilihan dropdown pada form tambah &amp; edit rekapan DTO.
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup modal master"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-[var(--bg-surface-2)] p-1.5 rounded-xl border border-[var(--border-subtle)]">
          {MASTER_TABS.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setActiveTab(tab.key);
                  setNewItem("");
                  setError("");
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  active
                    ? "bg-[var(--accent)] text-[var(--accent-ink)] shadow-sm"
                    : "text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
                    active
                      ? "bg-black/15 text-[var(--accent-ink)]"
                      : "bg-[var(--bg-surface)] text-[var(--text-subtle)]"
                  }`}
                >
                  {draft[tab.key].length}
                </span>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="rounded-xl bg-[var(--st-rev-bg)] border border-[var(--st-rev-border)] p-3 text-xs text-[var(--st-rev-text)]">
            {error}
          </div>
        )}

        <div className="flex gap-2">
          <input
            type="text"
            value={newItem}
            onChange={(e) => setNewItem(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addItem();
              }
            }}
            placeholder={`Tambah ${MASTER_TABS.find((t) => t.key === activeTab)?.label ?? "item"} baru...`}
            className="flex-1 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]"
          />
          <button
            type="button"
            onClick={addItem}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)]"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-72">
          {currentList.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] py-6 text-center text-xs text-[var(--text-muted)]">
              Belum ada item pada kategori ini.
            </div>
          ) : (
            currentList.map((item, idx) => (
              <div
                key={`${activeTab}-${idx}`}
                className="flex items-center gap-2 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-2.5 py-1.5 focus-within:border-[var(--accent)] transition-colors"
              >
                <span className="w-6 text-center text-[10px] font-mono font-semibold text-[var(--text-subtle)] shrink-0">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <input
                  type="text"
                  value={item}
                  onChange={(e) => updateItem(idx, e.target.value)}
                  className="flex-1 bg-transparent text-xs text-[var(--text-main)] focus:outline-none py-1"
                />
                <button
                  type="button"
                  aria-label={`Hapus ${item}`}
                  onClick={() => removeItem(idx)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--st-rev-text)] hover:bg-[var(--st-rev-bg)] transition-colors shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-muted)]"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="px-5 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:brightness-110 disabled:opacity-50"
          >
            {saving ? "Menyimpan..." : "Simpan Master"}
          </button>
        </div>
      </div>
    </div>
  );
}
