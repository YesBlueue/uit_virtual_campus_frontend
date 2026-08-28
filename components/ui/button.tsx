import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "destructive";
type Size = "sm" | "md" | "lg";

// Hover darkens, flat focus ring, no transforms — per design system interaction spec.
const VARIANTS: Record<Variant, string> = {
  primary: "bg-brand-500 text-white border border-brand-500 hover:bg-brand-600 hover:border-brand-600",
  secondary: "bg-gray-0 text-ink border border-(--border-default) hover:bg-gray-50",
  ghost: "bg-transparent text-brand-500 border border-transparent hover:bg-brand-50",
  destructive: "bg-error text-white border border-error hover:brightness-90",
};

const SIZES: Record<Size, string> = {
  sm: "h-8 px-3 text-small",
  md: "h-9 px-4 text-body",
  lg: "h-11 px-5 text-body",
};

/** Shared class builder so <Link> can be styled as a button without nesting one inside the other. */
export const buttonClasses = ({
  variant = "primary",
  size = "md",
  fullWidth,
  className,
}: {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  className?: string;
} = {}) =>
  cn(
    "inline-flex items-center justify-center gap-2 rounded-control font-medium whitespace-nowrap",
    "cursor-pointer disabled:cursor-not-allowed disabled:opacity-50",
    VARIANTS[variant],
    SIZES[size],
    fullWidth && "w-full",
    className,
  );

export function Button({
  variant,
  size,
  fullWidth,
  iconLeft,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  iconLeft?: ReactNode;
}) {
  return (
    <button className={buttonClasses({ variant, size, fullWidth, className })} {...props}>
      {iconLeft}
      {children}
    </button>
  );
}
