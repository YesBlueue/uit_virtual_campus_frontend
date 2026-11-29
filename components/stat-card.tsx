import Link from "next/link";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Label and value share a line: these hold one- or two-digit counts, so a
 * stacked display-size numeral wasted a lot of vertical space above the fold.
 */
export function StatCard({
  icon: Icon,
  label,
  value,
  meta,
  href,
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  meta?: string;
  /** Where the figure comes from. A stat nobody can drill into is decoration. */
  href?: string;
}) {
  const body = (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2 text-small text-muted">
          <Icon size={16} className="shrink-0 text-icon-muted" />
          <span className="truncate">{label}</span>
        </span>
        <span className="text-h2 font-semibold whitespace-nowrap text-heading tabular-nums">
          {value}
        </span>
      </div>
      {meta && <div className="mt-0.5 truncate text-small text-muted">{meta}</div>}
    </>
  );

  const classes = cn(
    "block rounded-card border border-(--border-default) bg-gray-0 px-4 py-3",
    href && "hover:border-brand-300 hover:bg-gray-50",
  );

  return href ? (
    <Link href={href} className={classes}>
      {body}
    </Link>
  ) : (
    <div className={classes}>{body}</div>
  );
}
