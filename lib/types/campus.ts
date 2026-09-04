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
