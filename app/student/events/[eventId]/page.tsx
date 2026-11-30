"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CalendarClock, ImageIcon, MapPin, RefreshCw, User } from "lucide-react";
import { getEvent } from "@/lib/api/events";
import { eventContextLabel, eventErrorMessage, formatEventDateTimeRange } from "@/lib/events";
import type { Event } from "@/lib/types/events";
import { PageHeader } from "@/components/shell/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { mediaUrl } from "@/lib/media";

export default function EventDetailPage() {
  const params = useParams<{ eventId: string }>();
  const eventId = Number(params.eventId);
  const validEventId = Number.isFinite(eventId);
  const [event, setEvent] = useState<Event | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEvent = () => {
    if (!validEventId) return;
    setLoading(true);
    setError(null);
    getEvent(eventId)
      .then(setEvent)
      .catch((err) => {
        setEvent(null);
        setError(eventErrorMessage(err));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!validEventId) return;
    let mounted = true;

    getEvent(eventId)
      .then((data) => {
        if (!mounted) return;
        setEvent(data);
      })
      .catch((err) => {
        if (!mounted) return;
        setEvent(null);
        setError(eventErrorMessage(err));
      })
      .finally(() => {
        if (!mounted) return;
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [eventId, validEventId]);

  if (!validEventId) {
    return (
      <div>
        <PageHeader breadcrumb={["Home", "Events"]} title="Event detail" />
        <Alert tone="error">This event could not be found.</Alert>
      </div>
    );
  }

  if (loading) {
    return (
      <Card className="space-y-3">
        <div className="skeleton h-6 w-56 rounded" />
        <div className="skeleton h-48 rounded" />
      </Card>
    );
  }

  if (error || !event) {
    return (
      <div>
        <PageHeader breadcrumb={["Home", "Events"]} title="Event detail" />
        <Alert tone="error">
          <div className="flex items-center justify-between gap-3">
            <span>{error ?? "This event could not be found."}</span>
            <Button size="sm" variant="secondary" iconLeft={<RefreshCw size={16} />} onClick={loadEvent}>
              Retry
            </Button>
          </div>
        </Alert>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Events", event.title]}
        title={event.title}
        meta={<Badge tone={event.clubId ? "brand" : "info"}>{eventContextLabel(event)}</Badge>}
        description={event.description ?? "No description provided."}
      />

      <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card padding={0} className="overflow-hidden">
          <div className="grid aspect-video place-items-center bg-gray-100">
            {event.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={mediaUrl(event.imageUrl)} alt="" className="h-full w-full object-cover" />
            ) : (
              <ImageIcon size={24} className="text-icon-muted" />
            )}
          </div>
          <div className="p-6">
            <CardHeader title="About" />
            <p className="text-body text-ink">{event.description ?? "No description provided."}</p>
          </div>
        </Card>

        <Card>
          <CardHeader title="Details" />
          <dl className="flex flex-col gap-4">
            <div>
              <dt className="flex items-center gap-2 text-small text-muted">
                <CalendarClock size={14} className="text-icon-muted" />
                Date and time
              </dt>
              <dd className="mt-1 text-body text-heading">{formatEventDateTimeRange(event)}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-2 text-small text-muted">
                <MapPin size={14} className="text-icon-muted" />
                Location
              </dt>
              <dd className="mt-1 text-body text-heading">{event.location ?? "Location not set"}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-2 text-small text-muted">
                <User size={14} className="text-icon-muted" />
                Created by
              </dt>
              <dd className="mt-1 text-body text-heading">{event.createdByName}</dd>
            </div>
          </dl>
          {event.clubId && (
            <Link href={`/student/clubs/${event.clubId}`} className={buttonClasses({ variant: "secondary", className: "mt-5" })}>
              View club
            </Link>
          )}
        </Card>
      </div>
    </div>
  );
}

