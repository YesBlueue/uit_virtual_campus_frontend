import Image from "next/image";
import { cn } from "@/lib/utils";

export function Logo({
  subtitle,
  size = 40,
  onDark,
  markOnly,
  dense,
  className,
  subtitleClassName,
}: {
  /** Adds the university name under the wordmark — used in the app header bar. */
  subtitle?: boolean;
  /** Mark size in px. Set inline rather than via a class so any value works. */
  size?: number;
  /** Flips the wordmark to white for the teal rail. */
  onDark?: boolean;
  /** Drops the wordmark — for the collapsed rail, where it wouldn't fit. */
  markOnly?: boolean;
  /** Smaller type so the full lockup fits the rail's width. */
  dense?: boolean;
  className?: string;
  /** Extra classes for the subtitle, e.g. to hide it on very narrow screens. */
  subtitleClassName?: string;
}) {
  return (
    <span className={cn("inline-flex items-center", dense ? "gap-2" : "gap-2.5", className)}>
      {/* unoptimized: SVGs are already vector, and the optimizer refuses them
          unless dangerouslyAllowSVG is enabled globally. */}
      <Image
        src="/uit-vcs-logo.svg"
        alt={markOnly ? "Virtual Campus System" : ""}
        width={size}
        height={size}
        priority
        unoptimized
        className="shrink-0"
        style={{ width: size, height: size }}
      />
      {!markOnly && (
        <span className="flex flex-col justify-center">
          <span
            className={cn(
              "leading-tight font-semibold whitespace-nowrap",
              dense ? "text-[15px]" : "text-h3",
              onDark ? "text-white" : "text-heading",
            )}
          >
            Virtual Campus System
          </span>
          {subtitle && (
            <span
              className={cn(
                "leading-tight whitespace-nowrap",
                dense ? "text-[11px]" : "text-small",
                onDark ? "text-white/60" : "text-muted",
                subtitleClassName,
              )}
            >
              University of Information Technology
            </span>
          )}
        </span>
      )}
    </span>
  );
}
