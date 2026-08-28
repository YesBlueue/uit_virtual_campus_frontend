import type { LucideIcon } from "lucide-react";

export function StatCard({
  icon: Icon,
  label,
  value,
  meta,
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  meta?: string;
}) {
  return (
    <div className="rounded-card border border-(--border-default) bg-gray-0 p-4">
      <div className="flex items-center gap-2 text-small text-muted">
        <Icon size={16} className="text-icon-muted" />
        {label}
      </div>
      <div className="mt-2 text-display font-semibold text-heading">{value}</div>
      {meta && <div className="mt-0.5 text-small text-muted">{meta}</div>}
    </div>
  );
}
