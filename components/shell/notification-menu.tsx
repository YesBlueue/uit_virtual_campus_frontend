"use client";

import Link from "next/link";
import { CheckCheck } from "lucide-react";
import { Popover } from "./popover";
import { Button } from "@/components/ui/button";
import type { Notification } from "@/lib/types/notifications";
import { formatNotificationTime, notificationHref } from "@/lib/notifications";
import { cn } from "@/lib/utils";

export function NotificationMenu({
  items,
  role,
  onMarkRead,
  onMarkAllRead,
  onClose,
}: {
  items: Notification[];
  role: "student" | "admin";
  onMarkRead: (id: number) => void;
  onMarkAllRead: () => void;
  onClose: () => void;
}) {
  const unread = items.filter((n) => !n.isRead).length;
  const recentItems = items.slice(0, 8);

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
          {recentItems.map((n) => (
            <li key={n.notificationId}>
              <Link
                href={notificationHref(n, role)}
                onClick={() => {
                  if (!n.isRead) onMarkRead(n.notificationId);
                  onClose();
                }}
                className={cn(
                  "flex gap-2.5 border-b border-(--border-default) px-4 py-3 hover:bg-gray-50",
                  !n.isRead && "bg-brand-50",
                )}
              >
                <span
                  className={cn(
                    "mt-1.5 size-1.5 shrink-0 rounded-full",
                    !n.isRead ? "bg-brand-500" : "bg-transparent",
                  )}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-body font-medium text-heading">{n.title}</span>
                    <span className="shrink-0 text-small text-muted">{formatNotificationTime(n.createdAt)}</span>
                  </span>
                  <span className="line-clamp-2 text-small text-muted">{n.message}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          iconLeft={<CheckCheck size={15} />}
          disabled={unread === 0}
          onClick={onMarkAllRead}
        >
          Mark all read
        </Button>
        <Link
          href={role === "admin" ? "/admin/notifications" : "/student/notifications"}
          onClick={onClose}
          className="text-small font-medium text-brand-600 hover:text-brand-700"
        >
          View all
        </Link>
      </div>
    </Popover>
  );
}
