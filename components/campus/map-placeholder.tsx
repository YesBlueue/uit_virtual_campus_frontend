import { useRef, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { CalendarClock, Info, Locate, Minus, Plus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { eventContextLabel, formatEventDateTimeRange } from "@/lib/events";
import { isReservableRoom, roomDisplayName, roomLocationLabel } from "@/lib/types/campus";
import type { Room } from "@/lib/types/campus";
import type { Event } from "@/lib/types/events";
import type { CampusSceneHandle } from "./campus-scene";

// The 4.7MB model and three.js itself have no business in the server bundle —
// ssr:false is only legal because this file is already a Client Component.
const CampusScene = dynamic(() => import("./campus-scene").then((m) => m.CampusScene), {
  ssr: false,
  loading: () => <MapLoadingGrid />,
});

function MapLoadingGrid() {
  return (
    <div
      aria-hidden
      className="absolute inset-0 opacity-60"
      style={{
        backgroundImage:
          "linear-gradient(to right, var(--color-gray-200) 1px, transparent 1px), linear-gradient(to bottom, var(--color-gray-200) 1px, transparent 1px)",
        backgroundSize: "40px 40px",
      }}
    />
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
  children,
}: {
  height?: number | string;
  rooms?: Room[];
  selectedRoomId?: number | null;
  onSelectRoom?: (room: Room) => void;
  highlightedRoomIds?: Set<number>;
  children?: ReactNode;
}) {
  const sceneRef = useRef<CampusSceneHandle>(null);

  return (
    <div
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

export function RoomDetailPopover({
  room,
  loading,
  error,
  onReserve,
  onClose,
  onRetry,
}: {
  room: Room;
  loading?: boolean;
  error?: string | null;
  onReserve: () => void;
  onClose: () => void;
  onRetry?: () => void;
}) {
  return (
    <div className="absolute right-4 bottom-4 w-80 max-w-[calc(100%-32px)] rounded-card border border-(--border-default) bg-gray-0 p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-h3 font-semibold text-heading">{roomDisplayName(room)}</div>
          <div className="text-small text-muted">
            Room {room.roomNumber} - {roomLocationLabel(room)}
          </div>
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
        {/* Info button: intentionally no behavior yet, per explicit request. */}
        <Button size="sm" variant="secondary" iconLeft={<Info size={14} />}>
          Info
        </Button>
      </div>
    </div>
  );
}

/**
 * Selected-room card for the Multipurpose Hall specifically. The hall isn't
 * used as a reservable room here — it's a click-through portal to campus-wide
 * event info, so `events` is deliberately *not* filtered to things hosted at
 * the hall (see the unfiltered `getUpcomingEvents()` call in
 * student/map/page.tsx). No room/floor subtitle either: "Room 000 -
 * Multipurpose Hall - Floor 0" doesn't mean anything for a portal.
 */
export function VenueEventPopover({
  room,
  events,
  loading,
  error,
  onSelectEvent,
  onViewAllEvents,
  onClose,
  onRetry,
}: {
  room: Room;
  events: Event[];
  loading?: boolean;
  error?: string | null;
  onSelectEvent: (event: Event) => void;
  onViewAllEvents: () => void;
  onClose: () => void;
  onRetry?: () => void;
}) {
  return (
    <div className="absolute right-4 bottom-4 w-96 max-w-[calc(100%-32px)] rounded-card border border-(--border-default) bg-gray-0 p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="text-h3 font-semibold text-heading">{roomDisplayName(room)}</div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="cursor-pointer text-icon-muted hover:text-ink"
        >
          <X size={18} />
        </button>
      </div>

      <div className="mt-3 text-small font-medium text-secondary">Upcoming events</div>

      {loading ? (
        <div className="mt-2 flex flex-col gap-2">
          <div className="h-12 animate-pulse rounded-control bg-gray-100" />
          <div className="h-12 animate-pulse rounded-control bg-gray-100" />
        </div>
      ) : error ? (
        <div className="mt-2 rounded-card border border-error-border bg-error-bg px-3 py-2 text-small text-error">
          <div>{error}</div>
          {onRetry && (
            <button type="button" onClick={onRetry} className="mt-1 cursor-pointer font-medium">
              Retry
            </button>
          )}
        </div>
      ) : events.length === 0 ? (
        <p className="mt-2 text-small text-muted">No upcoming events.</p>
      ) : (
        <ul className="mt-2 flex max-h-64 flex-col gap-2 overflow-y-auto">
          {events.map((event) => (
            <li key={event.eventId}>
              <button
                type="button"
                onClick={() => onSelectEvent(event)}
                className="w-full cursor-pointer rounded-control border border-(--border-default) p-2 text-left hover:bg-gray-50"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="truncate text-small font-medium text-heading">{event.title}</div>
                  <Badge tone={event.clubId ? "brand" : "info"}>{eventContextLabel(event)}</Badge>
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-small text-muted">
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
  );
}
