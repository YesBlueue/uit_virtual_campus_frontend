"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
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
import { useNotifications } from "@/lib/notifications";
import type { Room } from "@/lib/types/campus";
import type { Reservation, ReservationStatus } from "@/lib/types/reservations";

function roomFilterLabel(room: Room): string {
  const generic = `Room ${room.roomNumber}`;
  const uniqueName = room.roomName?.trim() && room.roomName.trim() !== generic ? room.roomName.trim() : null;
  return uniqueName ? `${generic} (${uniqueName})` : generic;
}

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
  const [rooms, setRooms] = useState<Room[]>([]);
  const [tab, setTab] = useState<AdminTab>("PENDING");
  const [dateFilter, setDateFilter] = useState("");
  const [roomFilter, setRoomFilter] = useState("");
  const [query, setQuery] = useState("");
  const [reject, setReject] = useState<Reservation | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actingId, setActingId] = useState<number | null>(null);
  const notifications = useNotifications();

  const loadRows = useCallback((nextTab = tab, nextDateFilter = dateFilter, nextRoomFilter = roomFilter) => {
    setLoading(true);
    setError(null);
    getAdminReservations({
      status: nextTab === "all" ? undefined : nextTab,
      date: nextDateFilter || undefined,
      roomId: nextRoomFilter ? Number(nextRoomFilter) : undefined,
    })
      .then(setRows)
      .catch((err) => {
        setRows([]);
        setError(reservationErrorMessage(err));
      })
      .finally(() => setLoading(false));
  }, [dateFilter, roomFilter, tab]);

  useEffect(() => {
    let mounted = true;

    Promise.all([getAdminReservations({ status: "PENDING" }), getRooms()])
      .then(([reservationData, roomData]) => {
        if (!mounted) return;
        setRows(reservationData);
        setRooms(roomData);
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

  useEffect(() => {
    const notification = notifications.latestNotification;
    if (!notification || notification.entityType !== "RESERVATION") return;
    if (notification.type !== "RESERVATION_SUBMITTED" && notification.type !== "RESERVATION_CANCELLED") return;

    Promise.resolve().then(() => loadRows());
  }, [loadRows, notifications.latestNotification]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((reservation) =>
      `${reservation.userFullName} ${reservation.userEmail} ${reservation.roomNumber} ${reservation.roomName ?? ""} ${reservation.purpose}`
        .toLowerCase()
        .includes(q),
    );
  }, [rows, query]);

  const tableRows: AdminReservationRow[] = filteredRows.map((reservation) => ({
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
        window.dispatchEvent(new Event("admin-reservations-changed"));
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

      <div className="mb-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_200px_200px] md:items-end">
        <Field label="Search">
          <Input
            icon={<Search size={16} />}
            placeholder="Student, room, or purpose"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </Field>
        <Field label="Date">
          <Input
            type="date"
            value={dateFilter}
            onChange={(event) => {
              setDateFilter(event.target.value);
              loadRows(tab, event.target.value, roomFilter);
            }}
          />
        </Field>
        <Field label="Room">
          <select
            className="h-9 w-full rounded-control border border-(--border-default) bg-gray-0 px-3 text-body text-heading"
            value={roomFilter}
            onChange={(event) => {
              setRoomFilter(event.target.value);
              loadRows(tab, dateFilter, event.target.value);
            }}
          >
            <option value="">All rooms</option>
            {rooms.map((room) => (
              <option key={room.roomId} value={room.roomId}>
                {roomFilterLabel(room)}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Tabs
        className="mb-4"
        activeId={tab}
        onSelect={(id) => {
          const nextTab = id as AdminTab;
          setTab(nextTab);
          loadRows(nextTab, dateFilter, roomFilter);
        }}
        tabs={[
          { id: "PENDING", label: "Pending" },
          { id: "APPROVED", label: "Approved" },
          { id: "REJECTED", label: "Rejected" },
          { id: "CANCELLED", label: "Cancelled" },
          { id: "all", label: "All" },
        ]}
      />

      <Table<AdminReservationRow>
        rows={tableRows}
        empty={loading ? "Loading reservation requests..." : "No reservation requests found."}
        columns={[
          { key: "id", header: "Request", width: 100, render: (row) => `#${row.id}` },
          { key: "student", header: "Student" },
          { key: "room", header: "Room", nowrap: true },
          { key: "slot", header: "Slot", nowrap: true },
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
