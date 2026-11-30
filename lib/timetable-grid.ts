import { localTimeKey, UIT_PERIODS } from "@/lib/time";
import type { Schedule } from "@/lib/types/timetable";

/**
 * Week-grid model for the admin timetable editor: one cell per (day, official
 * UIT period) for a single semester + academic group. Edits stay local until
 * "Save timetable", which turns the difference into create/update/delete calls.
 */

export type PeriodId = (typeof UIT_PERIODS)[number]["id"];

export interface GridCell {
  subjectId: number;
  roomId: number;
  /** Set when the cell mirrors a saved schedule. */
  scheduleId?: number;
  /** Something to double-check (e.g. an AI import guess); shown in amber. */
  note?: string;
}

export type Grid = Record<string, GridCell>;

/** roomId placeholder for an imported class whose room still has to be picked. */
export const NO_ROOM = -1;

export const cellKey = (day: number, periodId: string) => `${day}-${periodId}`;

export function parseCellKey(key: string): { day: number; periodId: string } {
  const [day, periodId] = key.split("-");
  return { day: Number(day), periodId };
}

export function periodById(periodId: string) {
  return UIT_PERIODS.find((p) => p.id === periodId);
}

/** The official period a schedule sits in exactly, if any. */
export function periodOf(schedule: Pick<Schedule, "startTime" | "endTime">) {
  const start = localTimeKey(schedule.startTime);
  const end = localTimeKey(schedule.endTime);
  return UIT_PERIODS.find((p) => p.startTime === start && p.endTime === end);
}

/**
 * Builds the grid for one group. Schedules that don't line up with a single
 * official period (custom times) can't be shown as a cell, so they're returned
 * separately and left untouched by Save.
 */
export function gridFromSchedules(groupSchedules: Schedule[]): { grid: Grid; otherTimes: Schedule[] } {
  const grid: Grid = {};
  const otherTimes: Schedule[] = [];
  for (const s of groupSchedules) {
    const period = periodOf(s);
    const key = period && cellKey(s.dayOfWeek, period.id);
    if (!key || grid[key]) {
      otherTimes.push(s);
      continue;
    }
    grid[key] = { subjectId: s.subjectId, roomId: s.roomId, scheduleId: s.scheduleId };
  }
  return { grid, otherTimes };
}

export interface GridDiff {
  creates: { key: string; cell: GridCell }[];
  updates: { key: string; cell: GridCell; scheduleId: number }[];
  deletes: number[];
}

export function diffGrid(original: Grid, current: Grid): GridDiff {
  const diff: GridDiff = { creates: [], updates: [], deletes: [] };
  const keptIds = new Set<number>();
  for (const [key, cell] of Object.entries(current)) {
    if (cell.scheduleId === undefined) {
      diff.creates.push({ key, cell });
      continue;
    }
    keptIds.add(cell.scheduleId);
    const before = Object.values(original).find((c) => c.scheduleId === cell.scheduleId);
    const movedFrom = Object.entries(original).find(([, c]) => c.scheduleId === cell.scheduleId)?.[0];
    if (!before || before.subjectId !== cell.subjectId || before.roomId !== cell.roomId || movedFrom !== key) {
      diff.updates.push({ key, cell, scheduleId: cell.scheduleId });
    }
  }
  for (const cell of Object.values(original)) {
    if (cell.scheduleId !== undefined && !keptIds.has(cell.scheduleId)) diff.deletes.push(cell.scheduleId);
  }
  return diff;
}

export const changeCount = (d: GridDiff) => d.creates.length + d.updates.length + d.deletes.length;

/** Another group's class in the same room at an overlapping time, if any. */
export function roomClash(
  semesterSchedules: Schedule[],
  groupId: number,
  day: number,
  periodId: string,
  roomId: number,
): Schedule | undefined {
  const period = periodById(periodId);
  if (!period) return undefined;
  return semesterSchedules.find(
    (s) =>
      s.academicGroup.groupId !== groupId &&
      s.roomId === roomId &&
      s.dayOfWeek === day &&
      localTimeKey(s.startTime) < period.endTime &&
      localTimeKey(s.endTime) > period.startTime,
  );
}

/**
 * A free room to use instead of `preferred` for this slot: same room type,
 * same building first, then same type anywhere. Undefined if none is free.
 */
export function freeAlternativeRoom<R extends { roomId: number; roomType: string | null; buildingId: number; roomNumber: string }>(
  rooms: R[],
  semesterSchedules: Schedule[],
  groupId: number,
  day: number,
  periodId: string,
  preferred: R,
): R | undefined {
  const free = rooms.filter(
    (r) =>
      r.roomId !== preferred.roomId &&
      r.roomType === preferred.roomType &&
      !roomClash(semesterSchedules, groupId, day, periodId, r.roomId),
  );
  const byNumber = (a: R, b: R) => a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true });
  return (
    free.filter((r) => r.buildingId === preferred.buildingId).sort(byNumber)[0] ?? free.sort(byNumber)[0]
  );
}
