"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { checkRoomAvailability } from "@/lib/api/reservations";
import {
  EMPTY_FILTERS,
  isValidSlot,
  UNSPECIFIED_TYPE,
  type FreeSlot,
  type RoomFilters,
} from "@/lib/room-filters";
import { isReservableRoom, roomDisplayName, type Room } from "@/lib/types/campus";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// "Free during" (DRAFT): checks each candidate room with the existing per-room
// availability endpoint, a few at a time. Fine for a filtered handful of rooms;
// TODO replace with one bulk backend endpoint ("rooms free between X and Y")
// so it works for the whole campus in a single request.
// ---------------------------------------------------------------------------
export const FREE_CHECK_LIMIT = 40;
const FREE_CHECK_CONCURRENCY = 6;

export type FreeCheck =
  | { status: "off" }
  | { status: "too-many"; candidates: number }
  | { status: "checking"; checked: number; total: number }
  | { status: "done"; freeIds: Set<number>; total: number }
  | { status: "error" };

type FreeResult = { key: string; checked: number; total: number; freeIds: Set<number> | null; error: boolean };

/** Which of `candidates` (reservable ones only) are free for the whole slot. */
export function useFreeRoomCheck(candidates: Room[], slot: FreeSlot | null): FreeCheck {
  const reservable = useMemo(() => candidates.filter(isReservableRoom), [candidates]);
  const key = slot && isValidSlot(slot) ? `${slot.date}|${slot.start}|${slot.end}|${reservable.map((r) => r.roomId).join(",")}` : "";
  const [result, setResult] = useState<FreeResult | null>(null);
  const tooMany = reservable.length > FREE_CHECK_LIMIT;

  useEffect(() => {
    if (!key || tooMany || !slot) return;
    let cancelled = false;
    const queue = [...reservable];
    const free = new Set<number>();
    let checked = 0;
    let failed = false;
    const worker = async () => {
      for (let room = queue.shift(); room && !cancelled; room = queue.shift()) {
        try {
          const res = await checkRoomAvailability(room.roomId, slot.date, slot.start, slot.end);
          if (res.available) free.add(room.roomId);
        } catch {
          failed = true;
        }
        checked += 1;
        if (!cancelled) setResult({ key, checked, total: reservable.length, freeIds: null, error: false });
      }
    };
    Promise.all(Array.from({ length: FREE_CHECK_CONCURRENCY }, worker)).then(() => {
      if (!cancelled) setResult({ key, checked, total: reservable.length, freeIds: failed ? null : free, error: failed });
    });
    return () => {
      cancelled = true;
    };
    // `key` encodes slot + candidate ids; the arrays themselves change identity every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tooMany]);

  if (!key) return { status: "off" };
  if (tooMany) return { status: "too-many", candidates: reservable.length };
  if (!result || result.key !== key) return { status: "checking", checked: 0, total: reservable.length };
  if (result.error) return { status: "error" };
  if (!result.freeIds) return { status: "checking", checked: result.checked, total: result.total };
  return { status: "done", freeIds: result.freeIds, total: result.total };
}

// ---------------------------------------------------------------------------
// Panel
// ---------------------------------------------------------------------------
function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-7 rounded-full border px-3 text-small transition-colors",
        active
          ? "border-brand-500 bg-brand-50 font-medium text-brand-700"
          : "border-(--border-default) bg-gray-0 text-secondary hover:bg-gray-50",
      )}
    >
      {children}
    </button>
  );
}

function Section({ title, children, extra }: { title: string; children: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <div className="grid gap-2">
      <div className="flex items-center gap-2 text-small font-semibold text-heading">
        {title}
        {extra}
      </div>
      {children}
    </div>
  );
}

const TIME_INPUT =
  "h-8 rounded-control border border-(--border-default) bg-gray-0 px-2 text-small text-heading hover:border-gray-300";

export function RoomFilterPanel({
  rooms,
  filters,
  onFiltersChange,
  slot,
  onSlotChange,
  freeCheck,
  onClose,
}: {
  rooms: Room[];
  filters: RoomFilters;
  onFiltersChange: (next: RoomFilters) => void;
  slot: FreeSlot | null;
  onSlotChange: (next: FreeSlot | null) => void;
  freeCheck: FreeCheck;
  onClose: () => void;
}) {
  const types = useMemo(
    () => Array.from(new Set(rooms.map((r) => r.roomType ?? UNSPECIFIED_TYPE))).sort((a, b) =>
      a === UNSPECIFIED_TYPE ? 1 : b === UNSPECIFIED_TYPE ? -1 : a.localeCompare(b),
    ),
    [rooms],
  );
  const buildings = useMemo(() => Array.from(new Set(rooms.map((r) => r.buildingName))).sort(), [rooms]);
  const floors = useMemo(() => Array.from(new Set(rooms.map((r) => r.floorNumber))).sort((a, b) => a - b), [rooms]);
  // Draft slot fields are kept locally until they form a valid range.
  const [draft, setDraft] = useState<FreeSlot>(slot ?? { date: "", start: "", end: "" });
  const setSlotField = (field: keyof FreeSlot, value: string) => {
    const next = { ...draft, [field]: value };
    setDraft(next);
    onSlotChange(isValidSlot(next) ? next : null);
  };
  const slotHint =
    draft.date && draft.start && draft.end && draft.start >= draft.end ? "End time must be after the start time." : null;

  return (
    <div
      role="dialog"
      aria-label="Room filters"
      className="grid max-h-[min(560px,calc(100vh-220px))] gap-4 overflow-y-auto rounded-card border border-(--border-default) bg-gray-0 p-4 shadow-lg"
    >
      <div className="flex items-center justify-between">
        <div className="text-body font-semibold text-heading">Filter rooms</div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              onFiltersChange(EMPTY_FILTERS);
              setDraft({ date: "", start: "", end: "" });
              onSlotChange(null);
            }}
          >
            Clear all
          </Button>
          <button type="button" aria-label="Close filters" onClick={onClose} className="rounded-control p-1 text-icon-muted hover:bg-gray-50">
            <X size={16} />
          </button>
        </div>
      </div>

      <Section title="Room type">
        <div className="flex flex-wrap gap-1.5">
          {types.map((t) => (
            <Chip key={t} active={filters.types.includes(t)} onClick={() => onFiltersChange({ ...filters, types: toggle(filters.types, t) })}>
              {t}
            </Chip>
          ))}
        </div>
      </Section>

      <div className="grid gap-4 sm:grid-cols-2">
        <Section title="Building">
          <div className="flex flex-wrap gap-1.5">
            {buildings.map((b) => (
              <Chip key={b} active={filters.buildings.includes(b)} onClick={() => onFiltersChange({ ...filters, buildings: toggle(filters.buildings, b) })}>
                {b}
              </Chip>
            ))}
          </div>
        </Section>
        <Section title="Floor">
          <div className="flex flex-wrap gap-1.5">
            {floors.map((f) => (
              <Chip key={f} active={filters.floors.includes(f)} onClick={() => onFiltersChange({ ...filters, floors: toggle(filters.floors, f) })}>
                {f}
              </Chip>
            ))}
          </div>
        </Section>
      </div>

      <Section title="Name or number">
        <Input
          placeholder="e.g. Lab, 23, Machine Room"
          value={filters.text}
          onChange={(e) => onFiltersChange({ ...filters, text: e.target.value })}
        />
      </Section>

      <Section title="Free during" extra={<Badge tone="warning">Draft</Badge>}>
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" aria-label="Date" className={TIME_INPUT} value={draft.date} onChange={(e) => setSlotField("date", e.target.value)} />
          <input type="time" aria-label="Start time" className={TIME_INPUT} value={draft.start} onChange={(e) => setSlotField("start", e.target.value)} />
          <span className="text-small text-muted">to</span>
          <input type="time" aria-label="End time" className={TIME_INPUT} value={draft.end} onChange={(e) => setSlotField("end", e.target.value)} />
        </div>
        <FreeCheckStatus check={freeCheck} hint={slotHint} />
      </Section>
    </div>
  );
}

function FreeCheckStatus({ check, hint }: { check: FreeCheck; hint: string | null }) {
  if (hint) return <p className="text-small text-error">{hint}</p>;
  if (check.status === "off")
    return <p className="text-small text-muted">Pick a date and time to see which bookable rooms are free for the whole slot.</p>;
  if (check.status === "too-many")
    return (
      <p className="text-small text-warning">
        {check.candidates} bookable rooms match. Narrow it to {FREE_CHECK_LIMIT} or fewer (by type, building or floor) to check them.
      </p>
    );
  if (check.status === "checking")
    return (
      <p className="flex items-center gap-2 text-small text-muted">
        <Loader2 size={14} className="animate-spin" /> Checking {check.checked}/{check.total} rooms…
      </p>
    );
  if (check.status === "error") return <p className="text-small text-error">Availability could not be checked. Try again.</p>;
  return (
    <p className="text-small text-success">
      {check.freeIds.size} of {check.total} bookable rooms are free for that whole slot.
    </p>
  );
}

/** Compact result strip shown under the controls while a custom filter is active. */
export function RoomMatchList({
  rooms,
  matchIds,
  slot,
  onSelect,
  onBook,
}: {
  rooms: Room[];
  matchIds: Set<number>;
  slot: FreeSlot | null;
  onSelect: (room: Room) => void;
  onBook: (room: Room) => void;
}) {
  const matches = rooms.filter((r) => matchIds.has(r.roomId));
  const shown = matches.slice(0, 8);
  return (
    <div className="rounded-card border border-(--border-default) bg-gray-0/95 p-3 shadow-md backdrop-blur">
      <div className="mb-2 text-small font-semibold text-heading">
        {matches.length === 0 ? "No rooms match these filters" : `${matches.length} room${matches.length === 1 ? "" : "s"} match`}
      </div>
      {shown.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {shown.map((room) => (
            <li key={room.roomId} className="flex items-center overflow-hidden rounded-full border border-brand-200 bg-brand-50">
              <button type="button" onClick={() => onSelect(room)} className="h-7 px-3 text-small font-medium text-brand-700 hover:bg-brand-100">
                {roomDisplayName(room)}
              </button>
              {slot && isReservableRoom(room) && (
                <button
                  type="button"
                  onClick={() => onBook(room)}
                  className="h-7 border-l border-brand-200 px-2.5 text-small text-brand-700 hover:bg-brand-100"
                >
                  Book
                </button>
              )}
            </li>
          ))}
          {matches.length > shown.length && <li className="self-center text-small text-muted">+{matches.length - shown.length} more</li>}
        </ul>
      )}
    </div>
  );
}
