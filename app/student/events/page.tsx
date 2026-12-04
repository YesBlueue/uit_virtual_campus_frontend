"use client";

import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import { EventCard } from "@/components/event-card";
import { PageHeader } from "@/components/shell/page-header";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getClubs } from "@/lib/api/clubs";
import { getEvents } from "@/lib/api/events";
import { eventContextLabel, eventErrorMessage } from "@/lib/events";
import type { Club } from "@/lib/types/clubs";
import type { Event } from "@/lib/types/events";

type TimeFilter = "all" | "upcoming" | "past";

export default function EventsPage() {
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("upcoming");
  const [events, setEvents] = useState<Event[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEvents = () => {
    setLoading(true);
    setError(null);
    getEvents()
      .then(setEvents)
      .catch((err) => {
        setEvents([]);
        setError(eventErrorMessage(err));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let mounted = true;

    Promise.all([getEvents(), getClubs()])
      .then(([data, clubData]) => {
        if (!mounted) return;
        setEvents(data);
        setClubs(clubData);
      })
      .catch((err) => {
        if (!mounted) return;
        setEvents([]);
        setError(eventErrorMessage(err));
      })
      .finally(() => {
        if (!mounted) return;
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const shown = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const now = new Date().getTime();
    const hasEnded = (event: Event) => new Date(event.endDatetime).getTime() < now;
    const matching = events.filter((event) => {
      // Upcoming includes events happening right now; past means the event has ended.
      if (timeFilter === "upcoming" && hasEnded(event)) return false;
      if (timeFilter === "past" && !hasEnded(event)) return false;
      if (typeFilter === "university" && event.clubId) return false;
      if (typeFilter !== "all" && typeFilter !== "university" && String(event.clubId) !== typeFilter) return false;
      if (!normalized) return true;
      return `${event.title} ${event.description ?? ""} ${event.location ?? ""} ${eventContextLabel(event)}`
        .toLowerCase()
        .includes(normalized);
    });
    // Soonest upcoming first, then past events from the most recent back.
    return matching.sort((a, b) => {
      const aEnded = hasEnded(a);
      if (aEnded !== hasEnded(b)) return aEnded ? 1 : -1;
      return aEnded ? b.startDatetime.localeCompare(a.startDatetime) : a.startDatetime.localeCompare(b.startDatetime);
    });
  }, [events, query, typeFilter, timeFilter]);

  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Events"]}
        title="Campus Events"
        description="Browse campus and club events. Upcoming includes events that are already in progress."
      />

      {error && (
        <div className="mb-4">
          <Alert tone="error">
            <div className="flex items-center justify-between gap-3">
              <span>{error}</span>
              <Button size="sm" variant="secondary" iconLeft={<RefreshCw size={16} />} onClick={() => loadEvents()}>
                Retry
              </Button>
            </div>
          </Alert>
        </div>
      )}

      <div className="mb-6">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px_220px]">
          <Field label="Search">
            <Input
              icon={<Search size={16} />}
              placeholder="Title, location, or club"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </Field>
          <Field label="When">
            <select
              className="h-9 w-full rounded-control border border-(--border-default) bg-gray-0 px-3 text-body text-heading"
              value={timeFilter}
              onChange={(event) => setTimeFilter(event.target.value as TimeFilter)}
            >
              <option value="all">All events</option>
              <option value="upcoming">Upcoming events</option>
              <option value="past">Past events</option>
            </select>
          </Field>
          <Field label="Type">
            <select
              className="h-9 w-full rounded-control border border-(--border-default) bg-gray-0 px-3 text-body text-heading"
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
            >
              <option value="all">All types</option>
              <option value="university">University Event</option>
              {clubs.map((club) => (
                <option key={club.clubId} value={club.clubId}>
                  {club.clubName}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="space-y-3">
              <div className="skeleton aspect-[2/1] rounded-control" />
              <div className="skeleton h-5 w-48 rounded" />
              <div className="skeleton h-4 rounded" />
            </Card>
          ))}
        </div>
      ) : shown.length === 0 ? (
        <Card>
          <p className="text-body text-muted">
            {query.trim() || typeFilter !== "all"
              ? "No events match these filters."
              : timeFilter === "past"
                ? "No past events."
                : timeFilter === "upcoming"
                  ? "No upcoming events."
                  : "No events yet."}
          </p>
        </Card>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((event) => (
            <EventCard key={event.eventId} event={event} />
          ))}
        </div>
      )}
    </div>
  );
}

