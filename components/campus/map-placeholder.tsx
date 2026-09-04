import type { ReactNode } from "react";
import dynamic from "next/dynamic";
import { Minus, Plus, Locate } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Room, RoomStatus } from "@/lib/data";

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

/** The box + overlay-slot contract every overlay child (search, controls, legend, popover) anchors to. */
export function MapPlaceholder({
  height = 460,
  children,
}: {
  height?: number;
  children?: ReactNode;
}) {
  return (
    <div
      style={{ height }}
      className="relative overflow-hidden rounded-card border border-(--border-default) bg-gray-100"
    >
      <div className="absolute inset-0">
        <CampusScene />
      </div>
      {children}
    </div>
  );
}

const LEGEND: { status: RoomStatus; label: string; dot: string }[] = [
  { status: "available", label: "Available", dot: "bg-success" },
  { status: "occupied", label: "Occupied", dot: "bg-error" },
  { status: "reserved", label: "Reserved", dot: "bg-warning" },
];

export function MapLegend() {
  return (
    <div className="absolute bottom-4 left-4 rounded-card border border-(--border-default) bg-gray-0 p-3 shadow-sm">
      <div className="mb-2 text-small font-medium text-heading">Room status</div>
      <ul className="flex flex-col gap-1.5">
        {LEGEND.map((l) => (
          <li key={l.status} className="flex items-center gap-2 text-small text-secondary">
            <span className={`size-2 rounded-full ${l.dot}`} />
            {l.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MapControls() {
  return (
    <div className="absolute top-4 right-4 flex flex-col overflow-hidden rounded-control border border-(--border-default) bg-gray-0 shadow-sm">
      {[
        { icon: Plus, label: "Zoom in" },
        { icon: Minus, label: "Zoom out" },
        { icon: Locate, label: "Recenter" },
      ].map(({ icon: Icon, label }) => (
        <button
          key={label}
          type="button"
          aria-label={label}
          className="grid size-9 cursor-pointer place-items-center border-b border-(--border-default) text-icon-muted last:border-b-0 hover:bg-gray-50 hover:text-ink"
        >
          <Icon size={16} />
        </button>
      ))}
    </div>
  );
}

const STATUS_TONE = {
  available: "success",
  occupied: "error",
  reserved: "warning",
} as const;

export function RoomDetailPopover({
  room,
  onReserve,
  onClose,
}: {
  room: Room;
  onReserve: () => void;
  onClose: () => void;
}) {
  return (
    <div className="absolute right-4 bottom-4 w-72 rounded-card border border-(--border-default) bg-gray-0 p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-h3 font-semibold text-heading">{room.name}</div>
          <div className="text-small text-muted">
            Room {room.code} · {room.building}
          </div>
        </div>
        <Badge tone={STATUS_TONE[room.status]} dot>
          {room.status[0].toUpperCase() + room.status.slice(1)}
        </Badge>
      </div>
      <dl className="mt-3 flex flex-col gap-1.5 text-small">
        <div className="flex justify-between">
          <dt className="text-muted">Capacity</dt>
          <dd className="text-ink">{room.capacity} seats</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Next</dt>
          <dd className="truncate text-ink">{room.nextClass}</dd>
        </div>
      </dl>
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
