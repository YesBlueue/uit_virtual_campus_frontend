"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shell/page-header";
import { SearchAutocomplete } from "@/components/search-autocomplete";
import {
  MapControls,
  MapLegend,
  MapPlaceholder,
  RoomDetailPopover,
} from "@/components/campus/map-placeholder";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getRoom, getRooms } from "@/lib/api/campus";
import type { Room } from "@/lib/types/campus";
import { roomDisplayName } from "@/lib/types/campus";

export default function CampusMapPage() {
  const router = useRouter();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selected, setSelected] = useState<Room | null>(null);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [roomsError, setRoomsError] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const loadRooms = () => {
    setRoomsLoading(true);
    setRoomsError(null);

    getRooms()
      .then((data) => {
        setRooms(data);
        setSelected((current) => current ?? data[0] ?? null);
      })
      .catch(() => {
        setRooms([]);
        setSelected(null);
        setRoomsError("We could not load campus rooms.");
      })
      .finally(() => setRoomsLoading(false));
  };

  useEffect(() => {
    let cancelled = false;

    getRooms()
      .then((data) => {
        if (cancelled) return;
        setRooms(data);
        setSelected(data[0] ?? null);
      })
      .catch(() => {
        if (cancelled) return;
        setRooms([]);
        setSelected(null);
        setRoomsError("We could not load campus rooms.");
      })
      .finally(() => {
        if (!cancelled) setRoomsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const selectRoom = (room: Room) => {
    setSelected(room);
    setDetailLoading(true);
    setDetailError(null);

    getRoom(room.roomId)
      .then(setSelected)
      .catch(() => setDetailError("Room details could not be loaded."))
      .finally(() => setDetailLoading(false));
  };

  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Campus Map"]}
        title="Campus Map"
        description="Search by room name or number. Selecting a result outlines the room and draws the walking path."
      />

      {roomsError && (
        <div className="mb-4">
          <Alert tone="error" title="Campus rooms unavailable">
            <div className="flex items-center justify-between gap-3">
              <span>{roomsError}</span>
              <Button size="sm" variant="secondary" onClick={loadRooms}>
                Retry
              </Button>
            </div>
          </Alert>
        </div>
      )}

      <MapPlaceholder height={460}>
        <div className="absolute top-4 left-4 w-[360px] max-w-[calc(100%-32px)]">
          <SearchAutocomplete onSelect={selectRoom} />
        </div>
        <MapControls />
        <MapLegend />
        {selected && (
          <RoomDetailPopover
            room={selected}
            loading={detailLoading}
            error={detailError}
            onReserve={() => router.push(`/student/reservations?roomId=${selected.roomId}`)}
            onRetry={() => selectRoom(selected)}
            onClose={() => setSelected(null)}
          />
        )}
      </MapPlaceholder>

      <section className="mt-4">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="text-small font-medium text-heading">Rooms</h2>
          <span className="text-small text-muted">
            {roomsLoading ? "Loading..." : `${rooms.length} total`}
          </span>
        </div>

        {roomsLoading ? (
          <div className="flex flex-wrap gap-2">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="h-7 w-28 rounded-full bg-gray-100" />
            ))}
          </div>
        ) : rooms.length === 0 && !roomsError ? (
          <div className="rounded-card border border-(--border-default) bg-gray-0 px-4 py-3 text-small text-muted">
            No rooms found
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {rooms.map((r) => (
              <button
                key={r.roomId}
                type="button"
                onClick={() => selectRoom(r)}
                className="cursor-pointer"
              >
                <Badge tone={selected?.roomId === r.roomId ? "brand" : "neutral"}>
                  {roomDisplayName(r)} - {r.roomNumber}
                </Badge>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
