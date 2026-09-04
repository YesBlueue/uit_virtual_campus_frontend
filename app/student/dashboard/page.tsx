"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, CalendarDays, ClipboardCheck, DoorOpen, Timer } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { EventCard } from "@/components/event-card";
import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/stat-card";
import { buttonClasses } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Table } from "@/components/ui/table";
import { getRooms } from "@/lib/api/campus";
import { getUpcomingEvents } from "@/lib/api/events";
import { getMyReservations } from "@/lib/api/reservations";
import { getMyTimetable } from "@/lib/api/timetable";
import { formatAcademicGroup } from "@/lib/academic-groups";
import {
  formatReservationDate,
  formatReservationRange,
  formatReservationTime,
} from "@/lib/reservations";
import {
  formatScheduleRange,
  getLocalIsoWeekday,
  getNextClass,
  getTodaysClasses,
  isoWeekdayName,
  roomLabel,
  sortSchedules,
  timetableErrorMessage,
} from "@/lib/timetable";
import { eventErrorMessage, formatEventDateTimeRange } from "@/lib/events";
import { localTimeKey, myanmarDateInput, myanmarTimeInput } from "@/lib/time";
import type { Schedule } from "@/lib/types/timetable";
import type { Reservation } from "@/lib/types/reservations";
import type { Event } from "@/lib/types/events";

type TodayRow = Record<string, unknown> & {
  id: number;
  time: string;
  subject: string;
  room: string;
};

function nextClassMeta(schedule: Schedule | null): string {
  if (!schedule) return "No classes scheduled";

  const now = new Date();
  const currentTime = myanmarTimeInput(now);
  const isLaterToday =
    schedule.dayOfWeek === getLocalIsoWeekday(now) && localTimeKey(schedule.startTime) > currentTime;
  const dayPrefix = isLaterToday ? "" : `${isoWeekdayName(schedule.dayOfWeek)} `;

  return `${dayPrefix}${formatScheduleRange(schedule)} - Room ${schedule.roomNumber}`;
}

function localDateTimeKey(date = new Date()): string {
  return `${myanmarDateInput(date)}T${myanmarTimeInput(date)}`;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [roomCount, setRoomCount] = useState<number | null>(null);
  const [roomCountError, setRoomCountError] = useState(false);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [timetableLoading, setTimetableLoading] = useState(true);
  const [timetableError, setTimetableError] = useState<string | null>(null);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [reservationsLoading, setReservationsLoading] = useState(true);
  const [events, setEvents] = useState<Event[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const academicGroupLabel = formatAcademicGroup(user?.studentProfile?.academicGroup);

  useEffect(() => {
    getRooms()
      .then((rooms) => {
        setRoomCount(rooms.length);
        setRoomCountError(false);
      })
      .catch(() => {
        setRoomCount(null);
        setRoomCountError(true);
      });
  }, []);

  useEffect(() => {
    let mounted = true;

    getUpcomingEvents()
      .then((data) => {
        if (!mounted) return;
        setEvents(data);
      })
      .catch((err) => {
        if (!mounted) return;
        setEvents([]);
        setEventsError(eventErrorMessage(err));
      })
      .finally(() => {
        if (!mounted) return;
        setEventsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    getMyReservations()
      .then((data) => {
        if (!mounted) return;
        setReservations(data);
      })
      .catch(() => {
        if (!mounted) return;
        setReservations([]);
      })
      .finally(() => {
        if (!mounted) return;
        setReservationsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    getMyTimetable()
      .then((data) => {
        if (!mounted) return;
        setSchedules([...data].sort(sortSchedules));
      })
      .catch((err) => {
        if (!mounted) return;
        setSchedules([]);
        setTimetableError(timetableErrorMessage(err));
      })
      .finally(() => {
        if (!mounted) return;
        setTimetableLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const todaysClasses = useMemo(() => getTodaysClasses(schedules), [schedules]);
  const nextClass = useMemo(() => getNextClass(schedules), [schedules]);
  const pendingReservations = reservations.filter((reservation) => reservation.status === "PENDING");
  const nowKey = localDateTimeKey();
  const upcomingApproved = reservations
    .filter((reservation) => reservation.status === "APPROVED")
    .sort((a, b) =>
      `${a.reservationDate}T${formatReservationTime(a.startTime)}`.localeCompare(
        `${b.reservationDate}T${formatReservationTime(b.startTime)}`,
      ),
    )
    .find((reservation) => `${reservation.reservationDate}T${formatReservationTime(reservation.startTime)}` >= nowKey);
  const todayRows: TodayRow[] = todaysClasses.map((schedule) => ({
    id: schedule.scheduleId,
    time: formatScheduleRange(schedule),
    subject: `${schedule.subjectCode} - ${schedule.subjectName}`,
    room: roomLabel(schedule),
  }));

  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Dashboard"]}
        title={`Good morning, ${user?.fullName ?? "Student"}`}
        description={academicGroupLabel}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          icon={CalendarDays}
          label="Classes today"
          value={timetableLoading ? "..." : todaysClasses.length}
          meta={timetableError ?? (nextClass ? nextClassMeta(nextClass) : "No timetable available")}
          href="/student/timetable"
        />
        <StatCard
          icon={Timer}
          label="Next class"
          value={timetableLoading ? "..." : nextClass?.subjectCode ?? "-"}
          meta={timetableError ?? nextClassMeta(nextClass)}
          href="/student/timetable"
        />
        <StatCard
          icon={DoorOpen}
          label="Rooms on campus"
          value={roomCount ?? (roomCountError ? "!" : "...")}
          meta={roomCountError ? "Campus rooms unavailable" : "Check a time to reserve"}
          href="/student/map"
        />
        <StatCard
          icon={ClipboardCheck}
          label="Pending reservations"
          value={reservationsLoading ? "..." : pendingReservations.length}
          meta={
            upcomingApproved
              ? `${formatReservationDate(upcomingApproved.reservationDate)} - ${formatReservationRange(upcomingApproved)}`
              : "No upcoming approved reservation"
          }
          href="/student/reservations"
        />
        <StatCard
          icon={CalendarClock}
          label="Upcoming events"
          value={eventsLoading ? "..." : events.length}
          meta={eventsError ?? (events[0] ? `Next ${formatEventDateTimeRange(events[0])}` : "No upcoming events")}
          href="/student/events"
        />
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card padding={0}>
          <div className="p-6 pb-4">
            <CardHeader
              title="Today's schedule"
              subtitle={academicGroupLabel}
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
          <Table<TodayRow>
            bare
            columns={[
              { key: "time", header: "Time", width: 140 },
              { key: "subject", header: "Subject" },
              { key: "room", header: "Room", align: "right" },
            ]}
            rows={todayRows}
            empty={
              timetableLoading
                ? "Loading today's classes..."
                : timetableError ?? (schedules.length === 0 ? "No current-term timetable." : "No classes today.")
            }
          />
        </Card>

        <Card>
          <CardHeader title="Next class" subtitle={academicGroupLabel} />
          {timetableError ? (
            <div className="text-body text-muted">{timetableError}</div>
          ) : timetableLoading ? (
            <div className="space-y-3">
              <div className="h-4 w-36 animate-pulse rounded bg-gray-100" />
              <div className="h-8 animate-pulse rounded bg-gray-100" />
            </div>
          ) : nextClass ? (
            <div>
              <div className="text-h3 font-semibold text-heading">{nextClass.subjectCode}</div>
              <div className="mt-1 text-body text-ink">{nextClass.subjectName}</div>
              <div className="mt-2 text-small text-muted">{nextClassMeta(nextClass)}</div>
            </div>
          ) : (
            <div className="text-body text-muted">No timetable is available for the current term.</div>
          )}
        </Card>
      </div>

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
          {eventsLoading ? (
            <Card className="space-y-3">
              <div className="aspect-video animate-pulse rounded-control bg-gray-100" />
              <div className="h-5 w-48 animate-pulse rounded bg-gray-100" />
            </Card>
          ) : eventsError ? (
            <Card>
              <p className="text-body text-muted">{eventsError}</p>
            </Card>
          ) : events.length === 0 ? (
            <Card>
              <p className="text-body text-muted">No upcoming events.</p>
            </Card>
          ) : (
            events.slice(0, 3).map((event) => <EventCard key={event.eventId} event={event} />)
          )}
        </div>
      </section>
    </div>
  );
}
