"use client";

import type { ReactNode } from "react";
import { Bell, MessageSquare } from "lucide-react";
import { Logo } from "./logo";
import { cn } from "@/lib/utils";

function IconButton({
  label,
  count,
  onClick,
  children,
}: {
  label: string;
  count?: number;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      data-popover-trigger
      className="relative grid size-9 cursor-pointer place-items-center rounded-control text-icon-muted hover:bg-gray-50 hover:text-ink"
    >
      {children}
      {!!count && (
        <span className="absolute top-1 right-1 grid min-w-4 place-items-center rounded-full bg-brand-500 px-1 text-[10px] leading-4 text-white">
          {count}
        </span>
      )}
    </button>
  );
}

export function Topbar({
  userInitials,
  notifications,
  messages,
  search,
  collapsed,
  onMessages,
  onNotifications,
  onProfile,
}: {
  userInitials: string;
  notifications?: number;
  messages?: number;
  search?: ReactNode;
  /** Matches the rail's width so the teal column runs unbroken to the top corner. */
  collapsed?: boolean;
  onMessages?: () => void;
  onNotifications?: () => void;
  onProfile: () => void;
}) {
  return (
    <header className="flex h-(--topbar-h) shrink-0 items-center bg-gray-0">
      {/* Continues the sidebar's teal up into the top-left corner. */}
      <div
        className={cn(
          "flex h-full shrink-0 items-center bg-brand-900 transition-[width] duration-200 motion-reduce:transition-none",
          // Optically, not mathematically, centred: true centring reads as
          // misaligned against the left-aligned nav beneath it.
          collapsed ? "w-16 justify-center" : "w-(--sidebar-w) px-3.5",
        )}
      >
        {collapsed ? <Logo markOnly size={34} /> : <Logo subtitle onDark dense size={36} />}
      </div>

      <div className="flex h-full min-w-0 flex-1 items-center gap-4 border-b border-(--border-default) px-6">
        <div className="max-w-[420px] flex-1">{search}</div>
        <div className="ml-auto flex items-center gap-1">
          {onNotifications && (
            <IconButton label="Notifications" count={notifications} onClick={onNotifications}>
              <Bell size={18} />
            </IconButton>
          )}
          {onMessages && (
            <IconButton label="Messages" count={messages} onClick={onMessages}>
              <MessageSquare size={18} />
            </IconButton>
          )}
          <button
            type="button"
            aria-label="Open profile menu"
            onClick={onProfile}
            data-popover-trigger
            className="ml-2 grid size-9 cursor-pointer place-items-center rounded-full bg-brand-500 text-small font-medium text-white"
          >
            {userInitials}
          </button>
        </div>
      </div>
    </header>
  );
}
