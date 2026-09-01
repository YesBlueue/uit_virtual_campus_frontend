"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table } from "@/components/ui/table";
import type { ClubMember } from "@/lib/data";

/** Split out so the club page can stay a server component. */
export function MemberList({
  members,
  total,
}: {
  members: ClubMember[];
  total: number;
}) {
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  // Name, year and role all read as "who is this" — searching one field only
  // would send the leader back to scrolling for "the second-years".
  const shown = query
    ? members.filter((m) =>
        `${m.name} ${m.year} ${m.role}`.toLowerCase().includes(query),
      )
    : members;

  return (
    // Fills its grid track so the roster ends level with the column beside it;
    // a long list scrolls inside the card rather than stretching the page.
    <Card padding={0} className="flex h-full flex-col">
      <div className="flex shrink-0 flex-col gap-3 p-6 pb-4">
        {/* ponytail: mock data is a single page, so search filters what is loaded.
            Move it to a query parameter when the roster comes from the API. */}
        <CardHeader
          title="Members"
          subtitle={
            query
              ? `${shown.length} matching`
              : `Showing ${members.length} of ${total}`
          }
          className="mb-0"
        />
        <Input
          icon={<Search size={16} />}
          placeholder="Search by name, year or role"
          aria-label="Search members"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Table
          bare
          columns={[
            { key: "name", header: "Name" },
            { key: "year", header: "Year" },
            { key: "role", header: "Role", align: "right" },
          ]}
          rows={shown}
          empty="No members match that search."
        />
      </div>
    </Card>
  );
}
