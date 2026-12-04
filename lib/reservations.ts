import { ApiError } from "@/lib/api/client";
import { formatLocalTime } from "@/lib/time";
import type { Tone } from "@/lib/data";
import type { Reservation, ReservationStatus } from "@/lib/types/reservations";

export const RESERVATION_STATUSES: ReservationStatus[] = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
];

const STATUS_LABELS: Record<ReservationStatus, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

const STATUS_TONES: Record<ReservationStatus, Tone> = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "error",
  CANCELLED: "neutral",
};

export function reservationStatusLabel(status: ReservationStatus): string {
  return STATUS_LABELS[status];
}

export function reservationStatusTone(status: ReservationStatus): Tone {
  return STATUS_TONES[status];
}

export function formatReservationTime(time: string): string {
  return formatLocalTime(time);
}

export function formatReservationRange(reservation: Pick<Reservation, "startTime" | "endTime">): string {
  return `${formatReservationTime(reservation.startTime)} - ${formatReservationTime(reservation.endTime)}`;
}

export function formatReservationDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

export function roomReservationLabel(reservation: Pick<Reservation, "roomNumber">): string {
  return `Room ${reservation.roomNumber}`;
}

export function canCancelReservation(reservation: Reservation): boolean {
  return reservation.status === "PENDING" || reservation.status === "APPROVED";
}

export function validateReservationDraft(input: {
  roomId: number | null;
  reservationDate: string;
  startTime: string;
  endTime: string;
  purpose: string;
}): string | null {
  if (!input.roomId) return "Choose a room.";
  if (!input.reservationDate) return "Choose a date.";
  if (!input.startTime || !input.endTime) return "Choose a start and end time.";
  if (input.endTime <= input.startTime) return "End time must be after start time.";
  if (!input.purpose.trim()) return "Purpose is required.";
  if (input.purpose.trim().length > 500) return "Purpose must be 500 characters or fewer.";
  return null;
}

export function reservationErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 400) return error.message || "Check the reservation details and try again.";
    if (error.status === 403) return "You are not permitted to change this reservation.";
    if (error.status === 404) return "The room or reservation could not be found.";
    if (error.status === 409) {
      const message = error.message.toLowerCase();
      // Daily limit and "you already have a booking then": the backend's wording is already written for students.
      if (message.includes("today's limit") || message.includes("you already have a reservation")) {
        return error.message;
      }
      if (message.includes("official schedule") || message.includes("approved reservation")) {
        return "This room is no longer available for that time.";
      }
      if (message.includes("cancelled")) {
        return "This reservation cannot be cancelled from its current status.";
      }
      if (message.includes("approved")) return "Only pending reservations can be approved.";
      if (message.includes("rejected")) return "Only pending reservations can be rejected.";
      return "This reservation conflicts with the current room schedule.";
    }
  }

  return "We could not complete the reservation request. Please try again.";
}
