import type { Schedule, Semester } from "@/lib/types/timetable";
import { formatLocalTime, localTimeKey, myanmarIsoWeekday, myanmarTimeInput, todayMyanmarDateInput } from "@/lib/time";

export const ISO_WEEKDAYS = [
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
  { value: 7, label: "Sunday" },
] as const;

export function isoWeekdayName(dayOfWeek: number): string {
  return ISO_WEEKDAYS.find((day) => day.value === dayOfWeek)?.label ?? `Day ${dayOfWeek}`;
}

export function getLocalIsoWeekday(date = new Date()): number {
  return myanmarIsoWeekday(date);
}

export function formatScheduleTime(time: string): string {
  return formatLocalTime(time);
}

export function formatScheduleRange(schedule: Pick<Schedule, "startTime" | "endTime">): string {
  return `${formatScheduleTime(schedule.startTime)} - ${formatScheduleTime(schedule.endTime)}`;
}

export function roomLabel(schedule: Pick<Schedule, "roomNumber">): string {
  return `Room ${schedule.roomNumber}`;
}

export function sortSchedules(a: Schedule, b: Schedule): number {
  return a.dayOfWeek - b.dayOfWeek || localTimeKey(a.startTime).localeCompare(localTimeKey(b.startTime));
}

export function getTodaysClasses(schedules: Schedule[], date = new Date()): Schedule[] {
  const today = getLocalIsoWeekday(date);
  return schedules
    .filter((schedule) => schedule.dayOfWeek === today)
    .sort((a, b) => localTimeKey(a.startTime).localeCompare(localTimeKey(b.startTime)));
}

export function getNextClass(schedules: Schedule[], date = new Date()): Schedule | null {
  if (schedules.length === 0) return null;

  const today = getLocalIsoWeekday(date);
  const currentTime = myanmarTimeInput(date);
  const laterToday = getTodaysClasses(schedules, date).find(
    (schedule) => localTimeKey(schedule.startTime) > currentTime,
  );

  if (laterToday) return laterToday;

  const sorted = [...schedules].sort(sortSchedules);
  for (let offset = 1; offset <= 7; offset += 1) {
    const day = ((today + offset - 1) % 7) + 1;
    const next = sorted.find((schedule) => schedule.dayOfWeek === day);
    if (next) return next;
  }

  return null;
}

// Mirrors the backend's "current semester" resolution (start <= today <= end)
// so viewing another year/section's timetable stays scoped to one term instead
// of mixing schedules from back-to-back semesters together.
export function findActiveSemester(semesters: Semester[], today = todayMyanmarDateInput()): Semester | null {
  return semesters.find((semester) => semester.startDate <= today && today <= semester.endDate) ?? null;
}

export function timetableErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) {
    return "We could not load your timetable. Please try again.";
  }

  const message = error.message.toLowerCase();
  if (message.includes("academic group") && message.includes("not assigned")) {
    return "Your academic group has not been assigned yet.";
  }
  if (message.includes("multiple active semesters")) {
    return "The current term timetable is temporarily unavailable because multiple active semesters are configured.";
  }

  return "We could not load your timetable. Please try again.";
}
