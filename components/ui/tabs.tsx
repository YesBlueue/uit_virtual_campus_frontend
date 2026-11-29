"use client";

import { cn } from "@/lib/utils";

export type Tab = { id: string; label: string; count?: number };

export function Tabs({
  tabs,
  activeId,
  onSelect,
  className,
}: {
  tabs: Tab[];
  activeId: string;
  onSelect: (id: string) => void;
  className?: string;
}) {
  return (
    // Scrolls sideways when the tabs don't fit (phones). The divider is an inset
    // shadow rather than a border so the active tab's underline isn't clipped.
    <div
      className={cn(
        "no-scrollbar flex gap-1 overflow-x-auto shadow-[inset_0_-1px_0_var(--border-default)]",
        className,
      )}
    >
      {tabs.map((t) => {
        const active = t.id === activeId;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onSelect(t.id)}
            className={cn(
              "flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-3 py-2 text-body font-medium whitespace-nowrap",
              active
                ? "border-brand-500 text-brand-600"
                : "border-transparent text-muted hover:text-ink",
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-small",
                  active ? "bg-brand-50 text-brand-700" : "bg-gray-100 text-muted",
                )}
              >
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
