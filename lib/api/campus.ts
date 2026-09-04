"use client";

import { apiFetch } from "@/lib/api/client";
import type { AcademicGroup } from "@/lib/api/me";
import type { Building, Floor, Room } from "@/lib/types/campus";

export function getBuildings(): Promise<Building[]> {
  return apiFetch<Building[]>("/api/buildings", { method: "GET" });
}

export function getBuilding(buildingId: number): Promise<Building> {
  return apiFetch<Building>(`/api/buildings/${buildingId}`, { method: "GET" });
}

export function getBuildingFloors(buildingId: number): Promise<Floor[]> {
  return apiFetch<Floor[]>(`/api/buildings/${buildingId}/floors`, { method: "GET" });
}

export function getFloor(floorId: number): Promise<Floor> {
  return apiFetch<Floor>(`/api/floors/${floorId}`, { method: "GET" });
}

export function getFloorRooms(floorId: number): Promise<Room[]> {
  return apiFetch<Room[]>(`/api/floors/${floorId}/rooms`, { method: "GET" });
}

export function getRooms(): Promise<Room[]> {
  return apiFetch<Room[]>("/api/rooms", { method: "GET" });
}

export function getRoom(roomId: number): Promise<Room> {
  return apiFetch<Room>(`/api/rooms/${roomId}`, { method: "GET" });
}

export function searchRooms(query: string): Promise<Room[]> {
  const trimmed = query.trim();
  if (!trimmed) return getRooms();

  return apiFetch<Room[]>(`/api/rooms/search?query=${encodeURIComponent(trimmed)}`, {
    method: "GET",
  });
}

export function getAcademicGroups(): Promise<AcademicGroup[]> {
  return apiFetch<AcademicGroup[]>("/api/academic-groups", { method: "GET" });
}
