export interface Event {
  eventId: number;
  title: string;
  description: string | null;
  startDatetime: string;
  endDatetime: string;
  location: string | null;
  imageUrl: string | null;
  createdById: string;
  createdByName: string;
  clubId: number | null;
  clubName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EventCreateRequest {
  clubId: number | null;
  title: string;
  description?: string | null;
  startDatetime: string;
  endDatetime: string;
  location?: string | null;
  imageUrl?: string | null;
}

export interface EventUpdateRequest {
  title: string;
  description?: string | null;
  startDatetime: string;
  endDatetime: string;
  location?: string | null;
  imageUrl?: string | null;
}

export interface EventFilters {
  clubId?: number;
  from?: string;
  to?: string;
  location?: string;
}

export type UpcomingEventFilters = Pick<EventFilters, "clubId" | "location">;

