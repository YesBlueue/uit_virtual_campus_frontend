"use client";

import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { ClubCard } from "@/components/club-card";
import { EventCard } from "@/components/event-card";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { clubs, events } from "@/lib/data";

export default function ClubsPage() {
  const [q, setQ] = useState("");
  const shown = clubs.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Clubs"]}
        title="Clubs"
        description="Browse club profiles, galleries and contact details."
        actions={
          <Button variant="secondary" iconLeft={<Plus size={16} />}>
            Register a club
          </Button>
        }
      />

      <div className="mb-6 max-w-80">
        <Input
          icon={<Search size={16} />}
          placeholder="Search clubs"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((c) => (
          <ClubCard key={c.name} {...c} />
        ))}
      </div>

      <div className="mt-8">
        <Card>
          <CardHeader title="Club events this month" subtitle="Also shown on the Events page" />
          <div className="grid gap-4 sm:grid-cols-2">
            {events.slice(0, 2).map((e) => (
              <EventCard key={e.title} {...e} />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
