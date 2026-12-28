"use client";

import { useEffect, useRef, useState } from "react";
import { Calendar, Check, ChevronDown } from "lucide-react";
import { getCurrentMonthRange, type DateRange } from "@/lib/date-filter";

interface PeriodDateFilterProps {
  months: string[];
  monthFilter: string;
  dateRange: DateRange;
  onChange: (next: { monthFilter: string; dateRange: DateRange }) => void;
}

function formatShortIso(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function PeriodDateFilter({
  months,
  monthFilter,
  dateRange,
  onChange,
}: PeriodDateFilterProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const currentMonth = getCurrentMonthRange();
  const isCurrentMonthRange =
    monthFilter === "ALL" &&
    dateRange.startDate === currentMonth.startDate &&
    dateRange.endDate === currentMonth.endDate;
  const isAll = monthFilter === "ALL" && !dateRange.startDate && !dateRange.endDate;
  const isActive = !isAll;

  let displayLabel = "Semua Tanggal";
  if (monthFilter !== "ALL") {
    displayLabel = monthFilter;
  } else if (isCurrentMonthRange) {
    displayLabel = "Bulan Ini";
  } else if (dateRange.startDate && dateRange.endDate) {
    displayLabel = `${formatShortIso(dateRange.startDate)} - ${formatShortIso(dateRange.endDate)}`;
  } else if (dateRange.startDate) {
    displayLabel = `Mulai ${formatShortIso(dateRange.startDate)}`;
  } else if (dateRange.endDate) {
    displayLabel = `s/d ${formatShortIso(dateRange.endDate)}`;
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label="Filter bulan atau tanggal"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center gap-2 rounded-xl bg-[var(--bg-surface)] border px-3 py-2 text-xs transition-colors whitespace-nowrap ${
          open
            ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/20"
            : isActive
              ? "border-[var(--accent)]/60 text-[var(--text-main)] font-medium"
              : "border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-main)]"
        }`}
      >
        <Calendar className="w-3.5 h-3.5 shrink-0 text-[var(--accent-bright)]" />
        <span className="truncate max-w-[175px] font-medium">{displayLabel}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 text-[var(--text-muted)] transition-transform duration-150 ${
            open ? "rotate-180 text-[var(--accent-bright)]" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Filter bulan dan rentang tanggal"
          className="absolute left-0 top-full mt-1.5 z-50 w-[290px] rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-xl p-3 space-y-3"
        >
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                onChange({ monthFilter: "ALL", dateRange: { startDate: "", endDate: "" } });
                setOpen(false);
              }}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                isAll
                  ? "bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-semibold"
                  : "bg-[var(--bg-surface-2)] border-[var(--border-subtle)] text-[var(--text-main)] hover:border-[var(--accent)]"
              }`}
            >
              Semua
            </button>
            <button
              type="button"
              onClick={() => {
                onChange({ monthFilter: "ALL", dateRange: getCurrentMonthRange() });
                setOpen(false);
              }}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                isCurrentMonthRange
                  ? "bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-semibold"
                  : "bg-[var(--bg-surface-2)] border-[var(--border-subtle)] text-[var(--text-main)] hover:border-[var(--accent)]"
              }`}
            >
              Bulan Ini
            </button>
          </div>

          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold text-[var(--text-muted)]">
              Rentang Tanggal
            </span>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-[11px] text-[var(--text-muted)]">
                <span>Dari</span>
                <input
                  type="date"
                  aria-label="Dari tanggal"
                  value={dateRange.startDate}
                  onChange={(e) =>
                    onChange({
                      monthFilter: "ALL",
                      dateRange: { ...dateRange, startDate: e.target.value },
                    })
                  }
                  className="w-full rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-2 py-1.5 text-xs text-[var(--text-main)]"
                />
              </label>
              <label className="space-y-1 text-[11px] text-[var(--text-muted)]">
                <span>s/d</span>
                <input
                  type="date"
                  aria-label="Sampai tanggal"
                  value={dateRange.endDate}
                  onChange={(e) =>
                    onChange({
                      monthFilter: "ALL",
                      dateRange: { ...dateRange, endDate: e.target.value },
                    })
                  }
                  className="w-full rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-2 py-1.5 text-xs text-[var(--text-main)]"
                />
              </label>
            </div>
          </div>

          {months.length > 0 && (
            <div className="space-y-1.5 pt-1 border-t border-[var(--border-subtle)]">
              <span className="block text-[11px] font-semibold text-[var(--text-muted)]">
                Pilih Bulan
              </span>
              <div className="max-h-40 overflow-y-auto space-y-0.5 pr-0.5">
                {months.map((m) => {
                  const selected = monthFilter === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        onChange({ monthFilter: m, dateRange: { startDate: "", endDate: "" } });
                        setOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors ${
                        selected
                          ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
                          : "text-[var(--text-main)] hover:bg-[var(--bg-surface-2)]"
                      }`}
                    >
                      <span className="truncate">{m}</span>
                      {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
