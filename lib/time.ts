export const MYANMAR_TIME_ZONE = "Asia/Yangon";
export const MYANMAR_OFFSET = "+06:30";

export const UIT_PERIODS = [
  { id: "1", label: "Period 1", startTime: "08:30", endTime: "09:30" },
  { id: "2", label: "Period 2", startTime: "09:40", endTime: "10:40" },
  { id: "3", label: "Period 3", startTime: "10:50", endTime: "11:50" },
  { id: "4", label: "Period 4", startTime: "12:40", endTime: "13:40" },
  { id: "5", label: "Period 5", startTime: "13:50", endTime: "14:50" },
  { id: "6", label: "Period 6", startTime: "15:00", endTime: "16:00" },
] as const;

/** "8:30 - 9:30" or "12:40 - 1:40": 12-hour, no AM/PM. */
export function periodTimeRange(period: { startTime: string; endTime: string }): string {
  const short = (value: string) => {
    const [hour, minute] = value.split(":");
    return `${Number(hour) % 12 || 12}:${minute}`;
  };
  return `${short(period.startTime)} - ${short(period.endTime)}`;
}

/** Same, from a period id. Falls back to the id if it isn't an official period. */
export function periodIdTimeRange(periodId: string): string {
  const period = UIT_PERIODS.find((p) => p.id === periodId);
  return period ? periodTimeRange(period) : `period ${periodId}`;
}

export function formatLocalTime(value: string): string {
  const [hour = "00", minute = "00"] = value.split(":");
  return `${hour.padStart(2, "0")}:${minute.padStart(2, "0")}`;
}

export function localTimeKey(value: string): string {
  return formatLocalTime(value);
}

export function todayMyanmarDateInput(): string {
  return myanmarDateParts(new Date()).date;
}

export function myanmarDateInput(date = new Date()): string {
  return myanmarDateParts(date).date;
}

export function myanmarIsoWeekday(date = new Date()): number {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: MYANMAR_TIME_ZONE,
    weekday: "short",
  }).format(date);
  return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(weekday) + 1;
}

export function myanmarTimeInput(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: MYANMAR_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("hour")}:${get("minute")}`;
}

function myanmarDateParts(date: Date): { date: string; year: string; month: string; day: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: MYANMAR_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const year = get("year");
  const month = get("month");
  const day = get("day");
  return { date: `${year}-${month}-${day}`, year, month, day };
}

export function toMyanmarDateTimeLocal(value: string): string {
  const date = new Date(value);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: MYANMAR_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

export function fromMyanmarDateTimeLocal(value: string): string {
  return `${value}:00${MYANMAR_OFFSET}`;
}
