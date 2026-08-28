import { CalendarClock, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { CampusEvent } from "@/lib/data";

export function EventCard({ title, when, location, today, description }: CampusEvent) {
  return (
    <article className="flex flex-col gap-3 rounded-card border border-(--border-default) bg-gray-0 p-4">
      {/* Placeholder thumbnail slot — no real images in the design system yet. */}
      <div className="grid h-24 place-items-center rounded-control bg-gray-100">
        <CalendarClock size={20} className="text-icon-muted" />
      </div>
      <div>
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-h3 font-semibold text-heading">{title}</h3>
          {today && <Badge tone="brand">Today</Badge>}
        </div>
        {description && <p className="mt-1 text-body text-muted">{description}</p>}
      </div>
      <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 text-small text-muted">
        <span className="flex items-center gap-1.5">
          <CalendarClock size={14} className="text-icon-muted" />
          {when}
        </span>
        <span className="flex items-center gap-1.5">
          <MapPin size={14} className="text-icon-muted" />
          {location}
        </span>
      </div>
    </article>
  );
}
