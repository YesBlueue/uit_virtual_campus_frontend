import { useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { CalendarClock, Info, Locate, Minus, Plus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { checkRoomAvailability } from "@/lib/api/reservations";
import { getSchedules, getSemesters } from "@/lib/api/timetable";
import { eventContextLabel, formatEventDateTimeRange } from "@/lib/events";
import { formatLocalTime, myanmarTimeInput, todayMyanmarDateInput, UIT_PERIODS } from "@/lib/time";
import { findActiveSemester, ISO_WEEKDAYS } from "@/lib/timetable";
import { isEventVenue, isReservableRoom, roomDisplayName, roomLocationLabel } from "@/lib/types/campus";
import type { Room } from "@/lib/types/campus";
import type { Event } from "@/lib/types/events";
import type { AvailabilityConflict } from "@/lib/types/reservations";
import type { Schedule } from "@/lib/types/timetable";
import { cn } from "@/lib/utils";
import type { CampusSceneHandle } from "./campus-scene";
import type { FocusRequest } from "./room-focus";
import { MapLoadingChip } from "./map-loading-chip";

const SCHEDULE_WEEKDAYS = ISO_WEEKDAYS.slice(0, 5); // Mon-Fri, out of the 5 the user asked for

// The 4.7MB model and three.js itself have no business in the server bundle —
// ssr:false is only legal because this file is already a Client Component.
const CampusScene = dynamic(() => import("./campus-scene").then((m) => m.CampusScene), {
  ssr: false,
  loading: () => <MapLoadingGrid />,
});

function MapLoadingGrid() {
  return (
    <>
      <div
        aria-hidden
        className="absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            "linear-gradient(to right, var(--color-gray-200) 1px, transparent 1px), linear-gradient(to bottom, var(--color-gray-200) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      />
      {/* The 3D code itself is still downloading here; no model percentage yet. */}
      <MapLoadingChip />
    </>
  );
}

/**
 * The box + overlay-slot contract every overlay child (search, controls,
 * legend, popover) anchors to. `rooms` is passed straight through to
 * CampusScene, which maps Room.modelObjectId onto mesh names in the model
 * for hover highlighting (see campus-scene.tsx).
 */
export function MapPlaceholder({
  height = 460,
  rooms = [],
  selectedRoomId,
  onSelectRoom,
  highlightedRoomIds,
  buildingOccupancy,
  focusRequest,
  onFocusEnd,
  children,
}: {
  height?: number | string;
  rooms?: Room[];
  selectedRoomId?: number | null;
  onSelectRoom?: (room: Room) => void;
  highlightedRoomIds?: Set<number>;
  buildingOccupancy?: Map<number, { free: number; total: number }>;
  focusRequest?: FocusRequest | null;
  onFocusEnd?: () => void;
  children?: ReactNode;
}) {
  const sceneRef = useRef<CampusSceneHandle>(null);

  return (
    // data-map-root: overlays inside marked data-map-obstruction are kept clear
    // of when the camera aims at a focused room (see room-focus.ts).
    <div
      data-map-root
      style={{ height }}
      className="relative overflow-hidden rounded-card border border-(--border-default) bg-gray-100"
    >
      <div className="absolute inset-0">
        <CampusScene
          ref={sceneRef}
          rooms={rooms}
          selectedRoomId={selectedRoomId}
          onSelectRoom={onSelectRoom}
          highlightedRoomIds={highlightedRoomIds}
          buildingOccupancy={buildingOccupancy}
          focusRequest={focusRequest}
          onFocusEnd={onFocusEnd}
        />
      </div>
      <MapControls
        onZoomIn={() => sceneRef.current?.zoomIn()}
        onZoomOut={() => sceneRef.current?.zoomOut()}
        onRecenter={() => sceneRef.current?.recenter()}
      />
      {children}
    </div>
  );
}

function MapControls({
  onZoomIn,
  onZoomOut,
  onRecenter,
}: {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onRecenter: () => void;
}) {
  return (
    <div className="absolute top-4 right-4 flex flex-col overflow-hidden rounded-control border border-(--border-default) bg-gray-0 shadow-sm">
      {[
        { icon: Plus, label: "Zoom in", onClick: onZoomIn },
        { icon: Minus, label: "Zoom out", onClick: onZoomOut },
        { icon: Locate, label: "Recenter", onClick: onRecenter },
      ].map(({ icon: Icon, label, onClick }) => (
        <button
          key={label}
          type="button"
          aria-label={label}
          onClick={onClick}
          className="grid size-9 cursor-pointer place-items-center border-b border-(--border-default) text-icon-muted last:border-b-0 hover:bg-gray-50 hover:text-ink"
        >
          <Icon size={16} />
        </button>
      ))}
    </div>
  );
}

type RoomStatus = "not-reservable" | "occupied" | "available";

// "Occupied"/"Available" only ever reflect this exact instant — no look-ahead
// (a room mid-class right now can still be reserved for a later slot; see
// the Reserve button below, which is deliberately NOT gated on this status).
// Kept in lockstep with the "Currently Reservable Rooms" map filter, which
// uses the identical isReservableRoom + occupiedRoomIds combination.
function roomStatus(room: Room, occupiedRoomIds?: Set<number>): RoomStatus {
  if (!isReservableRoom(room)) return "not-reservable";
  return occupiedRoomIds?.has(room.roomId) ? "occupied" : "available";
}

const STATUS_LABEL: Record<RoomStatus, string> = {
  "not-reservable": "Not Reservable",
  occupied: "Occupied",
  available: "Available",
};

const STATUS_TONE: Record<RoomStatus, "neutral" | "error" | "success"> = {
  "not-reservable": "neutral",
  occupied: "error",
  available: "success",
};

export function RoomDetailPopover({
  room,
  loading,
  error,
  occupiedRoomIds,
  onReserve,
  onClose,
  onRetry,
  events,
  eventsLoading,
  eventsError,
  onSelectEvent,
  onViewAllEvents,
  onRetryEvents,
}: {
  room: Room;
  loading?: boolean;
  error?: string | null;
  /** Same set the map filter uses — drives the Occupied/Available half of the status badge. */
  occupiedRoomIds?: Set<number>;
  onReserve: () => void;
  onClose: () => void;
  onRetry?: () => void;
  /**
   * Only meaningful when `room` is the event venue (see isEventVenue): Info
   * shows this campus-wide events list instead of the usual
   * description/occupancy-reason/weekly-schedule content. The caller fetches
   * these on selection (see student/map/page.tsx), same as before — this
   * component just renders whatever it's given.
   */
  events?: Event[];
  eventsLoading?: boolean;
  eventsError?: string | null;
  onSelectEvent?: (event: Event) => void;
  onViewAllEvents?: () => void;
  onRetryEvents?: () => void;
}) {
  const status = roomStatus(room, occupiedRoomIds);
  const isVenue = isEventVenue(room);
  const [infoOpen, setInfoOpen] = useState(false);
  const [conflicts, setConflicts] = useState<AvailabilityConflict[]>([]);
  const [infoLoading, setInfoLoading] = useState(false);
  const [infoError, setInfoError] = useState<string | null>(null);
  const [weekSchedule, setWeekSchedule] = useState<Schedule[]>([]);
  const [weekLoading, setWeekLoading] = useState(false);
  const [weekError, setWeekError] = useState<string | null>(null);

  function toggleInfo() {
    if (infoOpen) {
      setInfoOpen(false);
      return;
    }
    setInfoOpen(true);
    // The venue's Info panel shows the events list instead (fetched by the
    // parent on selection, not here) — none of the room-detail fetches below apply.
    if (isVenue) return;
    if (status === "occupied") {
      setInfoLoading(true);
      setInfoError(null);
      const now = myanmarTimeInput();
      checkRoomAvailability(room.roomId, todayMyanmarDateInput(), now, now)
        .then((data) => setConflicts(data.conflicts))
        .catch(() => setInfoError("Could not load occupancy details."))
        .finally(() => setInfoLoading(false));
    }
    // Schedule only — reservations are one-off and don't belong on a weekly
    // grid the same way. Not gated on current occupied/available status: an
    // Available room right now can still be busy later today or on other days.
    if (isReservableRoom(room)) {
      setWeekLoading(true);
      setWeekError(null);
      Promise.all([getSemesters(), getSchedules({ roomId: room.roomId })])
        .then(([semesters, schedules]) => {
          const active = findActiveSemester(semesters);
          setWeekSchedule(active ? schedules.filter((s) => s.semesterId === active.semesterId) : schedules);
        })
        .catch(() => setWeekError("Could not load the weekly schedule."))
        .finally(() => setWeekLoading(false));
    }
  }

  function isPeriodBusy(dayValue: number, period: (typeof UIT_PERIODS)[number]) {
    return weekSchedule.some(
      (s) =>
        s.dayOfWeek === dayValue &&
        formatLocalTime(s.startTime) < period.endTime &&
        formatLocalTime(s.endTime) > period.startTime,
    );
  }

  return (
    <div
      data-map-obstruction
      className="absolute right-4 bottom-4 w-80 max-w-[calc(100%-32px)] rounded-card border border-(--border-default) bg-gray-0 p-4 shadow-sm"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-h3 font-semibold text-heading">{roomDisplayName(room)}</div>
          {!isVenue && (
            <div className="text-small text-muted">
              Room {room.roomNumber} - {roomLocationLabel(room)}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="cursor-pointer text-icon-muted hover:text-ink"
        >
          <X size={18} />
        </button>
      </div>

      <div className="mt-2">
        <Badge tone={STATUS_TONE[status]} dot>
          {STATUS_LABEL[status]}
        </Badge>
      </div>

      {loading ? (
        <div className="mt-4 flex flex-col gap-2">
          <div className="h-3 w-full rounded-full bg-gray-100" />
          <div className="h-3 w-2/3 rounded-full bg-gray-100" />
        </div>
      ) : error ? (
        <div className="mt-3 rounded-card border border-error-border bg-error-bg px-3 py-2 text-small text-error">
          <div>{error}</div>
          {onRetry && (
            <button type="button" onClick={onRetry} className="mt-1 cursor-pointer font-medium">
              Retry
            </button>
          )}
        </div>
      ) : (
        <dl className="mt-3 flex flex-col gap-1.5 text-small">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Type</dt>
            <dd className="truncate text-ink">{room.roomType ?? "Not specified"}</dd>
          </div>
        </dl>
      )}

      <div className="mt-4 flex gap-2">
        <Button size="sm" fullWidth onClick={onReserve} disabled={!isReservableRoom(room)}>
          Reserve
        </Button>
        <Button size="sm" variant="secondary" iconLeft={<Info size={14} />} onClick={toggleInfo}>
          Info
        </Button>
      </div>

      {infoOpen && isVenue && (
        <div className="mt-3 rounded-card border border-(--border-default) bg-gray-50 p-3 text-small">
          <div className="font-medium text-secondary">Upcoming events</div>
          {eventsLoading ? (
            <div className="mt-2 flex flex-col gap-2">
              <div className="skeleton h-12 rounded-control" />
              <div className="skeleton h-12 rounded-control" />
            </div>
          ) : eventsError ? (
            <div className="mt-2 rounded-card border border-error-border bg-error-bg px-3 py-2 text-error">
              <div>{eventsError}</div>
              {onRetryEvents && (
                <button type="button" onClick={onRetryEvents} className="mt-1 cursor-pointer font-medium">
                  Retry
                </button>
              )}
            </div>
          ) : !events || events.length === 0 ? (
            <p className="mt-2 text-muted">No upcoming events.</p>
          ) : (
            <ul className="mt-2 flex max-h-64 flex-col gap-2 overflow-y-auto">
              {events.map((event) => (
                <li key={event.eventId}>
                  <button
                    type="button"
                    onClick={() => onSelectEvent?.(event)}
                    className="w-full cursor-pointer rounded-control border border-(--border-default) bg-gray-0 p-2 text-left hover:bg-gray-50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="truncate font-medium text-heading">{event.title}</div>
                      <Badge tone={event.clubId ? "brand" : "info"}>{eventContextLabel(event)}</Badge>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-muted">
                      <CalendarClock size={12} className="shrink-0 text-icon-muted" />
                      <span className="truncate">{formatEventDateTimeRange(event)}</span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Button size="sm" fullWidth className="mt-3" onClick={onViewAllEvents}>
            View all events
          </Button>
        </div>
      )}

      {infoOpen && !isVenue && (
        <div className="mt-3 rounded-card border border-(--border-default) bg-gray-50 p-3 text-small">
          <div className="text-ink">{room.description ?? "No description available."}</div>
          {status === "occupied" &&
            (infoLoading ? (
              <div className="skeleton mt-2 h-3 w-2/3 rounded-full bg-gray-200" />
            ) : infoError ? (
              <div className="mt-2 text-error">{infoError}</div>
            ) : (
              conflicts.length > 0 && (
                <ul className="mt-2 flex flex-col gap-1">
                  {conflicts.map((conflict, index) => (
                    <li key={index} className="text-muted">
                      {conflict.description} - {formatLocalTime(conflict.startTime)} to{" "}
                      {formatLocalTime(conflict.endTime)}
                    </li>
                  ))}
                </ul>
              )
            ))}

          {isReservableRoom(room) && (
            <div className="mt-3">
              <div className="mb-1 font-medium text-secondary">Weekly schedule</div>
              {weekLoading ? (
                <div className="skeleton h-28 rounded-control bg-gray-200" />
              ) : weekError ? (
                <div className="text-error">{weekError}</div>
              ) : (
                <table className="w-full table-fixed border-collapse text-center">
                  <thead>
                    <tr>
                      <th className="w-5" />
                      {SCHEDULE_WEEKDAYS.map((day) => (
                        <th key={day.value} className="pb-1 font-medium text-muted">
                          {day.label.slice(0, 3)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {UIT_PERIODS.map((period) => (
                      <tr key={period.id}>
                        <td className="pr-1 text-muted">{period.id}</td>
                        {SCHEDULE_WEEKDAYS.map((day) => {
                          const busy = isPeriodBusy(day.value, period);
                          return (
                            <td key={day.value} className="p-0.5">
                              <div
                                title={`${day.label}, ${period.label}: ${busy ? "Class scheduled" : "Free"}`}
                                className={cn(
                                  "h-4 rounded-sm",
                                  busy ? "bg-error" : "border border-success-border bg-success-bg",
                                )}
                              />
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
