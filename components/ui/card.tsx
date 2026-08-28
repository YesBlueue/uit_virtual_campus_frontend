import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Card({
  padding = 24,
  className,
  style,
  children,
}: {
  padding?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <div
      className={cn("rounded-card border border-(--border-default) bg-gray-0", className)}
      style={{ padding, ...style }}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex items-start justify-between gap-4", className)}>
      <div>
        <div className="text-h3 font-semibold text-heading">{title}</div>
        {subtitle && <div className="text-small text-muted">{subtitle}</div>}
      </div>
      {action}
    </div>
  );
}
