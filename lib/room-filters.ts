import type { Room } from "@/lib/types/campus";

/** Label used for rooms whose room_type is null (about a third of them). */
export const UNSPECIFIED_TYPE = "Not specified";

export interface FreeSlot {
  date: string; // yyyy-mm-dd
  start: string; // HH:mm
  end: string; // HH:mm
}

/** Custom map filter: every non-empty part must match (AND). */
export interface RoomFilters {
  types: string[];
  buildings: string[];
  floors: number[];
  text: string;
}

export const EMPTY_FILTERS: RoomFilters = { types: [], buildings: [], floors: [], text: "" };

export function activeFilterCount(filters: RoomFilters, slot: FreeSlot | null): number {
  return (
    (filters.types.length ? 1 : 0) +
    (filters.buildings.length ? 1 : 0) +
    (filters.floors.length ? 1 : 0) +
    (filters.text.trim() ? 1 : 0) +
    (slot ? 1 : 0)
  );
}

export function hasRoomFilters(filters: RoomFilters): boolean {
  return activeFilterCount(filters, null) > 0;
}

export function matchesRoomFilters(room: Room, filters: RoomFilters): boolean {
  if (filters.types.length && !filters.types.includes(room.roomType ?? UNSPECIFIED_TYPE)) return false;
  if (filters.buildings.length && !filters.buildings.includes(room.buildingName)) return false;
  if (filters.floors.length && !filters.floors.includes(room.floorNumber)) return false;
  const q = filters.text.trim().toLowerCase();
  if (q) {
    const haystack = `${room.roomName ?? ""} ${room.roomNumber} room ${room.roomNumber}`.toLowerCase();
    if (!haystack.includes(q)) return false;
  }
  return true;
}

export function isValidSlot(slot: FreeSlot): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(slot.date) && /^\d{2}:\d{2}$/.test(slot.start) && /^\d{2}:\d{2}$/.test(slot.end) && slot.start < slot.end;
}

/** Intersect optional id sets; undefined means "no restriction". */
export function intersectIds(...sets: (Set<number> | undefined)[]): Set<number> | undefined {
  const active = sets.filter((s): s is Set<number> => !!s);
  if (!active.length) return undefined;
  const [first, ...rest] = active;
  return new Set([...first].filter((id) => rest.every((s) => s.has(id))));
}
