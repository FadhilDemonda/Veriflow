"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";

export interface ModernSelectOption {
  value: string;
  label: string;
  description?: string;
}

interface ModernSelectProps {
  id?: string;
  ariaLabel?: string;
  value: string;
  onChange: (value: string) => void;
  options: ModernSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  searchable?: boolean;
  disabled?: boolean;
  className?: string;
  size?: "sm" | "md";
  allowCustom?: boolean;
  clearable?: boolean;
}

export function ModernSelect({
  id,
  ariaLabel,
  value,
  onChange,
  options,
  placeholder = "Pilih...",
  searchPlaceholder = "Cari...",
  searchable = true,
  disabled = false,
  className = "",
  size = "sm",
  allowCustom = false,
  clearable = false,
}: ModernSelectProps) {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [listMaxHeight, setListMaxHeight] = useState<number>(288);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const autoId = useId();
  const listboxId = `${id ?? autoId}-listbox`;

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!searchable || !q) return options;
    return options.filter(
      (opt) => opt.label.toLowerCase().includes(q) || opt.value.toLowerCase().includes(q)
    );
  }, [options, search, searchable]);

  function updatePlacement() {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect || typeof window === "undefined") return;
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const shouldFlip = spaceBelow < 320 && spaceAbove > spaceBelow;
    const avail = shouldFlip ? spaceAbove : spaceBelow;
    const searchAllowance = searchable ? 56 : 12;
    setOpenUpward(shouldFlip);
    setListMaxHeight(Math.max(120, Math.min(288, Math.floor(avail - searchAllowance))));
  }

  useEffect(() => {
    if (!open) return;
    updatePlacement();
    function handleOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    window.addEventListener("resize", updatePlacement);
    window.addEventListener("scroll", updatePlacement, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("resize", updatePlacement);
      window.removeEventListener("scroll", updatePlacement, true);
    };
  }, [open, searchable]);

  useEffect(() => {
    if (!open) return;
    if (searchable) {
      searchInputRef.current?.focus();
    } else if (activeIndex >= 0) {
      optionRefs.current[activeIndex]?.focus();
    }
  }, [open, searchable]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    if (searchable) {
      optionRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
    } else {
      optionRefs.current[activeIndex]?.focus();
    }
  }, [open, activeIndex, searchable]);

  function openSelect(initialIndex?: number) {
    if (options.length === 0) return;
    updatePlacement();
    setSearch("");
    const idx =
      initialIndex !== undefined
        ? Math.max(0, Math.min(initialIndex, options.length - 1))
        : Math.max(
            0,
            options.findIndex((o) => o.value === value)
          );
    setActiveIndex(idx);
    setOpen(true);
  }

  function selectOption(opt: ModernSelectOption) {
    onChange(opt.value);
    setOpen(false);
    setSearch("");
    triggerRef.current?.focus();
  }

  function handleTriggerKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled || options.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      const idx = options.findIndex((o) => o.value === value);
      openSelect(idx >= 0 ? idx : 0);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const idx = options.findIndex((o) => o.value === value);
      openSelect(idx >= 0 ? idx : options.length - 1);
    }
  }

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      setActiveIndex((prev) => (prev + 1) % filteredOptions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      setActiveIndex((prev) => (prev - 1 + filteredOptions.length) % filteredOptions.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeIndex >= 0 && filteredOptions[activeIndex]) {
        selectOption(filteredOptions[activeIndex]);
      } else if (filteredOptions.length === 1) {
        selectOption(filteredOptions[0]);
      }
    }
  }

  function handleOptionKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, idx: number) {
    if (filteredOptions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((idx + 1) % filteredOptions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((idx - 1 + filteredOptions.length) % filteredOptions.length);
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActiveIndex(filteredOptions.length - 1);
    }
  }

  const selected = options.find((o) => o.value === value);
  const padClass = size === "md" ? "px-3.5 py-2.5 text-sm" : "px-3 py-2 text-xs";

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onKeyDown={handleTriggerKeyDown}
        onClick={() => {
          if (disabled) return;
          if (open) {
            setOpen(false);
          } else {
            openSelect();
          }
        }}
        className={`w-full flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface)] border transition-colors text-left ${padClass} ${
          open
            ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/20"
            : "border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
        } ${disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
      >
        <span
          className={`truncate ${
            selected ? "text-[var(--text-main)] font-medium" : "text-[var(--text-subtle)]"
          }`}
        >
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-[var(--text-muted)] transition-transform duration-150 ${
            open ? "rotate-180 text-[var(--accent-bright)]" : ""
          }`}
        />
      </button>

      {open && (
        <div
          className={`absolute left-0 z-50 min-w-full w-max max-w-[min(26rem,85vw)] rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-xl overflow-hidden ${
            openUpward ? "bottom-full mb-1.5" : "top-full mt-1.5"
          }`}
        >
          {searchable && (
            <div className="p-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <div className="flex items-center gap-1.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-2.5 py-1.5 focus-within:border-[var(--accent)]">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setActiveIndex(0);
                  }}
                  onKeyDown={handleSearchKeyDown}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  aria-controls={listboxId}
                  aria-activedescendant={
                    activeIndex >= 0 && filteredOptions[activeIndex]
                      ? `${listboxId}-opt-${activeIndex}`
                      : undefined
                  }
                  className="w-full bg-transparent text-xs text-[var(--text-main)] placeholder:text-[var(--text-subtle)] focus:outline-none min-w-0"
                />
                {search && (
                  <button
                    type="button"
                    aria-label="Hapus pencarian"
                    onClick={() => {
                      setSearch("");
                      setActiveIndex(0);
                      searchInputRef.current?.focus();
                    }}
                    className="text-[var(--text-muted)] hover:text-[var(--text-main)] shrink-0"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          <ul
            id={listboxId}
            role="listbox"
            style={{ maxHeight: `${listMaxHeight}px` }}
            className="overflow-y-auto p-1 space-y-0.5"
          >
            {clearable && value && (
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onChange("");
                    setOpen(false);
                    setSearch("");
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg text-xs text-[var(--text-muted)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--text-main)] text-left"
                >
                  <span>-- Kosongkan pilihan --</span>
                </button>
              </li>
            )}
            {filteredOptions.length === 0 && !(allowCustom && search.trim()) ? (
              <li className="px-3 py-2 text-xs text-[var(--text-muted)]">
                {options.length === 0 ? "Tidak ada pilihan" : "Tidak ada hasil yang cocok"}
              </li>
            ) : (
              filteredOptions.map((opt, idx) => {
                const selectedItem = opt.value === value;
                const highlighted = idx === activeIndex;
                return (
                  <li
                    key={opt.value}
                    id={`${listboxId}-opt-${idx}`}
                    role="option"
                    aria-selected={selectedItem}
                  >
                    <button
                      ref={(el) => {
                        optionRefs.current[idx] = el;
                      }}
                      type="button"
                      title={opt.description}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onKeyDown={(e) => handleOptionKeyDown(e, idx)}
                      onClick={() => selectOption(opt)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs text-left transition-colors ${
                        selectedItem
                          ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
                          : highlighted
                            ? "bg-[var(--bg-surface-2)] text-[var(--text-main)]"
                            : "text-[var(--text-main)] hover:bg-[var(--bg-surface-2)]"
                      }`}
                    >
                      <span className="leading-snug">{opt.label}</span>
                      {selectedItem && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  </li>
                );
              })
            )}
            {allowCustom &&
              search.trim() &&
              !options.some((o) => o.value.toLowerCase() === search.trim().toLowerCase()) && (
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(search.trim());
                      setOpen(false);
                      setSearch("");
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[var(--accent-bright)] hover:bg-[var(--bg-surface-2)] text-left"
                  >
                    <span>Gunakan &ldquo;{search.trim()}&rdquo;</span>
                  </button>
                </li>
              )}
          </ul>
        </div>
      )}
    </div>
  );
}
