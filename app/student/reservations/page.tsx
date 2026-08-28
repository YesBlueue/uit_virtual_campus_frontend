"use client";

import { useState } from "react";
import { CalendarDays, Plus } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Table } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { reservations, type Reservation } from "@/lib/data";

export default function ReservationsPage() {
  const [tab, setTab] = useState("all");
  const [open, setOpen] = useState(false);

  const rows = tab === "all" ? reservations : reservations.filter((r) => r.status === tab);
  const countOf = (status: string) => reservations.filter((r) => r.status === status).length;

  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Reservations"]}
        title="Room Reservation"
        actions={
          <Button iconLeft={<Plus size={16} />} onClick={() => setOpen(true)}>
            New request
          </Button>
        }
      />

      <Tabs
        activeId={tab}
        onSelect={setTab}
        className="mb-4"
        tabs={[
          { id: "all", label: "All", count: reservations.length },
          { id: "warning", label: "Pending", count: countOf("warning") },
          { id: "success", label: "Approved", count: countOf("success") },
          { id: "error", label: "Rejected", count: countOf("error") },
        ]}
      />

      <Table<Reservation>
        columns={[
          { key: "room", header: "Room" },
          { key: "slot", header: "Slot" },
          { key: "purpose", header: "Purpose" },
          {
            key: "status",
            header: "Status",
            align: "right",
            render: (r) => (
              <Badge tone={r.status} dot>
                {r.label}
              </Badge>
            ),
          },
        ]}
        rows={rows}
        empty="No requests in this state."
      />

      <Card padding={16} className="mt-4 bg-gray-50">
        <p className="text-small text-secondary">
          Requests are reviewed by an administrator. Approved slots appear on your timetable and
          mark the room reserved on the campus map.
        </p>
      </Card>

      <Modal
        open={open}
        title="New reservation request"
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => setOpen(false)}>Submit request</Button>
          </>
        }
      >
        <div className="flex flex-col gap-4 pb-2">
          <Field label="Room" required>
            <Select options={["K-Lab (422)", "Lecture Hall 1 (101)", "Multipurpose Hall"]} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Date">
              <Input icon={<CalendarDays size={16} />} defaultValue="2 Sep 2026" />
            </Field>
            <Field label="Time slot">
              <Select options={["14:00 – 16:00", "16:00 – 18:00"]} />
            </Field>
          </div>
          <Field label="Purpose" required hint="Administrators use this to decide priority.">
            <Textarea rows={2} placeholder="e.g. Java study group" />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
