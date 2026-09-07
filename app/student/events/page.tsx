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
import { Tabs } from "@/components/ui/tabs";
import { getClubs } from "@/lib/api/clubs";
import { getEvents, getUpcomingEvents } from "@/lib/api/events";
import { eventContextLabel, eventErrorMessage } from "@/lib/events";
import type { Club } from "@/lib/types/clubs";
import type { Event } from "@/lib/types/events";

type EventTab = "upcoming" | "all" | "hall";

export default function EventsPage() {
  const [tab, setTab] = useState<EventTab>("upcoming");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [events, setEvents] = useState<Event[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEvents = (nextTab = tab) => {
    setLoading(true);
    setError(null);
    const request =
      nextTab === "all"
        ? getEvents()
        : getUpcomingEvents(nextTab === "hall" ? { location: "Multipurpose Hall" } : {});

    request
      .then(setEvents)
      .catch((err) => {
        setEvents([]);
        setError(eventErrorMessage(err));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let mounted = true;

    Promise.all([getUpcomingEvents(), getClubs()])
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
    return events.filter((event) => {
      if (typeFilter === "university" && event.clubId) return false;
      if (typeFilter !== "all" && typeFilter !== "university" && String(event.clubId) !== typeFilter) return false;
      if (!normalized) return true;
      return `${event.title} ${event.description ?? ""} ${event.location ?? ""} ${eventContextLabel(event)}`
        .toLowerCase()
        .includes(normalized);
    });
  }, [events, query, typeFilter]);

  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Events"]}
        title="Campus Events"
        description="Upcoming includes events that are already in progress."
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

      <div className="mb-6 flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_220px]">
          <Field label="Search">
            <Input
              icon={<Search size={16} />}
              placeholder="Title, location, or club"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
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
        <Tabs
          activeId={tab}
          onSelect={(id) => {
            const nextTab = id as EventTab;
            setTab(nextTab);
            loadEvents(nextTab);
          }}
          tabs={[
            { id: "upcoming", label: "Upcoming" },
            { id: "hall", label: "Multipurpose Hall" },
            { id: "all", label: "All Events" },
          ]}
        />
      </div>

      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="space-y-3">
              <div className="aspect-[2/1] animate-pulse rounded-control bg-gray-100" />
              <div className="h-5 w-48 animate-pulse rounded bg-gray-100" />
              <div className="h-4 animate-pulse rounded bg-gray-100" />
            </Card>
          ))}
        </div>
      ) : shown.length === 0 ? (
        <Card>
          <p className="text-body text-muted">
            {events.length === 0 ? "No upcoming events." : "No events match that search."}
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

