"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shell/page-header";
import { SearchAutocomplete } from "@/components/search-autocomplete";
import { MapPlaceholder, RoomDetailPopover, VenueEventPopover } from "@/components/campus/map-placeholder";
import { Select } from "@/components/ui/select";
import { getRoom, getRooms } from "@/lib/api/campus";
import { getUpcomingEvents } from "@/lib/api/events";
import { eventErrorMessage } from "@/lib/events";
import { isEventVenue } from "@/lib/types/campus";
import type { Room } from "@/lib/types/campus";
import type { Event } from "@/lib/types/events";

export default function CampusMapPage() {
  const router = useRouter();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selected, setSelected] = useState<Room | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [venueEvents, setVenueEvents] = useState<Event[]>([]);
  const [venueEventsLoading, setVenueEventsLoading] = useState(false);
  const [venueEventsError, setVenueEventsError] = useState<string | null>(null);
  const [roomTypeFilter, setRoomTypeFilter] = useState("");

  // Built from whatever's actually in the data rather than hardcoded — the
  // live room_type vocabulary doesn't match any fixed enum (see
  // data_room_type_drift memory) and about a third of rooms have none set.
  const roomTypeOptions = useMemo(
    () => Array.from(new Set(rooms.map((r) => r.roomType).filter((t): t is string => !!t))).sort(),
    [rooms],
  );
  // The scene doesn't need to know *why* a room is highlighted — just which
  // ones are, as plain ids — so this stays a room-type-only concept here and
  // CampusScene stays reusable for whatever filter comes next (e.g. currently
  // reservable/occupied).
  const highlightedRoomIds = useMemo(() => {
    if (!roomTypeFilter) return undefined;
    return new Set(rooms.filter((r) => r.roomType === roomTypeFilter).map((r) => r.roomId));
  }, [rooms, roomTypeFilter]);

  useEffect(() => {
    let mounted = true;
    getRooms()
      .then((data) => {
        if (mounted) setRooms(data);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  // The hall isn't a filter — it's the click-through point on the map for
  // campus-wide event info, so this deliberately doesn't scope by location.
  // Unfiltered /upcoming already covers both university-wide and club events.
  const loadVenueEvents = () => {
    setVenueEvents([]);
    setVenueEventsLoading(true);
    setVenueEventsError(null);
    getUpcomingEvents()
      .then(setVenueEvents)
      .catch((err) => setVenueEventsError(eventErrorMessage(err)))
      .finally(() => setVenueEventsLoading(false));
  };

  const selectRoom = (room: Room) => {
    setSelected(room);
    setDetailLoading(true);
    setDetailError(null);

    getRoom(room.roomId)
      .then(setSelected)
      .catch(() => setDetailError("Room details could not be loaded."))
      .finally(() => setDetailLoading(false));

    if (isEventVenue(room)) loadVenueEvents();
  };

  return (
    <div>
      <PageHeader breadcrumb={["Home", "Campus Map"]} />

      <MapPlaceholder
        height="clamp(560px, 72vh, 720px)"
        rooms={rooms}
        selectedRoomId={selected?.roomId}
        onSelectRoom={selectRoom}
        highlightedRoomIds={highlightedRoomIds}
      >
        <div className="absolute top-4 left-4 flex w-[520px] max-w-[calc(100%-32px)] gap-2">
          <div className="min-w-0 flex-1">
            <SearchAutocomplete onSelect={selectRoom} roomTypeFilter={roomTypeFilter || undefined} />
          </div>
          <div className="w-44 shrink-0">
            <Select
              options={["All room types", ...roomTypeOptions]}
              value={roomTypeFilter || "All room types"}
              onChange={(event) =>
                setRoomTypeFilter(event.target.value === "All room types" ? "" : event.target.value)
              }
            />
          </div>
        </div>
        {selected &&
          (isEventVenue(selected) ? (
            <VenueEventPopover
              room={selected}
              events={venueEvents}
              loading={venueEventsLoading}
              error={venueEventsError}
              onSelectEvent={(event) => router.push(`/student/events/${event.eventId}`)}
              onViewAllEvents={() => router.push("/student/events")}
              onRetry={loadVenueEvents}
              onClose={() => setSelected(null)}
            />
          ) : (
            <RoomDetailPopover
              room={selected}
              loading={detailLoading}
              error={detailError}
              onReserve={() => router.push(`/student/reservations?roomId=${selected.roomId}`)}
              onRetry={() => selectRoom(selected)}
              onClose={() => setSelected(null)}
            />
          ))}
      </MapPlaceholder>
    </div>
  );
}
