import type { ReactNode } from "react";

export function Field({
  label,
  htmlFor,
  required,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  /** Replaces the hint when set. Announced on change, so it reaches screen readers. */
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-body font-medium text-heading">
        {label}
        {required && <span className="ml-0.5 text-error">*</span>}
      </label>
      {children}
      {error ? (
        <span id={htmlFor && `${htmlFor}-error`} role="alert" className="text-small text-error">
          {error}
        </span>
      ) : (
        hint && <span className="text-small text-muted">{hint}</span>
      )}
    </div>
  );
}
