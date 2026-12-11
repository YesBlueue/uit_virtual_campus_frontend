"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import type { NavGroup } from "./nav-config";
import { Logo } from "./logo";
import { cn } from "@/lib/utils";

/**
 * Deep-teal brand rail. Collapse state is owned by the shell rather than here,
 * because the topbar's teal corner block has to match this width.
 *
 * Below the `md` breakpoint the rail is hidden and the same navigation opens as
 * a slide-over drawer from the topbar's menu button (`mobileOpen`).
 */
export function Sidebar({
  groups,
  collapsed,
  onToggle,
  mobileOpen = false,
  onMobileClose,
}: {
  groups: NavGroup[];
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}) {
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onMobileClose?.();
    // Stop the page behind the drawer from scrolling.
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen, onMobileClose]);

  return (
    <>
      {/* Desktop / tablet rail */}
      <nav
        aria-label="Main"
        className={cn(
          "hidden shrink-0 flex-col bg-brand-900 transition-[width] duration-200 motion-reduce:transition-none md:flex",
          collapsed ? "w-16" : "w-(--sidebar-w)",
        )}
      >
        <NavList groups={groups} collapsed={collapsed} />
        <button
          type="button"
          onClick={onToggle}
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

      {/* Phone drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-70 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            aria-label="Close menu"
            onClick={onMobileClose}
            className="absolute inset-0 cursor-default bg-gray-900/40"
          />
          <nav
            aria-label="Main"
            className="absolute inset-y-0 left-0 flex w-[min(288px,85vw)] flex-col bg-brand-900 shadow-lg"
          >
            <div className="flex h-(--topbar-h) shrink-0 items-center justify-between px-3.5">
              <Link href="/" title="UIT Virtual Campus home" onClick={onMobileClose} className="rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                <Logo subtitle onDark dense size={36} />
              </Link>
              <button
                type="button"
                aria-label="Close menu"
                onClick={onMobileClose}
                className="grid size-9 place-items-center rounded-control text-white/70 hover:bg-white/10 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
            <NavList groups={groups} collapsed={false} onNavigate={onMobileClose} />
          </nav>
        </div>
      )}
    </>
  );
}

function NavList({
  groups,
  collapsed,
  onNavigate,
}: {
  groups: NavGroup[];
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <div className="on-dark flex-1 overflow-x-hidden overflow-y-auto p-3">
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
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    // Icon alone is ambiguous, so give it an accessible name and a
                    // native tooltip when the label is hidden.
                    aria-label={collapsed ? item.label : undefined}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      // Taller rows in the phone drawer for easier tapping.
                      "relative flex items-center rounded-control text-body",
                      onNavigate ? "h-11" : "h-9",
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
  );
}
