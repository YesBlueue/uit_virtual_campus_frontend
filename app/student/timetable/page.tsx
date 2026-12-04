"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { RefreshCw, Search } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Table } from "@/components/ui/table";
import { useAuth } from "@/components/auth/auth-provider";
import { getAcademicGroups } from "@/lib/api/campus";
import { getMyTimetable, getSchedules, getSemesters } from "@/lib/api/timetable";
import { formatAcademicGroup } from "@/lib/academic-groups";
import {
  findActiveSemester,
  formatScheduleRange,
  getTodaysClasses,
  ISO_WEEKDAYS,
  isoWeekdayName,
  roomLabel,
  sortSchedules,
  timetableErrorMessage,
} from "@/lib/timetable";
import type { AcademicGroup } from "@/lib/api/me";
import type { Schedule, Semester } from "@/lib/types/timetable";

type TimetableRow = Record<string, unknown> & {
  id: number;
  time: string;
  subject: ReactNode;
  room: string;
};

export default function TimetablePage() {
  const [q, setQ] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [roomFilter, setRoomFilter] = useState("");
  // Empty = "my timetable" (own group, via /timetable/me). A non-empty value
  // is another academic group's schedule, fetched separately below since
  // getMyTimetable() only ever returns the signed-in student's own group.
  const [groupFilter, setGroupFilter] = useState("");
  const [academicGroups, setAcademicGroups] = useState<AcademicGroup[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user, isGuest } = useAuth();
  // Guests have no class of their own, so nothing loads until they pick one.
  const guestWithoutClass = isGuest && !groupFilter;
  const academicGroup = user?.studentProfile?.academicGroup;

  useEffect(() => {
    Promise.all([getAcademicGroups(), getSemesters()])
      .then(([groups, semesterData]) => {
        setAcademicGroups(groups);
        setSemesters(semesterData);
      })
      .catch(() => {
        // The year/section filter just stays empty if this fails; the default
        // "my timetable" view doesn't depend on either list.
      });
  }, []);

  // Scopes the other-group view to one term, same as /timetable/me already
  // does server-side, so schedules from back-to-back semesters don't get
  // mixed into the same day/time grid with no way to tell them apart.
  const activeSemester = useMemo(() => findActiveSemester(semesters), [semesters]);

  const fetchSchedules = useCallback(() => {
    if (groupFilter) {
      return getSchedules({ academicGroupId: Number(groupFilter), semesterId: activeSemester?.semesterId });
    }
    return isGuest ? Promise.resolve([]) : getMyTimetable();
  }, [groupFilter, activeSemester, isGuest]);

  const loadTimetable = useCallback(() => {
    setLoading(true);
    setError(null);
    fetchSchedules()
      .then((data) => {
        setSchedules([...data].sort(sortSchedules));
      })
      .catch((err) => {
        setSchedules([]);
        setError(timetableErrorMessage(err));
      })
      .finally(() => {
        setLoading(false);
      });
  }, [fetchSchedules]);

  useEffect(() => {
    let mounted = true;

    fetchSchedules()
      .then((data) => {
        if (!mounted) return;
        setSchedules([...data].sort(sortSchedules));
        setError(null);
      })
      .catch((err) => {
        if (!mounted) return;
        setSchedules([]);
        setError(timetableErrorMessage(err));
      })
      .finally(() => {
        if (!mounted) return;
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [fetchSchedules]);

  const viewedGroup = groupFilter
    ? (academicGroups.find((group) => group.groupId === Number(groupFilter)) ?? null)
    : academicGroup;

  const subjectOptions = useMemo(() => {
    const map = new Map(schedules.map((s) => [s.subjectId, `${s.subjectCode} - ${s.subjectName}`]));
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [schedules]);
  const roomOptions = useMemo(() => {
    const map = new Map(schedules.map((s) => [s.roomId, roomLabel(s)]));
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [schedules]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return schedules.filter((schedule) => {
      if (subjectFilter && String(schedule.subjectId) !== subjectFilter) return false;
      if (roomFilter && String(schedule.roomId) !== roomFilter) return false;
      if (!query) return true;
      return `${schedule.subjectCode} ${schedule.subjectName} ${schedule.roomNumber}`
        .toLowerCase()
        .includes(query);
    });
  }, [q, schedules, subjectFilter, roomFilter]);

  const classesToday = getTodaysClasses(schedules).length;
  const semesterName = schedules[0]?.semesterName;

  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Timetable"]}
        title="Timetable"
        description={guestWithoutClass ? "Choose a year and class to see its timetable." : [
          semesterName,
          formatAcademicGroup(viewedGroup),
          `${classesToday} ${classesToday === 1 ? "class" : "classes"} today`,
        ]
          .filter(Boolean)
          .join(" - ")}
      />

      <Card padding={16} className="mb-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_180px_220px_200px]">
          <Field label="Search">
            <Input
              icon={<Search size={16} />}
              placeholder="Subject code, subject name, or room"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </Field>
          <Field label="Year/Section">
            <select
              className="h-9 w-full rounded-control border border-(--border-default) bg-gray-0 px-3 text-body text-heading"
              value={groupFilter}
              onChange={(event) => setGroupFilter(event.target.value)}
            >
              <option value="">{isGuest ? "Choose a class" : "My timetable"}</option>
              {academicGroups.map((group) => (
                <option key={group.groupId} value={group.groupId}>
                  {formatAcademicGroup(group)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Subject">
            <select
              className="h-9 w-full rounded-control border border-(--border-default) bg-gray-0 px-3 text-body text-heading"
              value={subjectFilter}
              onChange={(event) => setSubjectFilter(event.target.value)}
            >
              <option value="">All subjects</option>
              {subjectOptions.map(([subjectId, label]) => (
                <option key={subjectId} value={subjectId}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Classroom">
            <select
              className="h-9 w-full rounded-control border border-(--border-default) bg-gray-0 px-3 text-body text-heading"
              value={roomFilter}
              onChange={(event) => setRoomFilter(event.target.value)}
            >
              <option value="">All rooms</option>
              {roomOptions.map(([roomId, label]) => (
                <option key={roomId} value={roomId}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </Card>

      {loading ? (
        <Card className="space-y-3">
          <div className="skeleton h-4 w-48 rounded" />
          <div className="skeleton h-10 rounded" />
          <div className="skeleton h-10 rounded" />
          <div className="skeleton h-10 rounded" />
        </Card>
      ) : error ? (
        <Card>
          <div className="text-body font-medium text-heading">{error}</div>
          <Button
            className="mt-4"
            variant="secondary"
            iconLeft={<RefreshCw size={16} />}
            onClick={loadTimetable}
          >
            Retry
          </Button>
        </Card>
      ) : schedules.length === 0 ? (
        <Card>
          <div className="text-body font-medium text-heading">
            {guestWithoutClass
              ? "Choose a year and class above to see its timetable."
              : "No timetable is available for the current term."}
          </div>
        </Card>
      ) : (
        (() => {
          const days = ISO_WEEKDAYS.map((day) => ({
            day,
            dayRows: filtered
              .filter((schedule) => schedule.dayOfWeek === day.value)
              .map((schedule): TimetableRow => ({
                id: schedule.scheduleId,
                time: formatScheduleRange(schedule),
                subject: (
                  <span className="flex flex-wrap items-center gap-2 md:min-w-[220px]">
                    <span>{schedule.subjectCode} - {schedule.subjectName}</span>
                    {schedule.courseType === "ELECTIVE" && <Badge tone="info">Elective</Badge>}
                  </span>
                ),
                room: roomLabel(schedule),
              })),
          })).filter(({ dayRows }) => dayRows.length > 0);

          if (days.length === 0) {
            return (
              <Card>
                <div className="text-body font-medium text-heading">No classes match that filter.</div>
              </Card>
            );
          }

          return (
            <div className="grid gap-4">
              {days.map(({ day, dayRows }) => (
                <section key={day.value} className="min-w-0">
                  <h2 className="mb-2 text-h3 font-semibold text-heading">
                    {isoWeekdayName(day.value)}
                  </h2>
                  {/* Phones: a compact list; a 3-column table doesn't fit 375px. */}
                  <ul className="divide-y divide-(--border-default) rounded-card border border-(--border-default) bg-gray-0 md:hidden">
                    {dayRows.map((row) => (
                      <li key={row.id} className="flex flex-col gap-1 px-4 py-3">
                        <div className="flex items-baseline justify-between gap-3 text-small text-muted">
                          <span className="whitespace-nowrap">{row.time}</span>
                          <span className="whitespace-nowrap">{row.room}</span>
                        </div>
                        <div className="text-body text-ink">{row.subject}</div>
                      </li>
                    ))}
                  </ul>
                  <Table<TimetableRow>
                    className="hidden md:flex"
                    columns={[
                      { key: "time", header: "Time", width: 150, nowrap: true },
                      { key: "subject", header: "Subject" },
                      { key: "room", header: "Classroom", align: "right", nowrap: true },
                    ]}
                    rows={dayRows}
                  />
                </section>
              ))}
            </div>
          );
        })()
      )}
    </div>
  );
}
