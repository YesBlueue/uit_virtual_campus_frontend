"use client";

import type { ReactNode } from "react";
import { Bell, MessageSquare } from "lucide-react";
import { Logo } from "./logo";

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
  onMessages,
  onProfile,
}: {
  userInitials: string;
  notifications?: number;
  messages?: number;
  search?: ReactNode;
  onMessages?: () => void;
  onProfile: () => void;
}) {
  return (
    <header className="flex h-(--topbar-h) shrink-0 items-center gap-4 border-b border-(--border-default) bg-gray-0 px-6">
      <Logo subtitle size={48} />
      <div className="ml-2 max-w-[420px] flex-1">{search}</div>
      <div className="ml-auto flex items-center gap-1">
        <IconButton label="Notifications" count={notifications}>
          <Bell size={18} />
        </IconButton>
        <IconButton label="Messages" count={messages} onClick={onMessages}>
          <MessageSquare size={18} />
        </IconButton>
        <button
          type="button"
          aria-label="Open profile menu"
          onClick={onProfile}
          className="ml-2 grid size-9 cursor-pointer place-items-center rounded-full bg-brand-500 text-small font-medium text-white"
        >
          {userInitials}
        </button>
      </div>
    </header>
  );
}
