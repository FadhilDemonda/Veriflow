"use client";

import { Calendar } from "lucide-react";
import { getCurrentMonthRange, type DateRange } from "@/lib/date-filter";

interface DateRangeFilterProps {
  value: DateRange;
  onChange: (next: DateRange) => void;
}

export function DateRangeFilter({ value, onChange }: DateRangeFilterProps) {
  const isAll = !value.startDate && !value.endDate;

  return (
    <div className="flex flex-wrap items-center gap-2 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-1.5">
      <Calendar className="w-3.5 h-3.5 text-[var(--accent-bright)] shrink-0" />
      <label className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
        <span>Dari</span>
        <input
          type="date"
          aria-label="Dari tanggal"
          value={value.startDate}
          onChange={(e) => onChange({ ...value, startDate: e.target.value })}
          className="rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-2 py-1 text-xs text-[var(--text-main)]"
        />
      </label>
      <label className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
        <span>s/d</span>
        <input
          type="date"
          aria-label="Sampai tanggal"
          value={value.endDate}
          onChange={(e) => onChange({ ...value, endDate: e.target.value })}
          className="rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-2 py-1 text-xs text-[var(--text-main)]"
        />
      </label>
      <button
        type="button"
        onClick={() => onChange(getCurrentMonthRange())}
        className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-main)] hover:border-[var(--accent)]"
      >
        Bulan Ini
      </button>
      <button
        type="button"
        onClick={() => onChange({ startDate: "", endDate: "" })}
        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium ${
          isAll
            ? "bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]"
            : "bg-[var(--bg-surface-2)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-main)]"
        }`}
      >
        Semua
      </button>
    </div>
  );
}
