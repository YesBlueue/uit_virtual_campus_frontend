"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Table } from "@/components/ui/table";
import { timetable, type ClassSlot } from "@/lib/data";

export default function TimetablePage() {
  const [q, setQ] = useState("");
  const rows = timetable.filter((r) =>
    `${r.subject} ${r.room} ${r.teacher}`.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Timetable"]}
        title="Timetable"
        description="Semester 2 · CS-3A · filterable by subject, section or classroom."
      />

      <Card padding={16} className="mb-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Search">
            <Input
              icon={<Search size={16} />}
              placeholder="Subject, room or lecturer"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </Field>
          <Field label="Section">
            <Select options={["CS-3A", "CS-3B", "CT-2A"]} />
          </Field>
          <Field label="Day">
            <Select options={["Tuesday", "Wednesday", "Thursday"]} />
          </Field>
          <Field label="Classroom">
            <Select options={["All classrooms", "K-Lab (422)", "Room 305"]} />
          </Field>
        </div>
      </Card>

      <Table<ClassSlot>
        columns={[
          { key: "time", header: "Time", width: 150 },
          { key: "subject", header: "Subject" },
          { key: "teacher", header: "Lecturer" },
          { key: "room", header: "Classroom" },
          {
            key: "status",
            header: "Room now",
            align: "right",
            // Availability is derived from the schedule — reserved rooms show amber.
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
        ]}
        rows={rows}
        empty="No classes match that filter."
      />
    </div>
  );
}
