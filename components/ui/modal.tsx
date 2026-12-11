"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Built on the native <dialog> element: it gives us the top-layer, the
 * backdrop, focus trapping and Esc-to-close for free — no modal library.
 */
export function Modal({
  open,
  title,
  description,
  onClose,
  footer,
  sheet,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  footer?: ReactNode;
  /** On phones, slide up from the bottom edge (like a share sheet) instead of floating mid-screen. */
  sheet?: boolean;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // Clicks land on the dialog itself only when they hit the backdrop.
        if (e.target === ref.current) onClose();
      }}
      className={cn(
        "m-auto w-[480px] max-w-[calc(100vw-32px)] rounded-card border border-(--border-default) bg-gray-0 p-0 shadow-md backdrop:bg-gray-900/40",
        sheet && "max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none max-sm:rounded-t-[20px] max-sm:pb-[env(safe-area-inset-bottom)]",
      )}
    >
      <div className="flex items-start justify-between gap-4 p-6 pb-4">
        <div>
          <div className="text-h3 font-semibold text-heading">{title}</div>
          {description && <div className="mt-1 text-body text-muted">{description}</div>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="cursor-pointer text-icon-muted hover:text-ink"
        >
          <X size={18} />
        </button>
      </div>
      <div className="px-6">{children}</div>
      {footer && (
        <div className="mt-2 flex justify-end gap-2 border-t border-(--border-default) p-4">
          {footer}
        </div>
      )}
    </dialog>
  );
}
