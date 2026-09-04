"use client";

import { useEffect, useMemo, useState } from "react";
import { Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { getClubs } from "@/lib/api/clubs";
import { createEvent, deleteEvent, getEvents, updateEvent } from "@/lib/api/events";
import {
  cleanEventDraft,
  eventContextLabel,
  eventErrorMessage,
  formatEventDateTimeRange,
  fromDateTimeLocal,
  toDateTimeLocal,
  validateEventDraft,
} from "@/lib/events";
import type { Club } from "@/lib/types/clubs";
import type { Event } from "@/lib/types/events";
import { PageHeader } from "@/components/shell/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Table } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

type EventRow = Record<string, unknown> & {
  id: number;
  title: string;
  context: string;
  when: string;
  location: string;
  event: Event;
};

type EventDraft = {
  clubId: string;
  title: string;
  description: string;
  startDatetime: string;
  endDatetime: string;
  location: string;
  imageUrl: string;
};

const now = new Date();
const defaultStart = new Date(now.getTime() + 60 * 60 * 1000);
const defaultEnd = new Date(now.getTime() + 2 * 60 * 60 * 1000);

const emptyDraft: EventDraft = {
  clubId: "university",
  title: "",
  description: "",
  startDatetime: toDateTimeLocal(defaultStart.toISOString()),
  endDatetime: toDateTimeLocal(defaultEnd.toISOString()),
  location: "",
  imageUrl: "",
};

export default function AdminEventsPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Event | null>(null);
  const [draft, setDraft] = useState<EventDraft>(emptyDraft);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadPageData = () => {
    setLoading(true);
    setError(null);
    Promise.all([getEvents(), getClubs()])
      .then(([eventData, clubData]) => {
        setEvents(eventData);
        setClubs(clubData);
      })
      .catch((err) => {
        setEvents([]);
        setError(eventErrorMessage(err));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let mounted = true;

    Promise.all([getEvents(), getClubs()])
      .then(([eventData, clubData]) => {
        if (!mounted) return;
        setEvents(eventData);
        setClubs(clubData);
      })
      .catch((err) => {
        if (!mounted) return;
        setEvents([]);
        setError(eventErrorMessage(err));
      })
      .finally(() => {
        if (!mounted) return;
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const rows: EventRow[] = events.map((event) => ({
    id: event.eventId,
    title: event.title,
    context: eventContextLabel(event),
    when: formatEventDateTimeRange(event),
    location: event.location ?? "Not set",
    event,
  }));

  const universityCount = useMemo(() => events.filter((event) => !event.clubId).length, [events]);
  const clubEventCount = events.length - universityCount;

  const startCreate = () => {
    setEditing(null);
    setDraft(emptyDraft);
    setOpen(true);
  };

  const startEdit = (event: Event) => {
    setEditing(event);
    setDraft({
      clubId: event.clubId ? String(event.clubId) : "university",
      title: event.title,
      description: event.description ?? "",
      startDatetime: toDateTimeLocal(event.startDatetime),
      endDatetime: toDateTimeLocal(event.endDatetime),
      location: event.location ?? "",
      imageUrl: event.imageUrl ?? "",
    });
    setOpen(true);
  };

  const saveEvent = () => {
    const validation = validateEventDraft(draft);
    if (validation) {
      setNotice({ tone: "error", text: validation });
      return;
    }

    setSaving(true);
    const payload = cleanEventDraft(draft);
    const request = {
      title: payload.title,
      description: payload.description || null,
      startDatetime: fromDateTimeLocal(payload.startDatetime),
      endDatetime: fromDateTimeLocal(payload.endDatetime),
      location: payload.location || null,
      imageUrl: payload.imageUrl || null,
    };

    const action = editing
      ? updateEvent(editing.eventId, request)
      : createEvent({
          ...request,
          clubId: payload.clubId === "university" ? null : Number(payload.clubId),
        });

    action
      .then((saved) => {
        setEvents((current) => {
          const withoutSaved = current.filter((event) => event.eventId !== saved.eventId);
          return [...withoutSaved, saved].sort((a, b) => a.startDatetime.localeCompare(b.startDatetime));
        });
        setOpen(false);
        setEditing(null);
        setDraft(emptyDraft);
        setNotice({ tone: "success", text: editing ? "Event updated." : "Event created." });
      })
      .catch((err) => setNotice({ tone: "error", text: eventErrorMessage(err) }))
      .finally(() => setSaving(false));
  };

  const removeEvent = (event: Event) => {
    if (!window.confirm(`Delete ${event.title}?`)) return;
    setDeletingId(event.eventId);
    deleteEvent(event.eventId)
      .then(() => {
        setEvents((current) => current.filter((item) => item.eventId !== event.eventId));
        setNotice({ tone: "info", text: "Event deleted." });
      })
      .catch((err) => setNotice({ tone: "error", text: eventErrorMessage(err) }))
      .finally(() => setDeletingId(null));
  };

  return (
    <div>
      <PageHeader
        breadcrumb={["Admin", "Events"]}
        title="Events"
        description="Create and manage university-wide or club events."
        actions={
          <Button iconLeft={<Plus size={16} />} onClick={startCreate}>
            New event
          </Button>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card padding={16}>
          <div className="text-small text-muted">Total events</div>
          <div className="text-h2 font-semibold text-heading">{loading ? "..." : events.length}</div>
        </Card>
        <Card padding={16}>
          <div className="text-small text-muted">University events</div>
          <div className="text-h2 font-semibold text-heading">{universityCount}</div>
        </Card>
        <Card padding={16}>
          <div className="text-small text-muted">Club events</div>
          <div className="text-h2 font-semibold text-heading">{clubEventCount}</div>
        </Card>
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
              <Button size="sm" variant="secondary" iconLeft={<RefreshCw size={16} />} onClick={loadPageData}>
                Retry
              </Button>
            </div>
          </Alert>
        </div>
      )}

      {loading ? (
        <Card className="space-y-3">
          <div className="h-10 animate-pulse rounded bg-gray-100" />
          <div className="h-10 animate-pulse rounded bg-gray-100" />
          <div className="h-10 animate-pulse rounded bg-gray-100" />
        </Card>
      ) : (
        <Table<EventRow>
          rows={rows}
          empty="No events found."
          columns={[
            { key: "title", header: "Event" },
            {
              key: "context",
              header: "Type",
              render: (row) => <Badge tone={row.event.clubId ? "brand" : "info"}>{row.context}</Badge>,
            },
            { key: "when", header: "When" },
            { key: "location", header: "Location" },
            {
              key: "act",
              header: "",
              align: "right",
              width: 190,
              render: (row) => (
                <span className="inline-flex justify-end gap-2">
                  <Button size="sm" variant="secondary" iconLeft={<Pencil size={14} />} onClick={() => startEdit(row.event)}>
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    iconLeft={<Trash2 size={14} />}
                    disabled={deletingId === row.id}
                    onClick={() => removeEvent(row.event)}
                  >
                    Delete
                  </Button>
                </span>
              ),
            },
          ]}
        />
      )}

      <Modal
        open={open}
        title={editing ? "Edit event" : "Create event"}
        description={editing ? `Association: ${eventContextLabel(editing)}` : "Choose University Event or a club."}
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={saving} onClick={saveEvent}>
              {editing ? "Save" : "Create"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 pb-2">
          {!editing && (
            <Field label="Event type">
              <select
                className="h-9 w-full rounded-control border border-(--border-default) bg-gray-0 px-3 text-body text-heading"
                value={draft.clubId}
                onChange={(event) => setDraft({ ...draft, clubId: event.target.value })}
              >
                <option value="university">University Event</option>
                {clubs.map((club) => (
                  <option key={club.clubId} value={club.clubId}>
                    {club.clubName}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Title" required>
            <Input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Start" required>
              <Input
                type="datetime-local"
                value={draft.startDatetime}
                onChange={(event) => setDraft({ ...draft, startDatetime: event.target.value })}
              />
            </Field>
            <Field label="End" required>
              <Input
                type="datetime-local"
                value={draft.endDatetime}
                onChange={(event) => setDraft({ ...draft, endDatetime: event.target.value })}
              />
            </Field>
          </div>
          <Field label="Location">
            <Input
              value={draft.location}
              placeholder="Multipurpose Hall"
              onChange={(event) => setDraft({ ...draft, location: event.target.value })}
            />
          </Field>
          <Field label="Image URL">
            <Input
              value={draft.imageUrl}
              placeholder="https://..."
              onChange={(event) => setDraft({ ...draft, imageUrl: event.target.value })}
            />
          </Field>
          <Field label="Description">
            <Textarea
              rows={3}
              maxLength={5000}
              value={draft.description}
              onChange={(event) => setDraft({ ...draft, description: event.target.value })}
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}

