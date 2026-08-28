"use client";

import { useEffect, useRef } from "react";
import type { LucideIcon } from "lucide-react";

export type MenuAction = { icon: LucideIcon; label: string; onClick: () => void };

export function ProfileMenu({
  name,
  role,
  actions,
  onClose,
}: {
  name: string;
  role: string;
  actions: MenuAction[];
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  // The prototype skipped this; production closes on outside click and Esc.
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="absolute top-14 right-6 z-60 w-60 rounded-card border border-(--border-default) bg-gray-0 p-1.5 shadow-sm"
    >
      <div className="mb-1.5 border-b border-(--border-default) px-3 pt-2 pb-2.5">
        <div className="text-body font-medium text-heading">{name}</div>
        <div className="text-small text-muted">{role}</div>
      </div>
      {actions.map(({ icon: Icon, label, onClick }) => (
        <button
          key={label}
          type="button"
          onClick={() => {
            onClick();
            onClose();
          }}
          className="flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-control px-3 text-left text-body text-ink hover:bg-gray-50"
        >
          <Icon size={16} className="text-icon-muted" />
          {label}
        </button>
      ))}
    </div>
  );
}
