export interface Building {
  buildingId: number;
  buildingName: string;
  description: string | null;
}

export interface Floor {
  floorId: number;
  buildingId: number;
  buildingName: string;
  floorNumber: number;
}

export interface Room {
  roomId: number;
  roomNumber: string;
  roomName: string | null;
  roomType: string | null;
  description: string | null;
  buildingId: number;
  buildingName: string;
  floorId: number;
  floorNumber: number;
  modelObjectId: string | null;
}

export function roomDisplayName(room: Room): string {
  return room.roomName?.trim() || `Room ${room.roomNumber}`;
}

export function roomLocationLabel(room: Room): string {
  return `${room.buildingName} - Floor ${room.floorNumber}`;
}

// The live `rooms.room_type` values are human-readable labels, not the
// backend's RoomType.java constants (CLASSROOM/LABORATORY/...) — those don't
// appear anywhere in the actual data, which instead has values like
// "Classroom", "Computer Lab", "Graduate Classroom", "Research Lab",
// "Theater", "Administrative", or null (confirmed via a direct DB check:
// `SELECT room_type, count(*) FROM rooms GROUP BY room_type`). Only the two
// types explicitly requested are reservable — "Graduate Classroom" and
// "Research Lab"/"Teaching Lab" sound similar but are deliberately excluded.
const RESERVABLE_ROOM_TYPES = new Set(["Classroom", "Computer Lab", "Theater"]);

// The Multipurpose Hall is reservable too, despite its room_type being
// "Shared Space" (a type shared with 4 other, non-reservable rooms — Library,
// Refreshment Room, Shrine Room, XR Room) — so it's special-cased by identity
// via isEventVenue rather than folding "Shared Space" into the reservable set.
export function isReservableRoom(room: Pick<Room, "roomType" | "modelObjectId">): boolean {
  return isEventVenue(room) || (!!room.roomType && RESERVABLE_ROOM_TYPES.has(room.roomType));
}

// room_type isn't a reliable way to single out the hall — "Shared Space" (its
// live value) is shared by 4 other rooms. modelObjectId is unique per room
// and was linked to the GLB's "room_mph" node specifically for this (see
// data_room_type_drift memory: it was NULL until fixed directly in the DB).
export function isEventVenue(room: Pick<Room, "modelObjectId">): boolean {
  return room.modelObjectId === "room_mph";
}
