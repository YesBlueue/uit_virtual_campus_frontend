"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import type { NavGroup } from "./nav-config";
import { cn } from "@/lib/utils";

/**
 * Deep-teal brand rail. Collapses to an icon-only rail; the collapsed state
 * lives here because nothing outside the sidebar needs to know about it —
 * flex handles giving the freed width back to the content area.
 */
export function Sidebar({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <nav
      aria-label="Main"
      className={cn(
        "flex shrink-0 flex-col bg-brand-900 transition-[width] duration-200 motion-reduce:transition-none",
        collapsed ? "w-16" : "w-(--sidebar-w)",
      )}
    >
      <div className="flex-1 overflow-x-hidden overflow-y-auto p-3">
        {groups.map((group, i) => (
          <div key={group.section} className={i > 0 ? "mt-5" : undefined}>
            {/* Collapsed: section names won't fit, so a rule carries the grouping instead. */}
            {collapsed
              ? i > 0 && <div className="mx-2 mb-2 border-t border-white/15" />
              : (
                <div className="mb-1.5 px-3 text-small font-semibold tracking-wider text-white/60 uppercase">
                  {group.section}
                </div>
              )}

            <ul className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const active = pathname === item.href;
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      // Icon alone is ambiguous, so give it an accessible name and a
                      // native tooltip when the label is hidden.
                      aria-label={collapsed ? item.label : undefined}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        "relative flex h-9 items-center rounded-control text-body",
                        collapsed ? "justify-center" : "gap-2.5 px-3",
                        active
                          ? "bg-white/15 font-medium text-white"
                          : "text-white/70 hover:bg-white/10 hover:text-white",
                      )}
                    >
                      <Icon size={17} className="shrink-0" />
                      {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                      {item.badge !== undefined &&
                        (collapsed ? (
                          <span className="absolute top-1.5 right-2.5 size-2 rounded-full bg-brand-300" />
                        ) : (
                          <span className="rounded-full bg-brand-300 px-1.5 py-0.5 text-small leading-none font-medium text-brand-900">
                            {item.badge}
                          </span>
                        ))}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        aria-expanded={!collapsed}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        className={cn(
          "m-3 mt-0 flex h-9 cursor-pointer items-center rounded-control text-body",
          "text-white/70 hover:bg-white/10 hover:text-white",
          collapsed ? "justify-center" : "gap-2.5 px-3",
        )}
      >
        {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
        {!collapsed && "Collapse"}
      </button>
    </nav>
  );
}
