"use client";

import { Calendar } from "lucide-react";
import { getCurrentMonthRange, type DateRange } from "@/lib/date-filter";

interface DateRangeFilterProps {
  value: DateRange;
  onChange: (next: DateRange) => void;
  tone?: "default" | "hero";
}

export function DateRangeFilter({ value, onChange, tone = "default" }: DateRangeFilterProps) {
  const isAll = !value.startDate && !value.endDate;
  const isHero = tone === "hero";

  return (
    <div
      className={`flex flex-wrap items-center gap-2 rounded-xl px-3 py-1.5 border ${
        isHero
          ? "bg-white/10 border-white/15"
          : "bg-[var(--bg-surface)] border-[var(--border-subtle)]"
      }`}
    >
      <Calendar
        className={`w-3.5 h-3.5 shrink-0 ${isHero ? "text-[#b3cfe5]" : "text-[var(--accent-bright)]"}`}
      />
      <label
        className={`text-[11px] flex items-center gap-1.5 ${
          isHero ? "text-[#b3cfe5]" : "text-[var(--text-muted)]"
        }`}
      >
        <span>Dari</span>
        <input
          type="date"
          aria-label="Dari tanggal"
          value={value.startDate}
          onChange={(e) => onChange({ ...value, startDate: e.target.value })}
          className={`rounded-lg border px-2 py-1 text-xs ${
            isHero
              ? "bg-white/10 border-white/20 text-white [color-scheme:dark]"
              : "bg-[var(--bg-surface-2)] border-[var(--border-subtle)] text-[var(--text-main)]"
          }`}
        />
      </label>
      <label
        className={`text-[11px] flex items-center gap-1.5 ${
          isHero ? "text-[#b3cfe5]" : "text-[var(--text-muted)]"
        }`}
      >
        <span>s/d</span>
        <input
          type="date"
          aria-label="Sampai tanggal"
          value={value.endDate}
          onChange={(e) => onChange({ ...value, endDate: e.target.value })}
          className={`rounded-lg border px-2 py-1 text-xs ${
            isHero
              ? "bg-white/10 border-white/20 text-white [color-scheme:dark]"
              : "bg-[var(--bg-surface-2)] border-[var(--border-subtle)] text-[var(--text-main)]"
          }`}
        />
      </label>
      <button
        type="button"
        onClick={() => onChange(getCurrentMonthRange())}
        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition ${
          isHero
            ? "bg-white/10 border-white/20 text-white hover:bg-white/20"
            : "bg-[var(--bg-surface-2)] border-[var(--border-subtle)] text-[var(--text-main)] hover:border-[var(--accent)]"
        }`}
      >
        Bulan Ini
      </button>
      <button
        type="button"
        onClick={() => onChange({ startDate: "", endDate: "" })}
        className={`px-2.5 py-1 rounded-lg border text-[11px] transition ${
          isHero
            ? isAll
              ? "bg-white text-[#0a1931] border-white font-semibold"
              : "bg-white/10 border-white/20 text-[#b3cfe5] font-medium hover:text-white"
            : isAll
              ? "bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-medium"
              : "bg-[var(--bg-surface-2)] text-[var(--text-muted)] border-[var(--border-subtle)] font-medium hover:text-[var(--text-main)]"
        }`}
      >
        Semua
      </button>
    </div>
  );
}
