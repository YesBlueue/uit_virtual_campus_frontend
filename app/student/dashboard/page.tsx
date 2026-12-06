"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { CalendarClock, CalendarDays, ClipboardCheck, DoorOpen, MapPin, Users } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { EventCard } from "@/components/event-card";
import { GuestBlur } from "@/components/guest/guest-access";
import { Greeting, TodayDate } from "@/components/greeting";
import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/stat-card";
import { buttonClasses } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Table } from "@/components/ui/table";
import { getRooms } from "@/lib/api/campus";
import { getClubs } from "@/lib/api/clubs";
import { getUpcomingEvents } from "@/lib/api/events";
import { getCurrentRoomOccupancy, getMyReservations } from "@/lib/api/reservations";
import { getMyTimetable } from "@/lib/api/timetable";
import { formatAcademicGroup } from "@/lib/academic-groups";
import { formatReservationTime } from "@/lib/reservations";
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
import { eventContextLabel, eventErrorMessage, formatEventDateTimeRange } from "@/lib/events";
import { fromMyanmarDateTimeLocal, localTimeKey, myanmarTimeInput } from "@/lib/time";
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

function remainingClassesToday(todaysClasses: Schedule[]): string {
  if (todaysClasses.length === 0) {
    const day = getLocalIsoWeekday();
    return day === 6 || day === 7 ? "No classes — have a nice weekend!" : "No classes today — enjoy the free day!";
  }

  const currentTime = myanmarTimeInput(new Date());
  const remaining = todaysClasses.filter((schedule) => localTimeKey(schedule.startTime) > currentTime).length;

  if (remaining === 0) return "All done for today";
  return remaining === 1 ? "1 class left today" : `${remaining} classes left today`;
}

function reservationStartTime(reservation: Pick<Reservation, "reservationDate" | "startTime">): number {
  const localDateTime = `${reservation.reservationDate}T${formatReservationTime(reservation.startTime)}`;
  return new Date(fromMyanmarDateTimeLocal(localDateTime)).getTime();
}

function nextReservationSubtext(reservation: Reservation | undefined): string {
  if (!reservation) return "No upcoming approved reservation";

  const [year, month, day] = reservation.reservationDate.split("-").map(Number);
  const date = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(
    new Date(year, month - 1, day),
  );

  return `Next: ${date} · Rm ${reservation.roomNumber}`;
}


/** Made-up classes shown blurred to guests, so no real timetable sits behind the blur. */
const SAMPLE_TODAY_ROWS: TodayRow[] = [
  { id: 1, time: "8:30 AM – 9:30 AM", subject: "CS-101 - Programming Fundamentals", room: "Room 201" },
  { id: 2, time: "9:30 AM – 10:30 AM", subject: "MATH-101 - Calculus I", room: "Room 305" },
  { id: 3, time: "11:00 AM – 12:00 PM", subject: "ENG-101 - English", room: "Room 102" },
  { id: 4, time: "1:00 PM – 3:00 PM", subject: "CS-102 - Programming Lab", room: "Lab 2" },
];

/** Shimmer placeholder for a stat value that is still loading. */
const LOADING_VALUE = <span aria-label="Loading" className="skeleton inline-block h-6 w-8 rounded align-middle" />;

export default function DashboardPage() {
  const { user, isGuest } = useAuth();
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
  // Guests get campus-wide figures instead of personal ones.
  const [freeRoomCount, setFreeRoomCount] = useState<number | null>(null);
  const [clubCount, setClubCount] = useState<number | null>(null);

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
    if (!isGuest) return;
    let mounted = true;
    Promise.all([getRooms(), getCurrentRoomOccupancy()])
      .then(([rooms, occupancy]) => {
        if (!mounted) return;
        const occupied = new Set(occupancy.occupiedRoomIds);
        setFreeRoomCount(rooms.filter((room) => !occupied.has(room.roomId)).length);
      })
      .catch(() => undefined);
    getClubs()
      .then((clubs) => mounted && setClubCount(clubs.length))
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [isGuest]);

  useEffect(() => {
    if (isGuest) return;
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
  }, [isGuest]);

  useEffect(() => {
    if (isGuest) return;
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
  }, [isGuest]);

  const todaysClasses = useMemo(() => getTodaysClasses(schedules), [schedules]);
  const nextClass = useMemo(() => getNextClass(schedules), [schedules]);
  const pendingReservations = reservations.filter((reservation) => reservation.status === "PENDING");
  const upcomingApproved = useMemo(() => {
    const now = new Date().getTime();
    return reservations
      .filter((reservation) => reservation.status === "APPROVED" && reservationStartTime(reservation) >= now)
      .sort((a, b) => reservationStartTime(a) - reservationStartTime(b))[0];
  }, [reservations]);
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
        title={isGuest ? "Welcome to UIT Virtual Campus" : <Greeting name={user?.fullName ?? "Student"} />}
        description={
          isGuest ? (
            "Explore the campus map, class timetables, clubs and events."
          ) : (
            <TodayDate suffix={academicGroupLabel} />
          )
        }
      />

      {isGuest ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            icon={DoorOpen}
            label="Rooms on campus"
            value={roomCount ?? (roomCountError ? "!" : LOADING_VALUE)}
            meta={roomCountError ? "Campus rooms unavailable" : "See them on the map"}
            href="/student/map"
          />
          <StatCard
            icon={DoorOpen}
            label="Rooms free now"
            value={freeRoomCount ?? LOADING_VALUE}
            meta="No class or booking right now"
            href="/student/map"
          />
          <StatCard
            icon={CalendarClock}
            label="Upcoming events"
            value={eventsLoading ? LOADING_VALUE : events.length}
            meta={eventsError ?? (events[0] ? `Next: ${events[0].title}` : "No upcoming events")}
            href="/student/events"
          />
          <StatCard
            icon={Users}
            label="Clubs"
            value={clubCount ?? LOADING_VALUE}
            meta="Student clubs at UIT"
            href="/student/clubs"
          />
        </div>
      ) : (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={CalendarDays}
          label="Classes today"
          value={timetableLoading ? LOADING_VALUE : todaysClasses.length}
          meta={timetableError ?? (schedules.length === 0 ? "No timetable available" : remainingClassesToday(todaysClasses))}
          href="/student/timetable"
        />
        <StatCard
          icon={DoorOpen}
          label="Rooms on campus"
          value={roomCount ?? (roomCountError ? "!" : LOADING_VALUE)}
          meta={roomCountError ? "Campus rooms unavailable" : "Check a time to reserve"}
          href="/student/map"
        />
        <StatCard
          icon={ClipboardCheck}
          label="Pending reservations"
          value={reservationsLoading ? LOADING_VALUE : pendingReservations.length}
          meta={nextReservationSubtext(upcomingApproved)}
          href="/student/reservations"
        />
        <StatCard
          icon={CalendarClock}
          label="Upcoming events"
          value={eventsLoading ? LOADING_VALUE : events.length}
          meta={eventsError ?? (events[0] ? `Next: ${events[0].title}` : "No upcoming events")}
          href="/student/events"
        />
      </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <GuestWrap active={isGuest} message="Sign up to see your classes">
        <Card padding={0} className="flex h-full flex-col">
          <div className="shrink-0 p-6 pb-4">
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
            className="min-h-0 flex-1"
            columns={[
              { key: "time", header: "Time", width: 140, nowrap: true },
              { key: "subject", header: "Subject" },
              { key: "room", header: "Room", align: "right", nowrap: true },
            ]}
            rows={isGuest ? SAMPLE_TODAY_ROWS : todayRows}
            loading={!isGuest && timetableLoading}
            empty={timetableError ?? (schedules.length === 0 ? "No current-term timetable." : "No classes today.")}
          />
        </Card>
        </GuestWrap>

        <div className="flex flex-col gap-6">
          <GuestWrap active={isGuest} message="Sign up to see your next class" compact>
          <Card>
            <CardHeader title="Next class" subtitle={isGuest ? "Year 1 · Section A" : academicGroupLabel} />
            {isGuest ? (
              <div>
                <div className="text-h3 font-semibold text-heading">CS-101</div>
                <div className="mt-1 text-body text-ink">Programming Fundamentals</div>
                <div className="mt-2 text-small text-muted">8:30 AM – 9:30 AM - Room 201</div>
              </div>
            ) : timetableError ? (
              <div className="text-body text-muted">{timetableError}</div>
            ) : timetableLoading ? (
              <div className="space-y-3">
                <div className="skeleton h-4 w-36 rounded" />
                <div className="skeleton h-8 rounded" />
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
          </GuestWrap>

          {!eventsLoading && !eventsError && events[0] && (
            <Card>
              <CardHeader title="Next event" subtitle={eventContextLabel(events[0])} />
              <div>
                <div className="text-h3 font-semibold text-heading">{events[0].title}</div>
                <div className="mt-2 flex items-start gap-2 text-small text-muted">
                  <CalendarClock size={14} className="mt-0.5 shrink-0 text-icon-muted" />
                  <span>{formatEventDateTimeRange(events[0])}</span>
                </div>
                <div className="mt-1 flex items-start gap-2 text-small text-muted">
                  <MapPin size={14} className="mt-0.5 shrink-0 text-icon-muted" />
                  <span>{events[0].location ?? "Location not set"}</span>
                </div>
              </div>
            </Card>
          )}
        </div>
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
              <div className="skeleton aspect-[2/1] rounded-control" />
              <div className="skeleton h-5 w-48 rounded" />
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

/** Blurs a personal card for guests and asks them to sign up; signed-in students see it as is. */
function GuestWrap({
  active,
  message,
  compact,
  children,
}: {
  active: boolean;
  message: string;
  compact?: boolean;
  children: ReactNode;
}) {
  if (!active) return children;
  return (
    <GuestBlur message={message} compact={compact} className="h-full">
      {children}
    </GuestBlur>
  );
}
