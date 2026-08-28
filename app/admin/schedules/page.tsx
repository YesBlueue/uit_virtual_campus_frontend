import { Plus, Upload } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { Table } from "@/components/ui/table";
import { schedules, type ScheduleRow } from "@/lib/data";

export default function SchedulesPage() {
  return (
    <div>
      <PageHeader
        breadcrumb={["Admin", "Schedules"]}
        title="Schedules"
        description="Timetables drive room availability on the campus map — editing a slot changes what students see there."
        actions={
          <>
            <Button variant="secondary" iconLeft={<Upload size={16} />}>
              Import CSV
            </Button>
            <Button iconLeft={<Plus size={16} />}>Add class</Button>
          </>
        }
      />

      <Alert tone="info" title="Availability is derived" className="mb-6">
        A room shows as occupied whenever a scheduled class covers the current time. Reservations
        layer on top as reserved.
      </Alert>

      <Card padding={16} className="mb-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Semester">
            <Select options={["Semester 2 · 2026", "Semester 1 · 2026"]} />
          </Field>
          <Field label="Section">
            <Select options={["CS-3A", "CS-3B", "CT-2A"]} />
          </Field>
          <Field label="Day">
            <Select options={["Tuesday", "Wednesday"]} />
          </Field>
        </div>
      </Card>

      <Table<ScheduleRow>
        rows={schedules}
        columns={[
          { key: "code", header: "Code", width: 90 },
          { key: "subject", header: "Subject" },
          { key: "section", header: "Section", width: 90 },
          { key: "room", header: "Classroom" },
          { key: "slot", header: "Slot" },
          {
            key: "st",
            header: "Room now",
            render: (r) =>
              r.room.includes("422") ? (
                <Badge tone="warning" dot>
                  Reserved
                </Badge>
              ) : (
                <Badge tone="success" dot>
                  Available
                </Badge>
              ),
          },
          {
            key: "act",
            header: "",
            align: "right",
            width: 90,
            render: () => (
              <Button size="sm" variant="ghost">
                Edit
              </Button>
            ),
          },
        ]}
      />
    </div>
  );
}
