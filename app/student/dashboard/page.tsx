import Link from "next/link";
import { CalendarClock, CalendarDays, ClipboardCheck, DoorOpen, Plus } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { Greeting, TodayDate } from "@/components/greeting";
import { StatCard } from "@/components/stat-card";
import { EventCard } from "@/components/event-card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Table } from "@/components/ui/table";
import { events, reservations, rooms, timetable } from "@/lib/data";

// The prototype has no clock, so "now" is fixed at 09:00 and every card on the
// page tells the same story. Swap for new Date() when the timetable is live.
const NOW = "09:00";

export default function DashboardPage() {
  // Derived, never typed — a hardcoded "4" here silently starts lying the day
  // the data behind the table below it changes.
  // Times are zero-padded 24h, so a plain string compare orders them correctly.
  const nextClass = timetable.find((c) => c.time.slice(0, 5) >= NOW);
  const roomsFree = rooms.filter((r) => r.status === "available").length;
  const pending = reservations.filter((r) => r.status === "warning");
  const nextEvent = events[0];

  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Dashboard"]}
        title={<Greeting name="Thet Naing" />}
        description={<TodayDate suffix="Semester 2, week 6" />}
        actions={
          <Link href="/student/reservations" className={buttonClasses()}>
            <Plus size={16} />
            Request a room
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={CalendarDays}
          label="Classes today"
          value={timetable.length}
          meta={
            nextClass
              ? `Next ${nextClass.time.slice(0, 5)} · ${nextClass.room}`
              : "No more classes today"
          }
          href="/student/timetable"
        />
        <StatCard
          icon={DoorOpen}
          label="Rooms free now"
          value={roomsFree}
          meta={`of ${rooms.length} rooms on campus`}
          href="/student/map"
        />
        <StatCard
          icon={CalendarClock}
          label="Upcoming events"
          value={events.length}
          meta={`Next ${nextEvent.when.split(" · ")[0]} · ${nextEvent.title}`}
          href="/student/events"
        />
        <StatCard
          icon={ClipboardCheck}
          label="Awaiting approval"
          value={pending.length}
          meta={pending.length === 1 ? pending[0].room : "Reservation requests"}
          href="/student/reservations"
        />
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
      </div>

      {/* Full-width strip: fills the band the two columns used to leave empty. */}
      <section className="mt-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-h3 font-semibold text-heading">Upcoming events</h2>
          <Link
            href="/student/events"
            className={buttonClasses({ variant: "ghost", size: "sm" })}
          >
            All events
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((e) => (
            <EventCard key={e.title} {...e} />
          ))}
        </div>
      </section>
    </div>
  );
}
