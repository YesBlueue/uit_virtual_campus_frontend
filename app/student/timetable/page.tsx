"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Table } from "@/components/ui/table";
import { useAuth } from "@/components/auth/auth-provider";
import { getMyTimetable } from "@/lib/api/timetable";
import { formatAcademicGroup } from "@/lib/academic-groups";
import {
  formatScheduleRange,
  getTodaysClasses,
  ISO_WEEKDAYS,
  isoWeekdayName,
  roomLabel,
  sortSchedules,
  timetableErrorMessage,
} from "@/lib/timetable";
import type { Schedule } from "@/lib/types/timetable";

type TimetableRow = Record<string, unknown> & {
  id: number;
  time: string;
  subject: string;
  room: string;
};

export default function TimetablePage() {
  const [q, setQ] = useState("");
  const [timeFilter, setTimeFilter] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [roomFilter, setRoomFilter] = useState("");
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();
  const academicGroup = user?.studentProfile?.academicGroup;

  const loadTimetable = useCallback(() => {
    setLoading(true);
    setError(null);
    getMyTimetable()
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
        setError(timetableErrorMessage(err));
      })
      .finally(() => {
        if (!mounted) return;
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const timeOptions = useMemo(
    () => Array.from(new Set(schedules.map(formatScheduleRange))).sort(),
    [schedules],
  );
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
      if (timeFilter && formatScheduleRange(schedule) !== timeFilter) return false;
      if (subjectFilter && String(schedule.subjectId) !== subjectFilter) return false;
      if (roomFilter && String(schedule.roomId) !== roomFilter) return false;
      if (!query) return true;
      return `${schedule.subjectCode} ${schedule.subjectName} ${schedule.roomNumber}`
        .toLowerCase()
        .includes(query);
    });
  }, [q, schedules, timeFilter, subjectFilter, roomFilter]);

  const classesToday = getTodaysClasses(schedules).length;
  const semesterName = schedules[0]?.semesterName;

  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Timetable"]}
        title="Timetable"
        description={[
          semesterName,
          formatAcademicGroup(academicGroup),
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
          <Field label="Time">
            <select
              className="h-9 w-full rounded-control border border-(--border-default) bg-gray-0 px-3 text-body text-heading"
              value={timeFilter}
              onChange={(event) => setTimeFilter(event.target.value)}
            >
              <option value="">All times</option>
              {timeOptions.map((time) => (
                <option key={time} value={time}>
                  {time}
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
          <div className="h-4 w-48 animate-pulse rounded bg-gray-100" />
          <div className="h-10 animate-pulse rounded bg-gray-100" />
          <div className="h-10 animate-pulse rounded bg-gray-100" />
          <div className="h-10 animate-pulse rounded bg-gray-100" />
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
            No timetable is available for the current term.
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
                subject: `${schedule.subjectCode} - ${schedule.subjectName}`,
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
                <section key={day.value}>
                  <h2 className="mb-2 text-h3 font-semibold text-heading">
                    {isoWeekdayName(day.value)}
                  </h2>
                  <Table<TimetableRow>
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
