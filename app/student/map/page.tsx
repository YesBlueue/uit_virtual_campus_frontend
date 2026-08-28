"use client";

import { useState } from "react";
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
import { Field } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { rooms, type Room } from "@/lib/data";

export default function CampusMapPage() {
  const [selected, setSelected] = useState<Room | null>(rooms[0]);
  const [confirming, setConfirming] = useState(false);
  const [submitted, setSubmitted] = useState<Room | null>(null);

  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Campus Map"]}
        title="Campus Map"
        description="Search by room name or number. Selecting a result outlines the room and draws the walking path."
      />

      {submitted && (
        <div className="mb-4">
          <Alert
            tone="warning"
            title="Request submitted"
            onDismiss={() => setSubmitted(null)}
          >
            {submitted.name} · Tue 2 Sep, 16:00–18:00 is awaiting administrator approval.
          </Alert>
        </div>
      )}

      <MapPlaceholder height={460}>
        <div className="absolute top-4 left-4 w-[360px] max-w-[calc(100%-32px)]">
          <SearchAutocomplete results={rooms} onSelect={setSelected} />
        </div>
        <MapControls />
        <MapLegend />
        {selected && (
          <RoomDetailPopover
            room={selected}
            onReserve={() => setConfirming(true)}
            onClose={() => setSelected(null)}
          />
        )}
      </MapPlaceholder>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-small text-muted">Recently searched</span>
        {rooms.map((r) => (
          <button key={r.code} type="button" onClick={() => setSelected(r)} className="cursor-pointer">
            <Badge tone={selected?.code === r.code ? "brand" : "neutral"}>
              {r.name} · {r.code}
            </Badge>
          </button>
        ))}
      </div>

      <Modal
        open={confirming}
        title="Request this room"
        description={selected ? `${selected.name} · Room ${selected.code}` : ""}
        onClose={() => setConfirming(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                setConfirming(false);
                setSubmitted(selected);
              }}
            >
              Submit request
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4 pb-2">
          <Field label="Time slot">
            <Select options={["16:00 – 18:00", "18:00 – 20:00"]} />
          </Field>
          <Field label="Purpose" required>
            <Textarea rows={2} placeholder="e.g. Java study group" />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
