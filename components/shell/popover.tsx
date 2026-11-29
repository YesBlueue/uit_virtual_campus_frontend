"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * A panel hung off the topbar. Closes on outside click and Esc.
 *
 * Clicks on an element marked `data-popover-trigger` are ignored here, so the
 * button that opened the panel can close it: without that, the outside-click
 * handler closes on mousedown and the trigger's own click reopens it.
 */
export function Popover({
  onClose,
  className,
  children,
}: {
  onClose: () => void;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (ref.current?.contains(target)) return;
      if (target.closest("[data-popover-trigger]")) return;
      onClose();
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
      className={cn(
        "absolute top-14 right-3 z-60 max-w-[calc(100vw-1.5rem)] overflow-hidden md:right-6 rounded-card border border-(--border-default) bg-gray-0 shadow-sm",
        className,
      )}
    >
      {children}
    </div>
  );
}
