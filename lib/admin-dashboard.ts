import { getLocalIsoWeekday, getNextClass, sortSchedules } from "@/lib/timetable";
import { localTimeKey, myanmarDateInput, myanmarTimeInput } from "@/lib/time";
import { isReservableRoom, type Room } from "@/lib/types/campus";
import type { Reservation } from "@/lib/types/reservations";
import type { Schedule, Semester } from "@/lib/types/timetable";

export interface BuildingUse {
  buildingId: number;
  buildingName: string;
  inUse: number;
  total: number;
}

export interface CampusNow {
  buildings: BuildingUse[];
  inUse: number;
  total: number;
  /** Classes on right now. When empty, `next` holds the classes starting next. */
  current: Schedule[];
  next: Schedule[];
}

/**
 * What's happening on campus at `now`. Rooms in use come from classes and
 * approved bookings, the same two sources the backend's occupancy uses.
 * Only rooms people can book or have classes in are counted, so offices and
 * store rooms don't make every building look empty.
 */
export function campusNow(
  rooms: Room[],
  schedules: Schedule[],
  reservations: Reservation[],
  semester: Semester | null,
  now: Date,
): CampusNow {
  const date = myanmarDateInput(now);
  const time = myanmarTimeInput(now);
  const weekday = getLocalIsoWeekday(now);
  const covers = (slot: { startTime: string; endTime: string }) =>
    localTimeKey(slot.startTime) <= time && time < localTimeKey(slot.endTime);

  const inTerm = !!semester && semester.startDate <= date && date <= semester.endDate;
  const current = inTerm ? schedules.filter((s) => s.dayOfWeek === weekday && covers(s)).sort(byRoom) : [];
  const occupied = new Set(current.map((s) => s.roomId));
  for (const r of reservations) {
    if (r.status === "APPROVED" && r.reservationDate === date && covers(r)) occupied.add(r.roomId);
  }

  const classRooms = new Set(schedules.map((s) => s.roomId));
  const buildings = new Map<number, BuildingUse>();
  for (const room of rooms) {
    if (!isReservableRoom(room) && !classRooms.has(room.roomId) && !occupied.has(room.roomId)) continue;
    const entry = buildings.get(room.buildingId) ?? {
      buildingId: room.buildingId,
      buildingName: room.buildingName,
      inUse: 0,
      total: 0,
    };
    entry.total += 1;
    if (occupied.has(room.roomId)) entry.inUse += 1;
    buildings.set(room.buildingId, entry);
  }
  const list = [...buildings.values()].sort((a, b) => a.buildingId - b.buildingId);

  const first = inTerm && current.length === 0 ? getNextClass(schedules, now) : null;
  const next = first
    ? schedules
        .filter((s) => s.dayOfWeek === first.dayOfWeek && localTimeKey(s.startTime) === localTimeKey(first.startTime))
        .sort(byRoom)
    : [];

  return {
    buildings: list,
    inUse: list.reduce((sum, b) => sum + b.inUse, 0),
    total: list.reduce((sum, b) => sum + b.total, 0),
    current,
    next,
  };
}

function byRoom(a: Schedule, b: Schedule): number {
  return a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true });
}

/**
 * Overlapping classes in one room with different subjects, one array per clash.
 * Groups taking the same subject together are a joint class, not a clash.
 */
export function roomClashes(schedules: Schedule[]): Schedule[][] {
  const byRoomDay = new Map<string, Schedule[]>();
  for (const s of schedules) {
    const key = `${s.dayOfWeek}-${s.roomId}`;
    byRoomDay.set(key, [...(byRoomDay.get(key) ?? []), s]);
  }

  const clashes: Schedule[][] = [];
  const keep = (cluster: Schedule[]) => {
    if (new Set(cluster.map((s) => s.subjectId)).size > 1) clashes.push(cluster);
  };
  for (const list of byRoomDay.values()) {
    let cluster: Schedule[] = [];
    let end = "";
    for (const s of [...list].sort(sortSchedules)) {
      if (cluster.length && localTimeKey(s.startTime) >= end) {
        keep(cluster);
        cluster = [];
        end = "";
      }
      cluster.push(s);
      if (localTimeKey(s.endTime) > end) end = localTimeKey(s.endTime);
    }
    keep(cluster);
  }
  return clashes.sort((a, b) => sortSchedules(a[0], b[0]) || byRoom(a[0], b[0]));
}
