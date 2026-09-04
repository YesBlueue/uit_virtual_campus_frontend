"use client";

import { useEffect, useMemo, useState } from "react";
import { CircleCheck, ClipboardCheck, DoorOpen, OctagonAlert, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/stat-card";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Table } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { getRooms } from "@/lib/api/campus";
import {
  approveReservation,
  getAdminReservations,
  rejectReservation,
} from "@/lib/api/reservations";
import {
  formatReservationDate,
  formatReservationRange,
  reservationErrorMessage,
  reservationStatusLabel,
  reservationStatusTone,
  roomReservationLabel,
} from "@/lib/reservations";
import type { Reservation, ReservationStatus } from "@/lib/types/reservations";

type AdminTab = "all" | ReservationStatus;
type AdminReservationRow = Record<string, unknown> & {
  id: number;
  student: string;
  room: string;
  slot: string;
  purpose: string;
  status: ReservationStatus;
  reservation: Reservation;
};

export default function ApprovalsPage() {
  const [rows, setRows] = useState<Reservation[]>([]);
  const [tab, setTab] = useState<AdminTab>("PENDING");
  const [dateFilter, setDateFilter] = useState("");
  const [reject, setReject] = useState<Reservation | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actingId, setActingId] = useState<number | null>(null);
  const [roomCount, setRoomCount] = useState<number | null>(null);

  const loadRows = (nextTab = tab, nextDateFilter = dateFilter) => {
    setLoading(true);
    setError(null);
    getAdminReservations({
      status: nextTab === "all" ? undefined : nextTab,
      date: nextDateFilter || undefined,
    })
      .then(setRows)
      .catch((err) => {
        setRows([]);
        setError(reservationErrorMessage(err));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let mounted = true;

    Promise.all([getAdminReservations({ status: "PENDING" }), getRooms()])
      .then(([reservationData, roomData]) => {
        if (!mounted) return;
        setRows(reservationData);
        setRoomCount(roomData.length);
      })
      .catch((err) => {
        if (!mounted) return;
        setRows([]);
        setError(reservationErrorMessage(err));
      })
      .finally(() => {
        if (!mounted) return;
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const counts = useMemo(
    () => ({
      pending: rows.filter((reservation) => reservation.status === "PENDING").length,
      approved: rows.filter((reservation) => reservation.status === "APPROVED").length,
      rejected: rows.filter((reservation) => reservation.status === "REJECTED").length,
    }),
    [rows],
  );

  const tableRows: AdminReservationRow[] = rows.map((reservation) => ({
    id: reservation.reservationId,
    student: reservation.userFullName || reservation.userEmail,
    room: roomReservationLabel(reservation),
    slot: `${formatReservationDate(reservation.reservationDate)} - ${formatReservationRange(reservation)}`,
    purpose: reservation.purpose,
    status: reservation.status,
    reservation,
  }));

  const decide = (reservation: Reservation, action: "approve" | "reject") => {
    setActingId(reservation.reservationId);
    const request = action === "approve" ? approveReservation : rejectReservation;
    request(reservation.reservationId)
      .then((updated) => {
        setRows((current) => {
          if (tab !== "all" && updated.status !== tab) {
            return current.filter((item) => item.reservationId !== updated.reservationId);
          }
          return current.map((item) => (item.reservationId === updated.reservationId ? updated : item));
        });
        setNotice({
          tone: action === "approve" ? "success" : "error",
          text: `Reservation ${reservation.reservationId} ${action === "approve" ? "approved" : "rejected"}.`,
        });
      })
      .catch((err) => setNotice({ tone: "error", text: reservationErrorMessage(err) }))
      .finally(() => setActingId(null));
  };

  return (
    <div>
      <PageHeader
        breadcrumb={["Admin", "Reservations"]}
        title="Reservations"
        description="Review room requests and approve only when the backend confirms availability."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={ClipboardCheck} label="Visible requests" value={loading ? "..." : rows.length} />
        <StatCard icon={CircleCheck} label="Approved shown" value={counts.approved} />
        <StatCard icon={OctagonAlert} label="Rejected shown" value={counts.rejected} />
        <StatCard icon={DoorOpen} label="Rooms on campus" value={roomCount ?? "..."} />
      </div>

      {notice && (
        <div className="mb-4">
          <Alert tone={notice.tone} onDismiss={() => setNotice(null)}>
            {notice.text}
          </Alert>
        </div>
      )}

      {error && (
        <div className="mb-4">
          <Alert tone="error">
            <div className="flex items-center justify-between gap-3">
              <span>{error}</span>
              <Button size="sm" variant="secondary" iconLeft={<RefreshCw size={16} />} onClick={() => loadRows()}>
                Retry
              </Button>
            </div>
          </Alert>
        </div>
      )}

      <div className="mb-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_220px] md:items-end">
        <Tabs
          activeId={tab}
          onSelect={(id) => {
            const nextTab = id as AdminTab;
            setTab(nextTab);
            loadRows(nextTab, dateFilter);
          }}
          tabs={[
            { id: "PENDING", label: "Pending" },
            { id: "APPROVED", label: "Approved" },
            { id: "REJECTED", label: "Rejected" },
            { id: "CANCELLED", label: "Cancelled" },
            { id: "all", label: "All" },
          ]}
        />
        <Field label="Date">
          <Input
            type="date"
            value={dateFilter}
            onChange={(event) => {
              setDateFilter(event.target.value);
              loadRows(tab, event.target.value);
            }}
          />
        </Field>
      </div>

      <Table<AdminReservationRow>
        rows={tableRows}
        empty={loading ? "Loading reservation requests..." : "No reservation requests found."}
        columns={[
          { key: "id", header: "Request", width: 100, render: (row) => `#${row.id}` },
          { key: "student", header: "Student" },
          { key: "room", header: "Room" },
          { key: "slot", header: "Slot" },
          { key: "purpose", header: "Purpose" },
          {
            key: "status",
            header: "Status",
            render: (row) => (
              <Badge tone={reservationStatusTone(row.status)} dot>
                {reservationStatusLabel(row.status)}
              </Badge>
            ),
          },
          {
            key: "act",
            header: "",
            align: "right",
            width: 190,
            render: (row) =>
              row.status === "PENDING" ? (
                <span className="inline-flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={actingId === row.id}
                    onClick={() => setReject(row.reservation)}
                  >
                    Reject
                  </Button>
                  <Button
                    size="sm"
                    disabled={actingId === row.id}
                    onClick={() => decide(row.reservation, "approve")}
                  >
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
        description={
          reject
            ? `#${reject.reservationId} - ${roomReservationLabel(reject)} - ${formatReservationRange(reject)}`
            : ""
        }
        onClose={() => setReject(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setReject(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={!!reject && actingId === reject.reservationId}
              onClick={() => {
                if (reject) decide(reject, "reject");
                setReject(null);
              }}
            >
              Reject request
            </Button>
          </>
        }
      >
        <p className="pb-2 text-body text-muted">
          The backend records the rejected status only. No rejection reason will be saved.
        </p>
      </Modal>
    </div>
  );
}
