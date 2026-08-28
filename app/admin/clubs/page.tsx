"use client";

import { useState } from "react";
import { ClipboardCheck, Shield, Users } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table } from "@/components/ui/table";
import { adminClubs as seed, type AdminClub } from "@/lib/data";

export default function AdminClubsPage() {
  const [rows, setRows] = useState<AdminClub[]>(seed);

  const decide = (name: string, status: AdminClub["status"], label: string) =>
    setRows(rows.map((r) => (r.name === name ? { ...r, status, label } : r)));

  return (
    <div>
      <PageHeader
        breadcrumb={["Admin", "Clubs"]}
        title="Clubs"
        description="Oversee club registrations and leadership."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard
          icon={Shield}
          label="Registered clubs"
          value={rows.filter((c) => c.status === "success").length}
        />
        <StatCard
          icon={ClipboardCheck}
          label="Awaiting registration"
          value={rows.filter((c) => c.status === "warning").length}
        />
        <StatCard icon={Users} label="Club members" value="124" />
      </div>

      <Table<AdminClub>
        rows={rows}
        columns={[
          { key: "name", header: "Club" },
          { key: "leader", header: "Leader" },
          { key: "members", header: "Members", width: 100 },
          {
            key: "st",
            header: "Registration",
            render: (c) => (
              <Badge tone={c.status} dot>
                {c.label}
              </Badge>
            ),
          },
          {
            key: "act",
            header: "",
            align: "right",
            width: 200,
            render: (c) =>
              c.status === "warning" ? (
                <span className="inline-flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => decide(c.name, "error", "Rejected")}
                  >
                    Reject
                  </Button>
                  <Button size="sm" onClick={() => decide(c.name, "success", "Approved")}>
                    Approve
                  </Button>
                </span>
              ) : (
                <Button size="sm" variant="ghost">
                  View profile
                </Button>
              ),
          },
        ]}
      />
    </div>
  );
}
