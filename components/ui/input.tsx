import type { InputHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Input({
  icon,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { icon?: ReactNode }) {
  const field = (
    <input
      className={cn(
        "h-9 w-full rounded-control border border-(--border-default) bg-gray-0 px-3 text-body text-heading",
        "placeholder:text-muted hover:border-gray-300",
        icon ? "pl-9" : null,
        className,
      )}
      {...props}
    />
  );

  if (!icon) return field;

  return (
    <div className="relative w-full">
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-icon-muted">
        {icon}
      </span>
      {field}
    </div>
  );
}
