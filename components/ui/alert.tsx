import type { ReactNode } from "react";
import { CircleCheck, Info, OctagonAlert, TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/utils";

type AlertTone = "success" | "warning" | "error" | "info";

const TONES: Record<AlertTone, { box: string; icon: typeof Info }> = {
  success: { box: "bg-success-bg border-success-border text-success", icon: CircleCheck },
  warning: { box: "bg-warning-bg border-warning-border text-warning", icon: TriangleAlert },
  error: { box: "bg-error-bg border-error-border text-error", icon: OctagonAlert },
  info: { box: "bg-info-bg border-info-border text-info", icon: Info },
};

export function Alert({
  tone = "info",
  title,
  children,
  onDismiss,
  className,
}: {
  tone?: AlertTone;
  title?: string;
  children?: ReactNode;
  onDismiss?: () => void;
  className?: string;
}) {
  const { box, icon: Icon } = TONES[tone];
  return (
    <div className={cn("flex gap-3 rounded-card border px-4 py-3", box, className)}>
      <Icon size={18} className="mt-0.5 shrink-0" />
      <div className="flex-1">
        {title && <div className="text-body font-medium">{title}</div>}
        {children && <div className="text-body text-secondary">{children}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="h-fit cursor-pointer text-icon-muted hover:text-ink"
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}
