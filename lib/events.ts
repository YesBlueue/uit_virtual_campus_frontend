import { ApiError } from "@/lib/api/client";
import type { CurrentUser } from "@/lib/api/me";
import { fromMyanmarDateTimeLocal, MYANMAR_TIME_ZONE, toMyanmarDateTimeLocal } from "@/lib/time";
import type { MyClub } from "@/lib/types/clubs";
import type { Event, EventCreateRequest, EventUpdateRequest } from "@/lib/types/events";

export function eventContextLabel(event: Pick<Event, "clubId" | "clubName">): string {
  return event.clubId ? event.clubName ?? `Club #${event.clubId}` : "University Event";
}

export function canManageEvent(
  user: CurrentUser | null | undefined,
  event: Event,
  ledClubs: MyClub[],
): boolean {
  if (!user) return false;
  if (user.roles.includes("ADMIN")) return true;
  if (!event.clubId) return false;
  return ledClubs.some((club) => club.leader && club.clubId === event.clubId);
}

export function toDateTimeLocal(value: string): string {
  return toMyanmarDateTimeLocal(value);
}

export function fromDateTimeLocal(value: string): string {
  return fromMyanmarDateTimeLocal(value);
}

export function formatEventDateTimeRange(event: Pick<Event, "startDatetime" | "endDatetime">): string {
  const start = new Date(event.startDatetime);
  const end = new Date(event.endDatetime);
  const sameDay = toDateTimeLocal(event.startDatetime).slice(0, 10) === toDateTimeLocal(event.endDatetime).slice(0, 10);
  const dateFormatter = new Intl.DateTimeFormat(undefined, {
    timeZone: MYANMAR_TIME_ZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const timeFormatter = new Intl.DateTimeFormat(undefined, {
    timeZone: MYANMAR_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  });

  if (sameDay) {
    return `${dateFormatter.format(start)} - ${timeFormatter.format(start)} to ${timeFormatter.format(end)}`;
  }

  return `${dateFormatter.format(start)}, ${timeFormatter.format(start)} - ${dateFormatter.format(
    end,
  )}, ${timeFormatter.format(end)}`;
}

export function validateEventDraft(
  input: Pick<EventCreateRequest | EventUpdateRequest, "title" | "description" | "startDatetime" | "endDatetime" | "location" | "imageUrl">,
): string | null {
  if (!input.title.trim()) return "Title is required.";
  if (input.title.trim().length > 255) return "Title must be 255 characters or fewer.";
  if (!input.startDatetime || !input.endDatetime) return "Start and end datetime are required.";
  if (input.endDatetime <= input.startDatetime) return "End datetime must be after start datetime.";
  if ((input.description?.trim().length ?? 0) > 5000) {
    return "Description must be 5000 characters or fewer.";
  }
  if ((input.location?.trim().length ?? 0) > 500) return "Location must be 500 characters or fewer.";
  const imageUrl = input.imageUrl?.trim() ?? "";
  if (imageUrl && !/^https?:\/\/.+/i.test(imageUrl)) {
    return "Image URL must start with http:// or https://.";
  }
  if (imageUrl.length > 1000) return "Image URL must be 1000 characters or fewer.";
  return null;
}

export function eventErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 400) return error.message || "Check the event details and try again.";
    if (error.status === 403) return "You are not allowed to manage this event.";
    if (error.status === 404) return "This event could not be found.";
    if (error.status === 409) return error.message || "The event request conflicts with the current event state.";
  }
  return "We could not complete the event request. Please try again.";
}

export function cleanEventDraft<T extends Record<string, string | number | null>>(draft: T): T {
  return Object.fromEntries(
    Object.entries(draft).map(([key, value]) => [key, typeof value === "string" ? value.trim() : value]),
  ) as T;
}
