import Link from "next/link";
import { CalendarClock, ImageIcon, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { eventContextLabel, formatEventDateTimeRange } from "@/lib/events";
import type { Event } from "@/lib/types/events";
import { mediaUrl } from "@/lib/media";

export function EventCard({ event }: { event: Event }) {
  return (
    <article className="overflow-hidden rounded-card border border-(--border-default) bg-gray-0">
      <div className="relative aspect-[2/1] bg-gray-100">
        {event.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={mediaUrl(event.imageUrl)} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 grid place-items-center">
            <ImageIcon size={20} className="text-icon-muted" />
          </div>
        )}
      </div>
      <div className="p-4">
        <div className="mb-2">
          <Badge tone={event.clubId ? "brand" : "info"}>{eventContextLabel(event)}</Badge>
        </div>
        {/* One line keeps every card the same height; the full title shows on hover. */}
        <h3 title={event.title} className="truncate text-h3 font-semibold text-heading">
          {event.title}
        </h3>
        <div className="mt-2 flex items-start gap-2 text-small text-muted">
          <CalendarClock size={14} className="mt-0.5 shrink-0 text-icon-muted" />
          <span>{formatEventDateTimeRange(event)}</span>
        </div>
        <div className="mt-1 flex items-start gap-2 text-small text-muted">
          <MapPin size={14} className="mt-0.5 shrink-0 text-icon-muted" />
          <span>{event.location ?? "Location not set"}</span>
        </div>
        {event.description && <p className="mt-3 line-clamp-2 text-body text-muted">{event.description}</p>}
        <Link href={`/student/events/${event.eventId}`} className={buttonClasses({ variant: "ghost", size: "sm", className: "mt-3" })}>
          View details
        </Link>
      </div>
    </article>
  );
}

