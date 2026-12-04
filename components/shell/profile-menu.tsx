"use client";

import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { Popover } from "./popover";

export type MenuAction = { icon: LucideIcon; label: string; onClick: () => void };

export function ProfileMenu({
  name,
  role,
  profileHref,
  actions,
  onClose,
}: {
  name: string;
  role: string;
  /** The name block is the way into account settings; guests have none. */
  profileHref?: string;
  actions: MenuAction[];
  onClose: () => void;
}) {
  return (
    <Popover onClose={onClose} className="w-60 p-1.5">
      {profileHref ? (
        <Link
          href={profileHref}
          onClick={onClose}
          className="flex items-center gap-2 rounded-control px-3 py-2 hover:bg-gray-50"
        >
          <span className="min-w-0 flex-1">
            <span className="block truncate text-body font-medium text-heading">{name}</span>
            <span className="block truncate text-small text-muted">{role}</span>
          </span>
          <ChevronRight size={16} className="shrink-0 text-icon-muted" />
        </Link>
      ) : (
        <div className="px-3 py-2">
          <span className="block truncate text-body font-medium text-heading">{name}</span>
          <span className="block truncate text-small text-muted">{role}</span>
        </div>
      )}
      <div className="my-1.5 border-b border-(--border-default)" />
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
    </Popover>
  );
}
