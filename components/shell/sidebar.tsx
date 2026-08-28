"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavEntry } from "./nav-config";
import { cn } from "@/lib/utils";

export function Sidebar({ items }: { items: NavEntry[] }) {
  const pathname = usePathname();

  return (
    <nav className="w-(--sidebar-w) shrink-0 border-r border-(--border-default) bg-gray-0 p-3">
      <ul className="flex flex-col gap-0.5">
        {items.map((item, i) => {
          if ("section" in item) {
            return (
              <li
                key={item.section}
                className="mt-4 mb-1 px-3 text-small font-medium tracking-wide text-muted uppercase"
              >
                {item.section}
              </li>
            );
          }
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <li key={i}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-9 items-center gap-2.5 rounded-control px-3 text-body",
                  active
                    ? "bg-brand-50 font-medium text-brand-700"
                    : "text-ink hover:bg-gray-50",
                )}
              >
                <Icon size={16} className={active ? "text-brand-600" : "text-icon-muted"} />
                <span className="flex-1 truncate">{item.label}</span>
                {item.badge !== undefined && (
                  <span className="rounded-full bg-brand-500 px-1.5 py-0.5 text-small leading-none text-white">
                    {item.badge}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
