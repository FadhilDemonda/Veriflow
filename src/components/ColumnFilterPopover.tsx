"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Filter, Search, X } from "lucide-react";
import type {
  ColumnFilterRule,
  RecapColumnOption,
} from "@/lib/recap-table";

interface ColumnFilterPopoverProps {
  label: string;
  options: RecapColumnOption[];
  rule?: ColumnFilterRule;
  onApply: (next: ColumnFilterRule | null) => void;
}

const POPOVER_WIDTH = 280;

export function ColumnFilterPopover({
  label,
  options,
  rule,
  onApply,
}: ColumnFilterPopoverProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; flipUp: boolean }>({
    top: 0,
    left: 0,
    flipUp: false,
  });
  const [draftSelected, setDraftSelected] = useState<Set<string>>(() => new Set());
  const [search, setSearch] = useState("");

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const isActive = Boolean(rule && rule.values.length > 0);

  const updatePosition = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect || typeof window === "undefined") return;
    const spaceBelow = window.innerHeight - rect.bottom - 10;
    const spaceAbove = rect.top - 10;
    const flipUp = spaceBelow < 340 && spaceAbove > spaceBelow;
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - POPOVER_WIDTH - 8));
    const top = flipUp ? rect.top - 6 : rect.bottom + 6;
    setPos({ top, left, flipUp });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const timer = window.setTimeout(() => searchInputRef.current?.focus(), 0);

    function handleMouseDown(e: MouseEvent) {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, updatePosition]);

  function handleToggleOpen() {
    if (open) {
      setOpen(false);
      return;
    }
    setDraftSelected(
      isActive && rule
        ? new Set(rule.values)
        : new Set(options.map((o) => o.value))
    );
    setSearch("");
    updatePosition();
    setOpen(true);
  }

  const visibleOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) => opt.label.toLowerCase().includes(q) || opt.value.toLowerCase().includes(q)
    );
  }, [options, search]);

  function toggleValue(val: string) {
    setDraftSelected((prev) => {
      const next = new Set(prev);
      if (next.has(val)) next.delete(val);
      else next.add(val);
      return next;
    });
  }

  function selectAllVisible() {
    setDraftSelected((prev) => {
      const next = new Set(prev);
      for (const opt of visibleOptions) {
        next.add(opt.value);
      }
      return next;
    });
  }

  function clearAllDraft() {
    setDraftSelected(new Set());
  }

  function handleApply() {
    const allSelected =
      options.length > 0 && options.every((o) => draftSelected.has(o.value));
    if (allSelected || draftSelected.size === 0) {
      onApply(null);
    } else {
      onApply({
        mode: "include",
        values: Array.from(draftSelected),
      });
    }
    setOpen(false);
  }

  const popover =
    open && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={`Filter kolom ${label}`}
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              width: POPOVER_WIDTH,
              transform: pos.flipUp ? "translateY(-100%)" : undefined,
            }}
            className="z-[70] rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl text-[var(--text-main)] overflow-hidden"
          >
            <div className="flex items-center justify-between px-3 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-2)]">
              <span className="text-xs font-bold truncate">Filter: {label}</span>
              <button
                type="button"
                aria-label={`Tutup filter ${label}`}
                onClick={() => setOpen(false)}
                className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-2.5 space-y-2.5">
              <div className="flex items-center gap-1.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-2.5 py-1.5 focus-within:border-[var(--accent)]">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nilai..."
                  aria-label={`Cari nilai kolom ${label}`}
                  className="w-full bg-transparent text-xs text-[var(--text-main)] placeholder:text-[var(--text-subtle)] focus:outline-none min-w-0"
                />
                {search && (
                  <button
                    type="button"
                    aria-label="Hapus pencarian nilai"
                    onClick={() => {
                      setSearch("");
                      searchInputRef.current?.focus();
                    }}
                    className="text-[var(--text-muted)] hover:text-[var(--text-main)] shrink-0"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between text-[11px] px-0.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={selectAllVisible}
                    className="font-medium text-[var(--accent-bright)] hover:underline"
                  >
                    Pilih Semua
                  </button>
                  <span className="text-[var(--border-strong)]">•</span>
                  <button
                    type="button"
                    onClick={clearAllDraft}
                    className="font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:underline"
                  >
                    Bersihkan
                  </button>
                </div>
                <span className="text-[var(--text-muted)] tabular-nums">
                  {draftSelected.size} dipilih
                </span>
              </div>

              <div className="max-h-52 overflow-y-auto space-y-0.5 pr-0.5 border border-[var(--border-subtle)] rounded-lg p-1 bg-[var(--bg-surface-2)]/40">
                {visibleOptions.length === 0 ? (
                  <p className="py-4 text-center text-[11px] text-[var(--text-muted)]">
                    Tidak ada nilai yang cocok.
                  </p>
                ) : (
                  visibleOptions.map((opt) => {
                    const checked = draftSelected.has(opt.value);
                    return (
                      <label
                        key={opt.value || "__EMPTY__"}
                        className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-md hover:bg-[var(--bg-surface-2)] cursor-pointer text-xs"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleValue(opt.value)}
                            className="rounded border-[var(--border-strong)] accent-[var(--accent)] shrink-0"
                          />
                          <span
                            className={`truncate ${
                              opt.value === ""
                                ? "italic text-[var(--text-muted)]"
                                : "text-[var(--text-main)]"
                            }`}
                          >
                            {opt.label}
                          </span>
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface-2)] text-[var(--text-muted)] tabular-nums shrink-0">
                          {opt.count}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>

              <div className="flex items-center justify-end pt-1">
                <button
                  type="button"
                  onClick={handleApply}
                  className="px-3.5 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-[11px] font-semibold hover:brightness-110"
                >
                  Terapkan
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Filter kolom ${label}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={handleToggleOpen}
        title={
          isActive
            ? `Filter aktif (${rule?.values.length} nilai)`
            : `Filter ${label}`
        }
        className={`relative inline-flex items-center justify-center p-1 rounded-md transition-colors ${
          isActive
            ? "bg-white/20 text-[#7cc4fa] hover:bg-white/30"
            : "text-white/60 hover:text-white hover:bg-white/10"
        }`}
      >
        <Filter className="w-3 h-3" />
        {isActive && (
          <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-[#7cc4fa]" />
        )}
      </button>
      {popover}
    </>
  );
}
