"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";
import { joinMultiUrls, parseMultiUrls } from "@/lib/workflow";

interface MultiLinkInputProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  addLabel?: string;
  icon?: ReactNode;
  inputClassName?: string;
  disabled?: boolean;
}

export function MultiLinkInput({
  id,
  value,
  onChange,
  placeholder = "Masukkan link...",
  addLabel = "Tambah link",
  icon,
  inputClassName = "w-full rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-main)]",
  disabled = false,
}: MultiLinkInputProps) {
  const initialParsed = parseMultiUrls(value);
  const [rows, setRows] = useState<string[]>(initialParsed.length > 0 ? initialParsed : [""]);
  const lastEmittedRef = useRef<string>(joinMultiUrls(initialParsed));

  useEffect(() => {
    const parsed = parseMultiUrls(value);
    const normalized = joinMultiUrls(parsed);
    if (normalized !== lastEmittedRef.current) {
      lastEmittedRef.current = normalized;
      setRows(parsed.length > 0 ? parsed : [""]);
    }
  }, [value]);

  function commit(nextRows: string[]) {
    const safeRows = nextRows.length > 0 ? nextRows : [""];
    setRows(safeRows);
    const joined = joinMultiUrls(safeRows);
    lastEmittedRef.current = joined;
    onChange(joined);
  }

  function handleRowChange(index: number, nextVal: string) {
    // Support pasting multi-line URLs into an input
    if (/[\r\n]/.test(nextVal)) {
      const pasted = parseMultiUrls(nextVal);
      if (pasted.length > 1) {
        const nextRows = [...rows];
        nextRows.splice(index, 1, ...pasted);
        commit(nextRows);
        return;
      }
    }
    const nextRows = rows.map((r, i) => (i === index ? nextVal : r));
    commit(nextRows);
  }

  function handleAddRow() {
    setRows((prev) => [...prev, ""]);
  }

  function handleRemoveRow(index: number) {
    if (rows.length <= 1) {
      commit([""]);
      return;
    }
    const nextRows = rows.filter((_, i) => i !== index);
    commit(nextRows);
  }

  return (
    <div className="space-y-1.5">
      {rows.map((rowVal, idx) => (
        <div key={idx} className="flex items-center gap-1.5">
          {icon ? (
            <div className="flex-1 flex items-center gap-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 focus-within:border-[var(--accent)] transition-colors min-w-0">
              {icon}
              <input
                id={idx === 0 ? id : undefined}
                aria-label={idx > 0 ? `${placeholder.replace(/\.+$/, "")} ${idx + 1}` : undefined}
                value={rowVal}
                disabled={disabled}
                onChange={(e) => handleRowChange(idx, e.target.value)}
                placeholder={placeholder}
                className="flex-1 bg-transparent font-mono text-xs tracking-[-0.01em] text-[var(--text-main)] placeholder:text-[var(--text-subtle)] focus:outline-none min-w-0"
              />
            </div>
          ) : (
            <input
              id={idx === 0 ? id : undefined}
              aria-label={idx > 0 ? `${placeholder.replace(/\.+$/, "")} ${idx + 1}` : undefined}
              value={rowVal}
              disabled={disabled}
              onChange={(e) => handleRowChange(idx, e.target.value)}
              placeholder={placeholder}
              className={`${inputClassName} flex-1 min-w-0`}
            />
          )}
          {rows.length > 1 && !disabled && (
            <button
              type="button"
              aria-label={`Hapus link ${idx + 1}`}
              onClick={() => handleRemoveRow(idx)}
              className="p-2 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--st-rev-text)] hover:border-[var(--st-rev-border)] transition-colors shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ))}

      {!disabled && (
        <button
          type="button"
          onClick={handleAddRow}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-bright)] hover:underline pt-0.5"
        >
          <Plus className="w-3 h-3" />
          {addLabel}
        </button>
      )}
    </div>
  );
}
