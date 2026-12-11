"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Bell, Menu, MessageSquare } from "lucide-react";
import { Logo } from "./logo";
import { mediaUrl } from "@/lib/media";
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
  userImage,
  notifications,
  messages,
  search,
  collapsed,
  onMessages,
  onNotifications,
  onProfile,
  onMenu,
}: {
  userInitials: string;
  /** Profile photo; the initials show when there is none. */
  userImage?: string | null;
  notifications?: number;
  messages?: number;
  search?: ReactNode;
  /** Matches the rail's width so the teal column runs unbroken to the top corner. */
  collapsed?: boolean;
  onMessages?: () => void;
  onNotifications?: () => void;
  onProfile: () => void;
  /** Opens the navigation drawer on phones (the rail is hidden below `md`). */
  onMenu?: () => void;
}) {
  return (
    <header className="flex h-(--topbar-h) shrink-0 items-center bg-gray-0">
      {/* Continues the sidebar's teal up into the top-left corner. */}
      <div
        className={cn(
          "hidden h-full shrink-0 items-center bg-brand-900 transition-[width] md:flex duration-200 motion-reduce:transition-none",
          // Optically, not mathematically, centred: true centring reads as
          // misaligned against the left-aligned nav beneath it.
          collapsed ? "w-16 justify-center" : "w-(--sidebar-w) px-3.5",
        )}
      >
        {/* The logo goes to the home page (uit-virtualcampus.com). */}
        <Link href="/" title="UIT Virtual Campus home" className="rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
          {collapsed ? <Logo markOnly size={34} /> : <Logo subtitle onDark dense size={36} />}
        </Link>
      </div>

      <div className="flex h-full min-w-0 flex-1 items-center gap-2 border-b border-(--border-default) px-3 md:gap-4 md:px-6">
        {onMenu && (
          <button
            type="button"
            aria-label="Open menu"
            onClick={onMenu}
            className="grid size-9 shrink-0 place-items-center rounded-control text-ink hover:bg-gray-50 md:hidden"
          >
            <Menu size={20} />
          </button>
        )}
        <div className="min-w-0 max-w-[420px] flex-1">{search}</div>
        <div className="ml-auto flex shrink-0 items-center gap-1">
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
            className="ml-1 grid size-9 cursor-pointer overflow-hidden md:ml-2 place-items-center rounded-full bg-brand-500 text-small font-medium text-white"
          >
            {userImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={mediaUrl(userImage)} alt="" className="size-full object-cover" />
            ) : (
              userInitials
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
