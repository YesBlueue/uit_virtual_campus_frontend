"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shell/page-header";
import { SearchAutocomplete } from "@/components/search-autocomplete";
import { MapPlaceholder, RoomDetailPopover, VenueEventPopover } from "@/components/campus/map-placeholder";
import { Select } from "@/components/ui/select";
import { getRoom, getRooms } from "@/lib/api/campus";
import { getUpcomingEvents } from "@/lib/api/events";
import { getCurrentRoomOccupancy } from "@/lib/api/reservations";
import { getMyTimetable } from "@/lib/api/timetable";
import { eventErrorMessage } from "@/lib/events";
import { getTodaysClasses } from "@/lib/timetable";
import { isEventVenue, isReservableRoom } from "@/lib/types/campus";
import type { Room } from "@/lib/types/campus";
import type { Event } from "@/lib/types/events";
import type { Schedule } from "@/lib/types/timetable";

const RESERVABLE_FILTER = "Currently Reservable Rooms";
const OCCUPIED_FILTER = "Currently Occupied Rooms";
const MY_CLASSES_FILTER = "My Classes Today";

export default function CampusMapPage() {
  const router = useRouter();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selected, setSelected] = useState<Room | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [venueEvents, setVenueEvents] = useState<Event[]>([]);
  const [venueEventsLoading, setVenueEventsLoading] = useState(false);
  const [venueEventsError, setVenueEventsError] = useState<string | null>(null);
  const [roomFilter, setRoomFilter] = useState("");
  // null = not loaded yet (occupancy-based filter options render as empty
  // until this resolves, same as any other room selected while data is loading).
  const [occupiedRoomIds, setOccupiedRoomIds] = useState<Set<number> | null>(null);
  // Own timetable, for the "My Classes Today" filter — silently stays empty
  // (option just highlights nothing) if it fails to load, e.g. no academic
  // group assigned yet, same tolerance as the other map data fetches below.
  const [mySchedules, setMySchedules] = useState<Schedule[]>([]);

  // Built from whatever's actually in the data rather than hardcoded — the
  // live room_type vocabulary doesn't match any fixed enum (see
  // data_room_type_drift memory) and about a third of rooms have none set.
  const roomTypeOptions = useMemo(
    () => Array.from(new Set(rooms.map((r) => r.roomType).filter((t): t is string => !!t))).sort(),
    [rooms],
  );
  // The scene (and search box) don't need to know *why* a room is highlighted
  // — just which ones are, as plain ids — so CampusScene stays reusable for
  // whatever filter comes next.
  const highlightedRoomIds = useMemo(() => {
    if (roomFilter === RESERVABLE_FILTER) {
      if (!occupiedRoomIds) return undefined;
      return new Set(
        rooms.filter((r) => isReservableRoom(r) && !occupiedRoomIds.has(r.roomId)).map((r) => r.roomId),
      );
    }
    if (roomFilter === OCCUPIED_FILTER) {
      if (!occupiedRoomIds) return undefined;
      return new Set(rooms.filter((r) => occupiedRoomIds.has(r.roomId)).map((r) => r.roomId));
    }
    if (roomFilter === MY_CLASSES_FILTER) {
      return new Set(getTodaysClasses(mySchedules).map((s) => s.roomId));
    }
    if (!roomFilter) return undefined;
    return new Set(rooms.filter((r) => r.roomType === roomFilter).map((r) => r.roomId));
  }, [rooms, roomFilter, occupiedRoomIds, mySchedules]);

  // "Free" means reservable-and-not-currently-occupied, matching the
  // Currently Reservable Rooms filter above — counting non-reservable rooms
  // (bathrooms, offices) as "occupied" in a stat like this would be misleading.
  const buildingOccupancy = useMemo(() => {
    if (!occupiedRoomIds) return undefined;
    const map = new Map<number, { free: number; total: number }>();
    for (const room of rooms) {
      if (!isReservableRoom(room)) continue;
      const entry = map.get(room.buildingId) ?? { free: 0, total: 0 };
      entry.total += 1;
      if (!occupiedRoomIds.has(room.roomId)) entry.free += 1;
      map.set(room.buildingId, entry);
    }
    return map;
  }, [rooms, occupiedRoomIds]);

  useEffect(() => {
    let mounted = true;
    getRooms()
      .then((data) => {
        if (mounted) setRooms(data);
      })
      .catch(() => {});
    getCurrentRoomOccupancy()
      .then((data) => {
        if (mounted) setOccupiedRoomIds(new Set(data.occupiedRoomIds));
      })
      .catch(() => {});
    getMyTimetable()
      .then((data) => {
        if (mounted) setMySchedules(data);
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

    // Refreshed on every selection, not just page load, so the status badge
    // doesn't go stale if the map's been open a while before a room is clicked.
    getCurrentRoomOccupancy()
      .then((data) => setOccupiedRoomIds(new Set(data.occupiedRoomIds)))
      .catch(() => {});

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
        buildingOccupancy={buildingOccupancy}
      >
        <div className="absolute top-4 left-4 flex w-[560px] max-w-[calc(100%-32px)] gap-2">
          <div className="min-w-0 flex-1">
            <SearchAutocomplete onSelect={selectRoom} highlightedRoomIds={highlightedRoomIds} />
          </div>
          <div className="w-52 shrink-0">
            <Select
              options={["All rooms", RESERVABLE_FILTER, OCCUPIED_FILTER, MY_CLASSES_FILTER, ...roomTypeOptions]}
              value={roomFilter || "All rooms"}
              onChange={(event) => setRoomFilter(event.target.value === "All rooms" ? "" : event.target.value)}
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
              key={selected.roomId}
              room={selected}
              loading={detailLoading}
              error={detailError}
              occupiedRoomIds={occupiedRoomIds ?? undefined}
              onReserve={() => router.push(`/student/reservations?roomId=${selected.roomId}`)}
              onRetry={() => selectRoom(selected)}
              onClose={() => setSelected(null)}
            />
          ))}
      </MapPlaceholder>
    </div>
  );
}
