"use client";

import Link from "next/link";
import { Popover } from "./popover";
import type { Notification } from "@/lib/data";
import { cn } from "@/lib/utils";

export function NotificationMenu({
  items,
  onClose,
}: {
  items: Notification[];
  onClose: () => void;
}) {
  const unread = items.filter((n) => n.unread).length;

  return (
    <Popover onClose={onClose} className="w-80">
      <div className="flex items-baseline justify-between gap-3 border-b border-(--border-default) px-4 py-3">
        <span className="text-body font-medium text-heading">Notifications</span>
        {unread > 0 && <span className="text-small text-muted">{unread} unread</span>}
      </div>

      {items.length === 0 ? (
        <p className="px-4 py-8 text-center text-body text-muted">You&apos;re all caught up.</p>
      ) : (
        <ul className="max-h-80 overflow-y-auto">
          {items.map((n) => (
            <li key={n.id}>
              <Link
                href={n.href}
                onClick={onClose}
                className={cn(
                  "flex gap-2.5 border-b border-(--border-default) px-4 py-3 hover:bg-gray-50",
                  n.unread && "bg-brand-50",
                )}
              >
                <span
                  className={cn(
                    "mt-1.5 size-1.5 shrink-0 rounded-full",
                    n.unread ? "bg-brand-500" : "bg-transparent",
                  )}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-body font-medium text-heading">{n.title}</span>
                    <span className="shrink-0 text-small text-muted">{n.time}</span>
                  </span>
                  <span className="block text-small text-muted">{n.detail}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Popover>
  );
}
