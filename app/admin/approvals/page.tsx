"use client";

import { useState } from "react";
import { CircleCheck, ClipboardCheck, DoorOpen, OctagonAlert } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/stat-card";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Table } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { approvals as seed, type Approval } from "@/lib/data";

export default function ApprovalsPage() {
  const [rows, setRows] = useState<Approval[]>(seed);
  const [tab, setTab] = useState("warning");
  const [reject, setReject] = useState<Approval | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const shown = tab === "all" ? rows : rows.filter((r) => r.status === tab);
  const pending = rows.filter((r) => r.status === "warning").length;

  const decide = (id: string, status: Approval["status"], label: string) => {
    setRows(rows.map((r) => (r.id === id ? { ...r, status, label } : r)));
    setNotice({
      tone: status === "success" ? "success" : "error",
      text: `${id} ${label.toLowerCase()}.`,
    });
  };

  return (
    <div>
      <PageHeader
        breadcrumb={["Admin", "Reservation Approvals"]}
        title="Reservation Approvals"
        description="Approve or reject room and multipurpose-hall requests. Approvals mark the room reserved on the campus map."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={ClipboardCheck} label="Pending" value={pending} meta="Oldest 2 days" />
        <StatCard icon={CircleCheck} label="Approved this week" value="12" />
        <StatCard icon={OctagonAlert} label="Rejected this week" value="3" />
        <StatCard icon={DoorOpen} label="Rooms bookable" value="18" meta="of 24" />
      </div>

      {notice && (
        <div className="mb-4">
          <Alert tone={notice.tone} onDismiss={() => setNotice(null)}>
            {notice.text}
          </Alert>
        </div>
      )}

      <Tabs
        activeId={tab}
        onSelect={setTab}
        className="mb-4"
        tabs={[
          { id: "warning", label: "Pending", count: pending },
          { id: "success", label: "Approved" },
          { id: "error", label: "Rejected" },
          { id: "all", label: "All", count: rows.length },
        ]}
      />

      <Table<Approval>
        rows={shown}
        empty="Nothing in this queue."
        columns={[
          { key: "id", header: "Request", width: 100 },
          { key: "student", header: "Student" },
          { key: "room", header: "Room" },
          { key: "slot", header: "Slot" },
          { key: "purpose", header: "Purpose" },
          {
            key: "status",
            header: "Status",
            render: (r) => (
              <Badge tone={r.status} dot>
                {r.label}
              </Badge>
            ),
          },
          {
            key: "act",
            header: "",
            align: "right",
            width: 190,
            render: (r) =>
              r.status === "warning" ? (
                <span className="inline-flex justify-end gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setReject(r)}>
                    Reject
                  </Button>
                  <Button size="sm" onClick={() => decide(r.id, "success", "Approved")}>
                    Approve
                  </Button>
                </span>
              ) : (
                <span className="text-small text-muted">Decided</span>
              ),
          },
        ]}
      />

      <Modal
        open={!!reject}
        title="Reject this request?"
        description={reject ? `${reject.id} · ${reject.room} · ${reject.slot}` : ""}
        onClose={() => setReject(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setReject(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (reject) decide(reject.id, "error", "Rejected");
                setReject(null);
              }}
            >
              Reject request
            </Button>
          </>
        }
      >
        <div className="pb-2">
          <Field label="Reason" hint="Sent to the student with the decision.">
            <Textarea rows={3} placeholder="e.g. Room is scheduled for a class at that time." />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
