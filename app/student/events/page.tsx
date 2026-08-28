"use client";

import { useState } from "react";
import { PageHeader } from "@/components/shell/page-header";
import { EventCard } from "@/components/event-card";
import { Alert } from "@/components/ui/alert";
import { Tabs } from "@/components/ui/tabs";
import { events } from "@/lib/data";

export default function EventsPage() {
  const [tab, setTab] = useState("upcoming");

  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Events"]}
        title="Campus Events"
        description="Also surfaced through the Multipurpose Hall on the campus map."
      />

      <Tabs
        activeId={tab}
        onSelect={setTab}
        className="mb-6"
        tabs={[
          { id: "upcoming", label: "Upcoming", count: events.length },
          { id: "past", label: "Past" },
        ]}
      />

      {tab === "past" ? (
        <Alert tone="info">No past events in this semester&apos;s archive yet.</Alert>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2">
          {events.map((e) => (
            <EventCard key={e.title} {...e} />
          ))}
        </div>
      )}
    </div>
  );
}
