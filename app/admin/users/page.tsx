"use client";

import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Table } from "@/components/ui/table";
import { adminUsers, type AdminUser } from "@/lib/data";

export default function UsersPage() {
  const [q, setQ] = useState("");
  const rows = adminUsers.filter((u) =>
    `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div>
      <PageHeader
        breadcrumb={["Admin", "Users"]}
        title="Users"
        description="Student and club-leader accounts, authenticated on @uit.edu.mm."
        actions={<Button iconLeft={<Plus size={16} />}>Invite user</Button>}
      />

      <Card padding={16} className="mb-4">
        <div className="grid gap-4 lg:grid-cols-[2fr_1fr_1fr]">
          <Field label="Search">
            <Input
              icon={<Search size={16} />}
              placeholder="Name or email"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </Field>
          <Field label="Role">
            <Select options={["All roles", "Student", "Club Leader"]} />
          </Field>
          <Field label="State">
            <Select options={["All", "Active", "Suspended"]} />
          </Field>
        </div>
      </Card>

      <Table<AdminUser>
        rows={rows}
        empty="No accounts match that search."
        columns={[
          { key: "name", header: "Name" },
          { key: "email", header: "Email" },
          { key: "section", header: "Section", width: 100 },
          {
            key: "role",
            header: "Role",
            render: (u) => (
              <Badge tone={u.role === "Club Leader" ? "brand" : "neutral"}>{u.role}</Badge>
            ),
          },
          {
            key: "state",
            header: "State",
            render: (u) => (
              <Badge tone={u.state === "Active" ? "success" : "error"} dot>
                {u.state}
              </Badge>
            ),
          },
          {
            key: "act",
            header: "",
            align: "right",
            width: 140,
            render: () => (
              <span className="inline-flex justify-end gap-2">
                <Button size="sm" variant="ghost">
                  Edit
                </Button>
                <Button size="sm" variant="secondary">
                  Suspend
                </Button>
              </span>
            ),
          },
        ]}
      />
    </div>
  );
}
