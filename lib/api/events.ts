"use client";

import { apiFetch } from "@/lib/api/client";
import type {
  Event,
  EventCreateRequest,
  EventFilters,
  EventUpdateRequest,
  UpcomingEventFilters,
} from "@/lib/types/events";

function eventQuery(filters: EventFilters | UpcomingEventFilters = {}): string {
  const params = new URLSearchParams();
  if (filters.clubId !== undefined) params.set("clubId", String(filters.clubId));
  if ("from" in filters && filters.from) params.set("from", filters.from);
  if ("to" in filters && filters.to) params.set("to", filters.to);
  if (filters.location) params.set("location", filters.location);
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function getEvents(filters: EventFilters = {}): Promise<Event[]> {
  return apiFetch<Event[]>(`/api/events${eventQuery(filters)}`, { method: "GET" });
}

export function getUpcomingEvents(filters: UpcomingEventFilters = {}): Promise<Event[]> {
  return apiFetch<Event[]>(`/api/events/upcoming${eventQuery(filters)}`, { method: "GET" });
}

export function getEvent(eventId: number): Promise<Event> {
  return apiFetch<Event>(`/api/events/${eventId}`, { method: "GET" });
}

export function createEvent(request: EventCreateRequest): Promise<Event> {
  return apiFetch<Event>("/api/events", {
    method: "POST",
    body: { ...request },
  });
}

export function updateEvent(eventId: number, request: EventUpdateRequest): Promise<Event> {
  return apiFetch<Event>(`/api/events/${eventId}`, {
    method: "PUT",
    body: { ...request },
  });
}

export function deleteEvent(eventId: number): Promise<void> {
  return apiFetch<void>(`/api/events/${eventId}`, { method: "DELETE" });
}

