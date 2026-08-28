import Link from "next/link";
import { CalendarDays, ClipboardCheck, MessageSquare, Plus, Users } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/stat-card";
import { EventCard } from "@/components/event-card";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Table } from "@/components/ui/table";
import { events, reservations, timetable } from "@/lib/data";

export default function DashboardPage() {
  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Dashboard"]}
        title="Good morning, Thet Naing"
        description="Tuesday, 2 September · Semester 2, week 6"
        actions={
          <Link href="/student/reservations" className={buttonClasses()}>
            <Plus size={16} />
            Request a room
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={CalendarDays} label="Classes today" value="4" meta="Next 10:30 · Room 305" />
        <StatCard icon={ClipboardCheck} label="Open requests" value="1" meta="Awaiting approval" />
        <StatCard icon={Users} label="Clubs joined" value="3" />
        <StatCard icon={MessageSquare} label="Unread messages" value="2" />
      </div>

      <div className="mt-6">
        <Alert tone="warning" title="Reservation awaiting approval">
          K-Lab (422) on Tue 2 Sep, 14:00–16:00 is with an administrator.
        </Alert>
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card padding={0}>
          <div className="p-6 pb-4">
            <CardHeader
              title="Today's schedule"
              subtitle="CS-3A"
              className="mb-0"
              action={
                <Link
                  href="/student/timetable"
                  className={buttonClasses({ variant: "ghost", size: "sm" })}
                >
                  Full timetable
                </Link>
              }
            />
          </div>
          <Table
            bare
            columns={[
              { key: "time", header: "Time", width: 140 },
              { key: "subject", header: "Subject" },
              { key: "room", header: "Room", align: "right" },
            ]}
            rows={timetable}
          />
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader
              title="Upcoming reservations"
              action={
                <Link
                  href="/student/reservations"
                  className={buttonClasses({ variant: "ghost", size: "sm" })}
                >
                  All
                </Link>
              }
            />
            <div className="flex flex-col gap-3">
              {reservations.slice(0, 2).map((r) => (
                <div key={r.room} className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-body font-medium text-heading">{r.room}</div>
                    <div className="text-small text-muted">{r.slot}</div>
                  </div>
                  <Badge tone={r.status} dot>
                    {r.label}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
          <EventCard {...events[0]} />
        </div>
      </div>
    </div>
  );
}
