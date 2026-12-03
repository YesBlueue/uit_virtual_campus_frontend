import Link from "next/link";
import { Card, CardHeader } from "@/components/ui/card";
import { formatAcademicGroup } from "@/lib/academic-groups";
import type { CampusNow } from "@/lib/admin-dashboard";
import { formatScheduleRange, isoWeekdayName, roomLabel } from "@/lib/timetable";
import type { Schedule } from "@/lib/types/timetable";

const SHOWN = 5;

export function CampusNowCard({ data, time }: { data: CampusNow | null; time: string }) {
  if (!data) {
    return (
      <Card>
        <CardHeader title="Campus right now" />
        <p className="text-body text-muted">Loading...</p>
      </Card>
    );
  }

  const { buildings, inUse, total, current, next } = data;
  const list = current.length ? current : next;
  // Groups sharing one class (same room, subject and time) take one line.
  const sessions = groupSessions(list);

  return (
    <Card>
      <CardHeader title="Campus right now" subtitle={`As of ${time}, Myanmar time`} />

      <p className="mb-4 text-body text-secondary">
        <span className="text-h2 font-semibold text-heading tabular-nums">{inUse}</span> of {total} rooms in use,{" "}
        {total - inUse} free
      </p>

      <ul className="mb-6 flex flex-col gap-3">
        {buildings.map((b) => (
          <li key={b.buildingId}>
            <div className="mb-1 flex justify-between gap-3 text-small">
              <span className="truncate text-heading">{b.buildingName}</span>
              <span className="whitespace-nowrap text-muted tabular-nums">
                {b.inUse} of {b.total} in use
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-gray-100">
              <div className="h-full rounded-full bg-brand-500" style={{ width: `${(b.inUse / b.total) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>

      <div className="mb-2 text-body font-medium text-heading">
        {current.length
          ? "Classes on now"
          : next.length
            ? `Next classes: ${isoWeekdayName(next[0].dayOfWeek)}, ${formatScheduleRange(next[0])}`
            : "No classes coming up"}
      </div>
      {sessions.length > 0 && (
        <ul className="divide-y divide-(--border-default)">
          {sessions.slice(0, SHOWN).map((group) => (
            <li key={group[0].scheduleId} className="flex items-baseline justify-between gap-3 py-2 text-small">
              <span className="min-w-0">
                <span className="font-medium text-heading">{group[0].subjectCode}</span>{" "}
                <span className="text-muted">{group.map((s) => formatAcademicGroup(s.academicGroup)).join(", ")}</span>
              </span>
              <span className="whitespace-nowrap text-secondary">{roomLabel(group[0])}</span>
            </li>
          ))}
        </ul>
      )}
      {sessions.length > SHOWN && (
        <Link href="/admin/schedules" className="mt-2 inline-block text-small font-medium text-brand-500 hover:underline">
          {sessions.length - SHOWN} more in the timetable
        </Link>
      )}
    </Card>
  );
}

function groupSessions(schedules: Schedule[]): Schedule[][] {
  const map = new Map<string, Schedule[]>();
  for (const s of schedules) {
    const key = `${s.roomId}-${s.subjectId}`;
    map.set(key, [...(map.get(key) ?? []), s]);
  }
  return [...map.values()];
}
