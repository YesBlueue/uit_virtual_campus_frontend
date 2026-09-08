import { useRef, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { Locate, Minus, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Room } from "@/lib/types/campus";
import { roomDisplayName, roomLocationLabel } from "@/lib/types/campus";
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
  children,
}: {
  height?: number | string;
  rooms?: Room[];
  selectedRoomId?: number | null;
  onSelectRoom?: (room: Room) => void;
  children?: ReactNode;
}) {
  const sceneRef = useRef<CampusSceneHandle>(null);

  return (
    <div
      style={{ height }}
      className="relative overflow-hidden rounded-card border border-(--border-default) bg-gray-100"
    >
      <div className="absolute inset-0">
        <CampusScene ref={sceneRef} rooms={rooms} selectedRoomId={selectedRoomId} onSelectRoom={onSelectRoom} />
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
        <Badge tone="neutral">Time-based</Badge>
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
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Description</dt>
            <dd className="max-w-48 truncate text-ink">{room.description ?? "Not specified"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Model object</dt>
            <dd className="truncate text-ink">{room.modelObjectId ?? "Not mapped"}</dd>
          </div>
        </dl>
      )}

      <div className="mt-4 flex gap-2">
        <Button size="sm" fullWidth onClick={onReserve}>
          Reserve
        </Button>
        <Button size="sm" variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}
