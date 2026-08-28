import { cn } from "@/lib/utils";

/** Placeholder mark: teal diamond + wordmark, per the design system. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span className="size-5 rotate-45 rounded-[2px] bg-brand-500" />
      <span className="text-h3 font-semibold text-heading">Virtual UIT Campus</span>
    </span>
  );
}
