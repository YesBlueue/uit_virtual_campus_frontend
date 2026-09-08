"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shell/page-header";
import { SearchAutocomplete } from "@/components/search-autocomplete";
import { MapPlaceholder, RoomDetailPopover } from "@/components/campus/map-placeholder";
import { getRoom, getRooms } from "@/lib/api/campus";
import type { Room } from "@/lib/types/campus";

export default function CampusMapPage() {
  const router = useRouter();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selected, setSelected] = useState<Room | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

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

      <MapPlaceholder
        height="clamp(480px, 65vh, 640px)"
        rooms={rooms}
        selectedRoomId={selected?.roomId}
        onSelectRoom={selectRoom}
      >
        <div className="absolute top-4 left-4 w-[360px] max-w-[calc(100%-32px)]">
          <SearchAutocomplete onSelect={selectRoom} />
        </div>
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
    </div>
  );
}
