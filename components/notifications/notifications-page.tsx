"use client";

import Link from "next/link";
import { Check, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shell/page-header";
import { formatNotificationTime, notificationHref, useNotifications } from "@/lib/notifications";
import { cn } from "@/lib/utils";

export function NotificationsPage({ role }: { role: "student" | "admin" }) {
  const notifications = useNotifications();

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications"
        description="Recent campus updates, requests, and event changes."
        actions={
          <Button
            type="button"
            variant="secondary"
            iconLeft={<CheckCheck size={16} />}
            disabled={notifications.unreadCount === 0}
            onClick={notifications.markAllRead}
          >
            Mark all read
          </Button>
        }
      />

      <div className="overflow-hidden rounded-card border border-(--border-default) bg-gray-0">
        {notifications.loading ? (
          <div aria-busy="true" className="divide-y divide-(--border-default)">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex gap-3 px-5 py-4">
                <div className="skeleton size-8 shrink-0 rounded-full" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-3.5 w-2/5 rounded" />
                  <div className="skeleton h-3 w-4/5 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : notifications.items.length === 0 ? (
          <p className="px-5 py-8 text-center text-body text-muted">You&apos;re all caught up.</p>
        ) : (
          <ul>
            {notifications.items.map((notification) => (
              <li key={notification.notificationId} className="border-b border-(--border-default) last:border-b-0">
                <Link
                  href={notificationHref(notification, role)}
                  onClick={() => {
                    if (!notification.isRead) notifications.markRead(notification.notificationId);
                  }}
                  className={cn(
                    "flex gap-3 px-5 py-4 hover:bg-gray-50",
                    !notification.isRead && "bg-brand-50",
                  )}
                >
                  <span
                    className={cn(
                      "mt-2 size-2 shrink-0 rounded-full",
                      notification.isRead ? "bg-transparent" : "bg-brand-500",
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-heading">{notification.title}</span>
                      {notification.isRead ? (
                        <Badge tone="neutral">Read</Badge>
                      ) : (
                        <Badge tone="brand">Unread</Badge>
                      )}
                    </span>
                    <span className="mt-1 block text-body text-muted">{notification.message}</span>
                    <span className="mt-2 block text-small text-muted">
                      {formatNotificationTime(notification.createdAt)}
                    </span>
                  </span>
                  {!notification.isRead && <Check className="mt-1 shrink-0 text-brand-500" size={16} />}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
