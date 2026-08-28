import Image from "next/image";
import { cn } from "@/lib/utils";

export function Logo({
  subtitle,
  className,
}: {
  /** Adds the university name under the wordmark — used in the app header bar. */
  subtitle?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      {/* unoptimized: SVGs are already vector, and the optimizer refuses them
          unless dangerouslyAllowSVG is enabled globally. */}
      <Image
        src="/uit-vcs-logo.svg"
        alt=""
        width={40}
        height={40}
        priority
        unoptimized
        className="size-10 shrink-0"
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
