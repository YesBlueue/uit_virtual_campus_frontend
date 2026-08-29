import Image from "next/image";
import { cn } from "@/lib/utils";

export function Logo({
  subtitle,
  size = 40,
  className,
}: {
  /** Adds the university name under the wordmark — used in the app header bar. */
  subtitle?: boolean;
  /** Mark size in px. Set inline rather than via a class so any value works. */
  size?: number;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      {/* unoptimized: SVGs are already vector, and the optimizer refuses them
          unless dangerouslyAllowSVG is enabled globally. */}
      <Image
        src="/uit-vcs-logo.svg"
        alt=""
        width={size}
        height={size}
        priority
        unoptimized
        className="shrink-0"
        style={{ width: size, height: size }}
      />
      <span className="flex flex-col justify-center">
        <span className="text-h3 leading-tight font-semibold whitespace-nowrap text-heading">
          Virtual Campus System
        </span>
        {subtitle && (
          <span className="text-small leading-tight whitespace-nowrap text-muted">
            University of Information Technology
          </span>
        )}
      </span>
    </span>
  );
}
