import type { TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full resize-y rounded-control border border-(--border-default) bg-gray-0 px-3 py-2",
        "text-body text-heading placeholder:text-muted hover:border-gray-300",
        className,
      )}
      {...props}
    />
  );
}
