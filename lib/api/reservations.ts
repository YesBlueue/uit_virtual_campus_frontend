"use client";

import { apiFetch } from "@/lib/api/client";
import type {
  AdminReservationFilters,
  Reservation,
  ReservationCreateRequest,
  ReservationQuota,
  RoomAvailability,
  RoomOccupancy,
} from "@/lib/types/reservations";

export function checkRoomAvailability(
  roomId: number,
  date: string,
  startTime: string,
  endTime: string,
): Promise<RoomAvailability> {
  const params = new URLSearchParams({ date, startTime, endTime });
  return apiFetch<RoomAvailability>(`/api/rooms/${roomId}/availability?${params.toString()}`, {
    method: "GET",
  });
}

/** Every room occupied by an official schedule or approved reservation right now. */
export function getCurrentRoomOccupancy(): Promise<RoomOccupancy> {
  return apiFetch<RoomOccupancy>("/api/rooms/availability", { method: "GET" });
}

export function createReservation(request: ReservationCreateRequest): Promise<Reservation> {
  return apiFetch<Reservation>("/api/reservations", {
    method: "POST",
    body: { ...request },
  });
}

export function getMyReservations(): Promise<Reservation[]> {
  return apiFetch<Reservation[]>("/api/reservations/me", { method: "GET" });
}

export function getMyReservationQuota(): Promise<ReservationQuota> {
  return apiFetch<ReservationQuota>("/api/reservations/me/quota", { method: "GET" });
}

export function getReservation(reservationId: number): Promise<Reservation> {
  return apiFetch<Reservation>(`/api/reservations/${reservationId}`, { method: "GET" });
}

export function cancelReservation(reservationId: number): Promise<Reservation> {
  return apiFetch<Reservation>(`/api/reservations/${reservationId}/cancel`, { method: "PATCH" });
}

export function getAdminReservations(filters: AdminReservationFilters = {}): Promise<Reservation[]> {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.roomId !== undefined) params.set("roomId", String(filters.roomId));
  if (filters.userId) params.set("userId", filters.userId);
  if (filters.date) params.set("date", filters.date);

  const query = params.toString();
  return apiFetch<Reservation[]>(`/api/admin/reservations${query ? `?${query}` : ""}`, {
    method: "GET",
  });
}

export function approveReservation(reservationId: number): Promise<Reservation> {
  return apiFetch<Reservation>(`/api/admin/reservations/${reservationId}/approve`, {
    method: "PATCH",
  });
}

export function rejectReservation(reservationId: number): Promise<Reservation> {
  return apiFetch<Reservation>(`/api/admin/reservations/${reservationId}/reject`, {
    method: "PATCH",
  });
}
