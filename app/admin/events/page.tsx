"use client";

import { useState } from "react";
import { CalendarDays, Plus } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { EventCard } from "@/components/event-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Table } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { adminEvents, events, type AdminEventRow } from "@/lib/data";

export default function AdminEventsPage() {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <PageHeader
        breadcrumb={["Admin", "Events"]}
        title="Events"
        description="The campus events feed students see on their Events page and in the Multipurpose Hall panel."
        actions={
          <Button iconLeft={<Plus size={16} />} onClick={() => setOpen(true)}>
            New event
          </Button>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Table<AdminEventRow>
          rows={adminEvents}
          columns={[
            { key: "title", header: "Event" },
            { key: "when", header: "When" },
            { key: "where", header: "Location" },
            { key: "st", header: "State", render: (r) => <Badge tone={r.tone}>{r.label}</Badge> },
            {
              key: "act",
              header: "",
              align: "right",
              width: 80,
              render: () => (
                <Button size="sm" variant="ghost">
                  Edit
                </Button>
              ),
            },
          ]}
        />

        <Card>
          <CardHeader title="Student preview" subtitle="How the next event renders in the feed" />
          <EventCard {...events[0]} />
        </Card>
      </div>

      <Modal
        open={open}
        title="New event"
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Save draft
            </Button>
            <Button onClick={() => setOpen(false)}>Publish</Button>
          </>
        }
      >
        <div className="flex flex-col gap-4 pb-2">
          <Field label="Title" required>
            <Input placeholder="Event name" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Date">
              <Input icon={<CalendarDays size={16} />} placeholder="12 Sep 2026" />
            </Field>
            <Field label="Location">
              <Select options={["Multipurpose Hall", "Lecture Hall 1", "Sports Ground"]} />
            </Field>
          </div>
          <Field label="Description">
            <Textarea rows={2} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
