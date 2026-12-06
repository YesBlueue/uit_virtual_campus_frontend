import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";

export function PageHeader({
  breadcrumb,
  title,
  meta,
  description,
  actions,
  leading,
}: {
  breadcrumb?: string[];
  /** ReactNode so a page can pass a live value, e.g. the clock-based greeting. Omit for a breadcrumb-only header. */
  title?: ReactNode;
  /** Status that belongs to the thing itself, e.g. an "Approved" badge beside its name. */
  meta?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** Beside the title and description, e.g. a club's logo. */
  leading?: ReactNode;
}) {
  return (
    <div className="mb-6">
      {breadcrumb && (
        <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-1 text-small text-muted">
          {breadcrumb.map((crumb, i) => (
            <span key={crumb} className="flex items-center gap-1">
              {i > 0 && <ChevronRight size={12} className="text-icon-muted" />}
              <span className={i === breadcrumb.length - 1 ? "text-secondary" : undefined}>
                {crumb}
              </span>
            </span>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        {title && (
          <div className="flex min-w-0 items-start gap-3 sm:gap-4">
            {leading}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-display font-semibold text-heading">{title}</h1>
                {meta}
              </div>
              {description && <p className="mt-1 text-body text-muted">{description}</p>}
            </div>
          </div>
        )}
        {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
      </div>
    </div>
  );
}
