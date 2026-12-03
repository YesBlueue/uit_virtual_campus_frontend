"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { approveReservation, rejectReservation } from "@/lib/api/reservations";
import { formatAcademicGroup } from "@/lib/academic-groups";
import {
  formatReservationDate,
  formatReservationRange,
  reservationErrorMessage,
  roomReservationLabel,
} from "@/lib/reservations";
import { formatScheduleRange, isoWeekdayName, roomLabel } from "@/lib/timetable";
import type { Reservation } from "@/lib/types/reservations";
import type { Schedule } from "@/lib/types/timetable";

const SHOWN = 4;

export function AttentionCard({
  pending,
  clashes,
  onDecided,
}: {
  /** Null while loading. */
  pending: Reservation[] | null;
  clashes: Schedule[][] | null;
  onDecided: (updated: Reservation) => void;
}) {
  const [actingId, setActingId] = useState<number | null>(null);
  const [reject, setReject] = useState<Reservation | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [showAllClashes, setShowAllClashes] = useState(false);

  const decide = (reservation: Reservation, action: "approve" | "reject") => {
    setActingId(reservation.reservationId);
    (action === "approve" ? approveReservation : rejectReservation)(reservation.reservationId)
      .then((updated) => {
        onDecided(updated);
        setNotice({ tone: "success", text: `Request ${action === "approve" ? "approved" : "rejected"}.` });
        window.dispatchEvent(new Event("admin-reservations-changed"));
      })
      .catch((err) => setNotice({ tone: "error", text: reservationErrorMessage(err) }))
      .finally(() => setActingId(null));
  };

  return (
    <Card>
      <CardHeader title="Needs your attention" />

      {notice && (
        <div className="mb-4">
          <Alert tone={notice.tone} onDismiss={() => setNotice(null)}>
            {notice.text}
          </Alert>
        </div>
      )}

      {!pending || !clashes ? (
        <p className="text-body text-muted">Loading...</p>
      ) : (
        <div className="flex flex-col gap-6">
          <section>
            <SectionTitle title="Room requests" count={pending.length} />
            {pending.length === 0 ? (
              <AllClear text="No requests waiting." />
            ) : (
              <ul className="divide-y divide-(--border-default)">
                {pending.slice(0, SHOWN).map((r) => (
                  <li key={r.reservationId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div className="min-w-0 text-small">
                      <div className="font-medium text-heading">
                        {roomReservationLabel(r)}, {formatReservationDate(r.reservationDate)},{" "}
                        {formatReservationRange(r)}
                      </div>
                      <div className="break-words text-muted">
                        {r.userFullName || r.userEmail}: {r.purpose}
                      </div>
                    </div>
                    <span className="flex gap-2">
                      <Button size="sm" variant="secondary" disabled={actingId !== null} onClick={() => setReject(r)}>
                        Reject
                      </Button>
                      <Button size="sm" disabled={actingId !== null} onClick={() => decide(r, "approve")}>
                        Approve
                      </Button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {pending.length > SHOWN && (
              <Link href="/admin/approvals" className="mt-2 inline-block text-small font-medium text-brand-500 hover:underline">
                See all {pending.length} requests
              </Link>
            )}
          </section>

          <section>
            <SectionTitle title="Room clashes" count={clashes.length} />
            {clashes.length === 0 ? (
              <AllClear text="No two subjects share a room at the same time." />
            ) : (
              <>
                <p className="mb-1 text-small text-muted">Different subjects in one room at the same time.</p>
                <ul className="divide-y divide-(--border-default)">
                  {(showAllClashes ? clashes : clashes.slice(0, SHOWN)).map((clash) => (
                    <li key={clash.map((s) => s.scheduleId).join("-")} className="py-2 text-small">
                      <div className="font-medium text-heading">
                        {roomLabel(clash[0])}, {isoWeekdayName(clash[0].dayOfWeek)}, {formatScheduleRange(clash[0])}
                      </div>
                      {clash.map((s) => (
                        <div key={s.scheduleId} className="text-muted">
                          {s.subjectCode} ({formatAcademicGroup(s.academicGroup)})
                        </div>
                      ))}
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex flex-wrap gap-4 text-small font-medium text-brand-500">
                  {clashes.length > SHOWN && (
                    <button
                      type="button"
                      className="cursor-pointer hover:underline"
                      onClick={() => setShowAllClashes((all) => !all)}
                    >
                      {showAllClashes ? "Show fewer" : `Show all ${clashes.length}`}
                    </button>
                  )}
                  <Link href="/admin/schedules" className="hover:underline">
                    Fix in timetable
                  </Link>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      <Modal
        open={!!reject}
        title="Reject this request?"
        description={reject ? `${roomReservationLabel(reject)}, ${formatReservationRange(reject)}` : ""}
        onClose={() => setReject(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setReject(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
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
        <p className="pb-2 text-body text-muted">No rejection reason will be saved.</p>
      </Modal>
    </Card>
  );
}

function SectionTitle({ title, count }: { title: string; count: number }) {
  return (
    <div className="mb-1 flex items-center gap-2 text-body font-medium text-heading">
      {title}
      {count > 0 && <Badge tone="warning">{count}</Badge>}
    </div>
  );
}

function AllClear({ text }: { text: string }) {
  return (
    <p className="flex items-center gap-2 text-small text-muted">
      <CheckCircle2 size={16} className="shrink-0 text-success" />
      {text}
    </p>
  );
}
