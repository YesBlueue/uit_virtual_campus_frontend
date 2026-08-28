import type { ReactNode } from "react";
import type { Tone } from "@/lib/data";
import { cn } from "@/lib/utils";

const TONES: Record<Tone, { chip: string; dot: string }> = {
  brand: { chip: "bg-brand-50 text-brand-700 border-brand-200", dot: "bg-brand-500" },
  neutral: { chip: "bg-gray-100 text-secondary border-gray-200", dot: "bg-gray-400" },
  success: { chip: "bg-success-bg text-success border-success-border", dot: "bg-success" },
  warning: { chip: "bg-warning-bg text-warning border-warning-border", dot: "bg-warning" },
  error: { chip: "bg-error-bg text-error border-error-border", dot: "bg-error" },
  info: { chip: "bg-info-bg text-info border-info-border", dot: "bg-info" },
};

export function Badge({
  tone = "neutral",
  dot,
  children,
  className,
}: {
  tone?: Tone;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const t = TONES[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-small font-medium whitespace-nowrap",
        t.chip,
        className,
      )}
    >
      {dot && <span className={cn("size-1.5 rounded-full", t.dot)} />}
      {children}
    </span>
  );
}
