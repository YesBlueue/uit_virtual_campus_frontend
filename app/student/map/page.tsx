"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { PageHeader } from "@/components/shell/page-header";
import { SearchAutocomplete } from "@/components/search-autocomplete";
import { MapPlaceholder, RoomDetailPopover } from "@/components/campus/map-placeholder";
import { RoomFilterPanel, RoomMatchList, useFreeRoomCheck } from "@/components/campus/room-filter-panel";
import type { FocusRequest } from "@/components/campus/room-focus";
import { FOCUS_ROOM_EVENT, FOCUS_ROOM_PARAM } from "@/lib/campus-map";
import { Select } from "@/components/ui/select";
import { getRoom, getRooms } from "@/lib/api/campus";
import { getUpcomingEvents } from "@/lib/api/events";
import { getCurrentRoomOccupancy } from "@/lib/api/reservations";
import { getMyTimetable } from "@/lib/api/timetable";
import { eventErrorMessage } from "@/lib/events";
import { getTodaysClasses } from "@/lib/timetable";
import {
  activeFilterCount,
  EMPTY_FILTERS,
  hasRoomFilters,
  intersectIds,
  matchesRoomFilters,
  type FreeSlot,
  type RoomFilters,
} from "@/lib/room-filters";
import { isEventVenue, isReservableRoom } from "@/lib/types/campus";
import type { Room } from "@/lib/types/campus";
import type { Event } from "@/lib/types/events";
import type { Schedule } from "@/lib/types/timetable";

const RESERVABLE_FILTER = "Currently Reservable Rooms";
const OCCUPIED_FILTER = "Currently Occupied Rooms";
const MY_CLASSES_FILTER = "My Classes Today";

export default function CampusMapPage() {
  const router = useRouter();
  const { isGuest } = useAuth();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selected, setSelected] = useState<Room | null>(null);
  // Set when a room is picked from a search or list (glide to it, ghost the rest);
  // cleared by a plain click on the map, closing the details, or moving the map.
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const focusKey = useRef(0);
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
  // Custom filter (chips + "Free during"), combined with the preset dropdown using AND.
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [customFilters, setCustomFilters] = useState<RoomFilters>(EMPTY_FILTERS);
  const [freeSlot, setFreeSlot] = useState<FreeSlot | null>(null);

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
  const presetRoomIds = useMemo(() => {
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

  const customRooms = useMemo(
    () => (hasRoomFilters(customFilters) ? rooms.filter((r) => matchesRoomFilters(r, customFilters)) : rooms),
    [rooms, customFilters],
  );
  // "Free during" only checks rooms that already pass the preset + chip filters.
  const freeCandidates = useMemo(
    () => (presetRoomIds ? customRooms.filter((r) => presetRoomIds.has(r.roomId)) : customRooms),
    [customRooms, presetRoomIds],
  );
  const freeCheck = useFreeRoomCheck(freeCandidates, freeSlot);
  const customActive = activeFilterCount(customFilters, freeSlot) > 0;
  const highlightedRoomIds = useMemo(() => {
    if (!customActive) return presetRoomIds;
    const chipIds = hasRoomFilters(customFilters) ? new Set(customRooms.map((r) => r.roomId)) : undefined;
    // While the slot is still being checked (or can't be), show nothing rather than a misleading set.
    const freeIds = !freeSlot ? undefined : freeCheck.status === "done" ? freeCheck.freeIds : new Set<number>();
    return intersectIds(presetRoomIds, chipIds, freeIds) ?? new Set<number>();
  }, [customActive, customFilters, customRooms, freeCheck, freeSlot, presetRoomIds]);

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
    // Guests have no class of their own to highlight on the map.
    if (!isGuest) {
      getMyTimetable()
        .then((data) => {
          if (mounted) setMySchedules(data);
        })
        .catch(() => {});
    }
    return () => {
      mounted = false;
    };
  }, [isGuest]);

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

  /** focus: true = glide to the room, false = just select it; omitted = leave the focus as it is. */
  const selectRoom = (room: Room, focus?: boolean) => {
    setSelected(room);
    if (focus === true) setFocusRequest({ roomId: room.roomId, key: ++focusKey.current });
    else if (focus === false) setFocusRequest(null);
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

  // A room picked in the header search: arrives as ?room= when coming from
  // another page, or as an event when the map is already open.
  const selectRoomRef = useRef(selectRoom);
  useEffect(() => {
    selectRoomRef.current = selectRoom;
  });
  const pendingRoomId = useRef<number | null>(null);
  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get(FOCUS_ROOM_PARAM));
    if (id) {
      pendingRoomId.current = id;
      window.history.replaceState(null, "", window.location.pathname);
    }
    const onFocusRoom = (event: globalThis.Event) => selectRoomRef.current((event as CustomEvent<Room>).detail, true);
    window.addEventListener(FOCUS_ROOM_EVENT, onFocusRoom);
    return () => window.removeEventListener(FOCUS_ROOM_EVENT, onFocusRoom);
  }, []);
  useEffect(() => {
    const id = pendingRoomId.current;
    const room = id ? rooms.find((r) => r.roomId === id) : undefined;
    if (!room) return;
    pendingRoomId.current = null;
    selectRoomRef.current(room, true);
  }, [rooms]);

  return (
    <div>
      <PageHeader breadcrumb={["Home", "Campus Map"]} />

      <MapPlaceholder
        height="clamp(560px, 72vh, 720px)"
        rooms={rooms}
        selectedRoomId={selected?.roomId}
        onSelectRoom={(room) => selectRoom(room, false)}
        highlightedRoomIds={highlightedRoomIds}
        buildingOccupancy={buildingOccupancy}
        focusRequest={focusRequest}
        onFocusEnd={() => setFocusRequest(null)}
      >
        {/* Phones: leave room on the right for the zoom buttons, and wrap the
            search onto its own line above the dropdown and Filters button. */}
        <div data-map-obstruction className="absolute top-4 left-4 z-20 flex w-[640px] max-w-[calc(100%-76px)] flex-col gap-2 md:max-w-[calc(100%-32px)]">
          <div className="flex flex-wrap gap-2 md:flex-nowrap">
            <div className="min-w-0 basis-full md:basis-auto md:flex-1">
              <SearchAutocomplete onSelect={(room) => selectRoom(room, true)} highlightedRoomIds={highlightedRoomIds} />
            </div>
            <div className="min-w-0 flex-1 md:w-52 md:flex-none">
              <Select
                options={["All rooms", RESERVABLE_FILTER, OCCUPIED_FILTER, MY_CLASSES_FILTER, ...roomTypeOptions]}
                value={roomFilter || "All rooms"}
                onChange={(event) => setRoomFilter(event.target.value === "All rooms" ? "" : event.target.value)}
              />
            </div>
            <button
              type="button"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((open) => !open)}
              className={`flex h-9 shrink-0 items-center gap-1.5 rounded-control border px-3 text-body ${
                customActive || filtersOpen
                  ? "border-brand-500 bg-brand-50 font-medium text-brand-700"
                  : "border-(--border-default) bg-gray-0 text-heading hover:bg-gray-50"
              }`}
            >
              <SlidersHorizontal size={15} />
              Filters
              {customActive && (
                <span className="grid size-5 place-items-center rounded-full bg-brand-500 text-[11px] font-semibold text-white">
                  {activeFilterCount(customFilters, freeSlot)}
                </span>
              )}
            </button>
          </div>
          {filtersOpen && (
            <RoomFilterPanel
              rooms={rooms}
              filters={customFilters}
              onFiltersChange={setCustomFilters}
              slot={freeSlot}
              onSlotChange={setFreeSlot}
              freeCheck={freeCheck}
              onClose={() => setFiltersOpen(false)}
            />
          )}
          {customActive && !filtersOpen && highlightedRoomIds && (
            <RoomMatchList
              rooms={rooms}
              matchIds={highlightedRoomIds}
              slot={freeSlot}
              onSelect={(room) => selectRoom(room, true)}
              onBook={(room) =>
                router.push(
                  `/student/reservations?roomId=${room.roomId}` +
                    (freeSlot ? `&date=${freeSlot.date}&start=${freeSlot.start}&end=${freeSlot.end}` : ""),
                )
              }
            />
          )}
        </div>
        {selected && (
          <RoomDetailPopover
            key={selected.roomId}
            room={selected}
            loading={detailLoading}
            error={detailError}
            occupiedRoomIds={occupiedRoomIds ?? undefined}
            onReserve={() => router.push(`/student/reservations?roomId=${selected.roomId}`)}
            onRetry={() => selectRoom(selected)}
            onClose={() => {
              setSelected(null);
              setFocusRequest(null);
            }}
            events={venueEvents}
            eventsLoading={venueEventsLoading}
            eventsError={venueEventsError}
            onSelectEvent={(event) => router.push(`/student/events/${event.eventId}`)}
            onViewAllEvents={() => router.push("/student/events")}
            onRetryEvents={loadVenueEvents}
          />
        )}
      </MapPlaceholder>
    </div>
  );
}
