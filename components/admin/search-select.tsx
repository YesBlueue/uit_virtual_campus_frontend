"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface SearchOption {
  value: number;
  label: string;
  /** Extra text after the label, e.g. "free" / "used by Y1-B". */
  hint?: string;
  hintTone?: "success" | "warning";
}

/**
 * Type-to-filter picker: much faster than a long <select> when there are
 * dozens of subjects or 100+ rooms. Enter picks the first match.
 */
export function SearchSelect({
  options,
  value,
  onChange,
  placeholder,
  autoFocus,
  label,
}: {
  options: SearchOption[];
  value: number | null;
  onChange: (value: number) => void;
  placeholder?: string;
  autoFocus?: boolean;
  label: string;
}) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  // The Modal moves focus to itself when it opens, so a plain `autoFocus`
  // attribute loses; focus once the dialog has settled instead.
  useEffect(() => {
    if (!autoFocus) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 60);
    return () => clearTimeout(timer);
  }, [autoFocus]);
  const selected = options.find((o) => o.value === value) ?? null;
  const [query, setQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const text = query ?? selected?.label ?? "";

  const matches = useMemo(() => {
    const q = (query ?? "").trim().toLowerCase();
    const list = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
    return list.slice(0, 8);
  }, [options, query]);

  const pick = (option: SearchOption) => {
    onChange(option.value);
    setQuery(null);
    setOpen(false);
  };

  return (
    <div>
      <div className="relative">
      <input
        ref={inputRef}
        aria-label={label}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        value={text}
        placeholder={placeholder}
        onFocus={(e) => {
          setOpen(true);
          e.target.select();
        }}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && matches[0]) {
            e.preventDefault();
            pick(matches[0]);
          }
          if (e.key === "Escape") setOpen(false);
        }}
        className="h-9 w-full rounded-control border border-(--border-default) bg-gray-0 px-3 text-body text-heading placeholder:text-muted hover:border-gray-300"
      />
      {selected?.hint && query === null && (
        <span
          className={cn(
            "pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-small",
            selected.hintTone === "warning" ? "text-warning" : "text-success",
          )}
        >
          {selected.hint}
        </span>
      )}
      </div>
      {open && matches.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="mt-1 max-h-56 w-full overflow-y-auto rounded-control border border-(--border-default) bg-gray-0 py-1"
        >
          {matches.map((o) => (
            <li key={o.value} role="option" aria-selected={o.value === value}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(o)}
                className={cn(
                  "flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left text-body hover:bg-gray-50",
                  o.value === value && "bg-brand-50",
                )}
              >
                <span className="truncate text-heading">{o.label}</span>
                {o.hint && (
                  <span className={cn("shrink-0 text-small", o.hintTone === "warning" ? "text-warning" : "text-success")}>
                    {o.hint}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
