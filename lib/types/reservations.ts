export type ReservationStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

export interface AvailabilityConflict {
  type: "SCHEDULE" | "APPROVED_RESERVATION" | string;
  startTime: string;
  endTime: string;
  description: string;
}

export interface RoomAvailability {
  roomId: number;
  date: string;
  startTime: string;
  endTime: string;
  available: boolean;
  conflicts: AvailabilityConflict[];
}

/** Reservation requests the signed-in user can still make today (Myanmar time). Limit fields are null for admins. */
export interface ReservationQuota {
  dailyLimit: number | null;
  usedToday: number;
  remainingToday: number | null;
}

export interface RoomOccupancy {
  date: string;
  time: string;
  occupiedRoomIds: number[];
}

export interface Reservation {
  reservationId: number;
  userId: string;
  userEmail: string;
  userFullName: string;
  roomId: number;
  roomNumber: string;
  roomName: string | null;
  buildingId: number;
  buildingName: string;
  floorId: number;
  floorNumber: number;
  reservationDate: string;
  startTime: string;
  endTime: string;
  purpose: string;
  status: ReservationStatus;
  approvedByUserId: string | null;
  approvedByEmail: string | null;
  approvedByFullName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReservationCreateRequest {
  roomId: number;
  reservationDate: string;
  startTime: string;
  endTime: string;
  purpose: string;
}

export interface AdminReservationFilters {
  status?: ReservationStatus;
  roomId?: number;
  userId?: string;
  date?: string;
}

