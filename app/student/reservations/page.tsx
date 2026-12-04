"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Eye, Plus, RefreshCw, X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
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
import { PageHeader } from "@/components/shell/page-header";
import { getRooms } from "@/lib/api/campus";
import {
  cancelReservation,
  checkRoomAvailability,
  createReservation,
  getMyReservationQuota,
  getMyReservations,
  getReservation,
} from "@/lib/api/reservations";
import {
  canCancelReservation,
  formatReservationDate,
  formatReservationRange,
  reservationErrorMessage,
  reservationStatusLabel,
  reservationStatusTone,
  roomReservationLabel,
  validateReservationDraft,
} from "@/lib/reservations";
import { isReservableRoom } from "@/lib/types/campus";
import type { Room } from "@/lib/types/campus";
import { todayMyanmarDateInput } from "@/lib/time";
import type { Reservation, ReservationQuota, ReservationStatus, RoomAvailability } from "@/lib/types/reservations";

type ReservationTab = "all" | ReservationStatus;
type AvailabilityState =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "available"; data: RoomAvailability }
  | { state: "unavailable"; data: RoomAvailability }
  | { state: "error"; message: string };

type ReservationRow = Record<string, unknown> & {
  id: number;
  room: string;
  date: string;
  time: string;
  purpose: string;
  status: ReservationStatus;
  reservation: Reservation;
};

function roomOptionLabel(room: Room): string {
  const generic = `Room ${room.roomNumber}`;
  const uniqueName = room.roomName?.trim() && room.roomName.trim() !== generic ? room.roomName.trim() : null;
  return uniqueName ? `${generic} (${uniqueName})` : generic;
}

const emptyDraft = {
  roomId: null as number | null,
  reservationDate: todayMyanmarDateInput(),
  startTime: "14:00",
  endTime: "15:00",
  purpose: "",
};

export default function ReservationsPage() {
  const [tab, setTab] = useState<ReservationTab>("all");
  const [open, setOpen] = useState(false);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);
  const [draft, setDraft] = useState(emptyDraft);
  const [availability, setAvailability] = useState<AvailabilityState>({ state: "idle" });
  const [submitting, setSubmitting] = useState(false);
  const [detail, setDetail] = useState<Reservation | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [actingId, setActingId] = useState<number | null>(null);
  // Null until loaded, or if it fails to load: the backend still enforces the limit either way.
  const [quota, setQuota] = useState<ReservationQuota | null>(null);
  const outOfRequests = quota?.remainingToday === 0;

  const refreshQuota = () => {
    getMyReservationQuota()
      .then(setQuota)
      .catch(() => setQuota(null));
  };

  // Classrooms, labs, and the Multipurpose Hall can be booked — offices and
  // other non-teaching spaces aren't. See isReservableRoom for the exact rules.
  const reservableRooms = useMemo(() => rooms.filter(isReservableRoom), [rooms]);
  const roomOptions = useMemo(
    () => ["Choose a room", ...reservableRooms.map((room) => roomOptionLabel(room))],
    [reservableRooms],
  );

  const loadPageData = () => {
    setLoading(true);
    setError(null);
    Promise.all([getRooms(), getMyReservations()])
      .then(([roomData, reservationData]) => {
        setRooms(roomData);
        setReservations(reservationData);
      })
      .catch((err) => {
        setRooms([]);
        setReservations([]);
        setError(reservationErrorMessage(err));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let mounted = true;

    getMyReservationQuota()
      .then((data) => mounted && setQuota(data))
      .catch(() => undefined);

    Promise.all([getRooms(), getMyReservations()])
      .then(([roomData, reservationData]) => {
        if (!mounted) return;
        const params = new URLSearchParams(window.location.search);
        const requestedRoomId = Number(params.get("roomId"));
        setRooms(roomData);
        setReservations(reservationData);
        // Ignore a ?roomId= for a non-reservable room the same way an unknown
        // id is already ignored — it can't be selected from the dropdown either.
        const requestedRoom = roomData.find((room) => room.roomId === requestedRoomId);
        if (requestedRoom && isReservableRoom(requestedRoom)) {
          // The map's "Free during" filter also passes the slot it checked.
          const date = params.get("date") ?? "";
          const start = params.get("start") ?? "";
          const end = params.get("end") ?? "";
          const slot =
            /^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}$/.test(start) && /^\d{2}:\d{2}$/.test(end)
              ? { reservationDate: date, startTime: start, endTime: end }
              : null;
          setDraft((current) => ({ ...current, roomId: requestedRoomId, ...slot }));
          setOpen(true);
        }
      })
      .catch((err) => {
        if (!mounted) return;
        setRooms([]);
        setReservations([]);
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

  const shown = useMemo(
    () => (tab === "all" ? reservations : reservations.filter((reservation) => reservation.status === tab)),
    [reservations, tab],
  );
  const rows: ReservationRow[] = shown.map((reservation) => ({
    id: reservation.reservationId,
    room: roomReservationLabel(reservation),
    date: formatReservationDate(reservation.reservationDate),
    time: formatReservationRange(reservation),
    purpose: reservation.purpose,
    status: reservation.status,
    reservation,
  }));
  const countOf = (status: ReservationStatus) =>
    reservations.filter((reservation) => reservation.status === status).length;

  const updateDraft = (patch: Partial<typeof emptyDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setAvailability({ state: "idle" });
  };

  const checkAvailability = () => {
    const validation = validateReservationDraft(draft);
    if (validation) {
      setAvailability({ state: "error", message: validation });
      return;
    }

    setAvailability({ state: "loading" });
    checkRoomAvailability(draft.roomId!, draft.reservationDate, draft.startTime, draft.endTime)
      .then((data) => {
        setAvailability({ state: data.available ? "available" : "unavailable", data });
      })
      .catch((err) => {
        setAvailability({ state: "error", message: reservationErrorMessage(err) });
      });
  };

  const submitReservation = () => {
    const validation = validateReservationDraft(draft);
    if (validation) {
      setAvailability({ state: "error", message: validation });
      return;
    }
    if (availability.state !== "available") {
      setAvailability({ state: "error", message: "Check availability before submitting." });
      return;
    }

    setSubmitting(true);
    createReservation({
      roomId: draft.roomId!,
      reservationDate: draft.reservationDate,
      startTime: draft.startTime,
      endTime: draft.endTime,
      purpose: draft.purpose.trim(),
    })
      .then((reservation) => {
        setReservations((current) => [reservation, ...current]);
        refreshQuota();
        setNotice({ tone: "success", text: "Reservation request submitted as pending." });
        setOpen(false);
        setDraft(emptyDraft);
        setAvailability({ state: "idle" });
      })
      .catch((err) => {
        setAvailability({ state: "error", message: reservationErrorMessage(err) });
        refreshQuota();
      })
      .finally(() => setSubmitting(false));
  };

  const openDetail = (reservationId: number) => {
    setDetailLoading(true);
    setDetailError(null);
    setDetail(null);
    getReservation(reservationId)
      .then(setDetail)
      .catch((err) => setDetailError(reservationErrorMessage(err)))
      .finally(() => setDetailLoading(false));
  };

  const cancel = (reservation: Reservation) => {
    setActingId(reservation.reservationId);
    cancelReservation(reservation.reservationId)
      .then((updated) => {
        setReservations((current) =>
          current.map((item) => (item.reservationId === updated.reservationId ? updated : item)),
        );
        setDetail((current) =>
          current?.reservationId === updated.reservationId ? updated : current,
        );
        refreshQuota();
        setNotice({ tone: "info", text: "Reservation cancelled." });
      })
      .catch((err) => setNotice({ tone: "error", text: reservationErrorMessage(err) }))
      .finally(() => setActingId(null));
  };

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
              <Button size="sm" variant="secondary" iconLeft={<RefreshCw size={16} />} onClick={loadPageData}>
                Retry
              </Button>
            </div>
          </Alert>
        </div>
      )}

      <Tabs
        activeId={tab}
        onSelect={(id) => setTab(id as ReservationTab)}
        className="mb-4"
        tabs={[
          { id: "all", label: "All", count: reservations.length },
          { id: "PENDING", label: "Pending", count: countOf("PENDING") },
          { id: "APPROVED", label: "Approved", count: countOf("APPROVED") },
          { id: "REJECTED", label: "Rejected", count: countOf("REJECTED") },
          { id: "CANCELLED", label: "Cancelled", count: countOf("CANCELLED") },
        ]}
      />

      <Table<ReservationRow>
        columns={[
          { key: "room", header: "Room", nowrap: true },
          { key: "date", header: "Date", width: 170, nowrap: true },
          { key: "time", header: "Time", width: 130, nowrap: true },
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
            width: 170,
            render: (row) => (
              <span className="inline-flex justify-end gap-2">
                <Button size="sm" variant="secondary" iconLeft={<Eye size={14} />} onClick={() => openDetail(row.id)}>
                  View
                </Button>
                {canCancelReservation(row.reservation) && (
                  <Button
                    size="sm"
                    variant="secondary"
                    iconLeft={<X size={14} />}
                    disabled={actingId === row.id}
                    onClick={() => cancel(row.reservation)}
                  >
                    Cancel
                  </Button>
                )}
              </span>
            ),
          },
        ]}
        rows={rows}
        loading={loading}
        empty="You haven't made any reservations yet."
      />

      <Card padding={16} className="mt-4 bg-gray-50">
        <p className="text-small text-secondary">
          Requests are submitted as pending. Approved reservations block room availability for
          other students during the approved time.
          {quota?.dailyLimit != null && (
            <>
              {" "}
              You can send {quota.dailyLimit} {quota.dailyLimit === 1 ? "request" : "requests"} a day, and
              cancelled requests don&apos;t count.
            </>
          )}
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
            <Button
              onClick={submitReservation}
              disabled={submitting || outOfRequests || availability.state !== "available"}
            >
              Submit request
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4 pb-2">
          {quota?.dailyLimit != null &&
            quota.remainingToday != null &&
            (outOfRequests ? (
              <Alert tone="warning">
                You&apos;ve used all {quota.dailyLimit} of today&apos;s requests. You can send more tomorrow.
              </Alert>
            ) : (
              <p className="text-small text-secondary">
                <span className="font-medium text-heading">
                  {quota.remainingToday} of {quota.dailyLimit}
                </span>{" "}
                {quota.dailyLimit === 1 ? "request" : "requests"} left today
              </p>
            ))}
          <Field label="Room" required>
            <Select
              options={roomOptions}
              value={(() => {
                const selected = reservableRooms.find((room) => room.roomId === draft.roomId);
                return selected ? roomOptionLabel(selected) : "Choose a room";
              })()}
              onChange={(event) => {
                const room = reservableRooms.find((r) => roomOptionLabel(r) === event.target.value);
                updateDraft({ roomId: room?.roomId ?? null });
              }}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Date" required>
              <Input
                icon={<CalendarDays size={16} />}
                type="date"
                value={draft.reservationDate}
                onChange={(event) => updateDraft({ reservationDate: event.target.value })}
              />
            </Field>
            <Field label="Start" required>
              <Input
                type="time"
                value={draft.startTime}
                onChange={(event) => updateDraft({ startTime: event.target.value })}
              />
            </Field>
            <Field label="End" required>
              <Input
                type="time"
                value={draft.endTime}
                onChange={(event) => updateDraft({ endTime: event.target.value })}
              />
            </Field>
          </div>
          <Field label="Purpose" required hint="Maximum 500 characters.">
            <Textarea
              rows={3}
              maxLength={500}
              placeholder="e.g. Group project meeting"
              value={draft.purpose}
              onChange={(event) => updateDraft({ purpose: event.target.value })}
            />
          </Field>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={checkAvailability} disabled={availability.state === "loading"}>
              Check availability
            </Button>
            {availability.state === "loading" && <span className="text-small text-muted">Checking...</span>}
            {availability.state === "available" && (
              <Badge tone="success" dot>
                Available
              </Badge>
            )}
            {availability.state === "unavailable" && (
              <Badge tone="error" dot>
                Unavailable
              </Badge>
            )}
          </div>
          {availability.state === "unavailable" && (
            <Alert tone="warning">
              {availability.data.conflicts.length > 0
                ? availability.data.conflicts
                    .map((conflict) => `${formatReservationRange(conflict)}: ${conflict.description}`)
                    .join(" ")
                : "The room is occupied during that time."}
            </Alert>
          )}
          {availability.state === "error" && <Alert tone="error">{availability.message}</Alert>}
        </div>
      </Modal>

      <Modal
        open={detailLoading || !!detail || !!detailError}
        title="Reservation detail"
        onClose={() => {
          setDetail(null);
          setDetailError(null);
        }}
        footer={
          detail ? (
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  setDetail(null);
                  setDetailError(null);
                }}
              >
                Close
              </Button>
              {canCancelReservation(detail) && (
                <Button
                  variant="destructive"
                  disabled={actingId === detail.reservationId}
                  onClick={() => cancel(detail)}
                >
                  Cancel reservation
                </Button>
              )}
            </>
          ) : undefined
        }
      >
        <div className="pb-2">
          {detailLoading ? (
            <div className="space-y-3">
              <div className="skeleton h-4 w-48 rounded" />
              <div className="skeleton h-10 rounded" />
            </div>
          ) : detailError ? (
            <Alert tone="error">{detailError}</Alert>
          ) : detail ? (
            <dl className="grid gap-3 text-body">
              <div>
                <dt className="text-small text-muted">Room</dt>
                <dd className="text-heading">{roomReservationLabel(detail)}</dd>
              </div>
              <div>
                <dt className="text-small text-muted">Date and time</dt>
                <dd className="text-heading">
                  {formatReservationDate(detail.reservationDate)} - {formatReservationRange(detail)}
                </dd>
              </div>
              <div>
                <dt className="text-small text-muted">Purpose</dt>
                <dd className="text-heading">{detail.purpose}</dd>
              </div>
              <div>
                <dt className="text-small text-muted">Status</dt>
                <dd>
                  <Badge tone={reservationStatusTone(detail.status)} dot>
                    {reservationStatusLabel(detail.status)}
                  </Badge>
                </dd>
              </div>
            </dl>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
