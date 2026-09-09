"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ImageIcon, Mail, Phone, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { PageHeader } from "@/components/shell/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Table } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  addClubGalleryItem,
  deleteClubGalleryItem,
  getClub,
  getClubGallery,
  getClubManageMembers,
  getClubMembers,
  getMyClubs,
  updateClub,
} from "@/lib/api/clubs";
import { createEvent, deleteEvent, getEvents, updateEvent } from "@/lib/api/events";
import {
  canManageClub,
  cleanClubPayload,
  clubErrorMessage,
  formatClubDate,
  validateClubProfile,
  validateGalleryDraft,
} from "@/lib/clubs";
import {
  cleanEventDraft,
  eventErrorMessage,
  formatEventDateTimeRange,
  fromDateTimeLocal,
  toDateTimeLocal,
  validateEventDraft,
} from "@/lib/events";
import type {
  Club,
  ClubGalleryItem,
  ClubMember,
  ClubMemberManagement,
  MyClub,
} from "@/lib/types/clubs";
import type { Event } from "@/lib/types/events";

type PublicMemberRow = Record<string, unknown> & {
  id: number;
  name: string;
  joined: string;
  role: string;
};

type ManageMemberRow = Record<string, unknown> & {
  id: number;
  name: string;
  email: string;
  studentNumber: string;
  year: string;
  status: string;
};

type ClubEventRow = Record<string, unknown> & {
  id: number;
  title: string;
  when: string;
  location: string;
  event: Event;
};

type EventDraft = {
  title: string;
  description: string;
  startDatetime: string;
  endDatetime: string;
  location: string;
  imageUrl: string;
};

const emptyGalleryDraft = { imageUrl: "", caption: "" };
const defaultEventStart = new Date(Date.now() + 60 * 60 * 1000);
const defaultEventEnd = new Date(Date.now() + 2 * 60 * 60 * 1000);
const emptyEventDraft: EventDraft = {
  title: "",
  description: "",
  startDatetime: toDateTimeLocal(defaultEventStart.toISOString()),
  endDatetime: toDateTimeLocal(defaultEventEnd.toISOString()),
  location: "",
  imageUrl: "",
};

export default function MyClubPage() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const [ownedClubs, setOwnedClubs] = useState<MyClub[]>([]);
  const [club, setClub] = useState<Club | null>(null);
  const [publicMembers, setPublicMembers] = useState<ClubMember[]>([]);
  const [manageMembers, setManageMembers] = useState<ClubMemberManagement[]>([]);
  const [gallery, setGallery] = useState<ClubGalleryItem[]>([]);
  const [clubEvents, setClubEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [gallerySaving, setGallerySaving] = useState(false);
  const [eventSaving, setEventSaving] = useState(false);
  const [deletingGalleryId, setDeletingGalleryId] = useState<number | null>(null);
  const [deletingEventId, setDeletingEventId] = useState<number | null>(null);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const [profileDraft, setProfileDraft] = useState({
    clubName: "",
    description: "",
    contactEmail: "",
    contactPhone: "",
    logoUrl: "",
  });
  const [galleryDraft, setGalleryDraft] = useState(emptyGalleryDraft);
  const [eventDraft, setEventDraft] = useState<EventDraft>(emptyEventDraft);

  const loadManagedClub = () => {
    setLoading(true);
    setError(null);

    getMyClubs()
      .then((myClubs) => {
        const leaders = myClubs.filter((item) => item.leader);
        const requestedClubId = Number(searchParams.get("clubId"));
        const selected =
          leaders.find((item) => item.clubId === requestedClubId) ?? leaders[0] ?? null;

        setOwnedClubs(leaders);
        if (!selected) {
          setClub(null);
          setPublicMembers([]);
          setManageMembers([]);
          setGallery([]);
          setClubEvents([]);
          setLoading(false);
          return;
        }

        return Promise.all([
          getClub(selected.clubId),
          getClubMembers(selected.clubId),
          getClubManageMembers(selected.clubId),
          getClubGallery(selected.clubId),
          getEvents({ clubId: selected.clubId }),
        ]).then(([clubData, publicMemberData, manageMemberData, galleryData, eventData]) => {
          setClub(clubData);
          setProfileDraft({
            clubName: clubData.clubName,
            description: clubData.description ?? "",
            contactEmail: clubData.contactEmail ?? "",
            contactPhone: clubData.contactPhone ?? "",
            logoUrl: clubData.logoUrl ?? "",
          });
          setPublicMembers(publicMemberData);
          setManageMembers(manageMemberData);
          setGallery(galleryData);
          setClubEvents(eventData);
        });
      })
      .catch((err) => {
        setClub(null);
        setError(clubErrorMessage(err));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let mounted = true;

    async function load() {
      try {
        const myClubs = await getMyClubs();
        if (!mounted) return undefined;
        const leaders = myClubs.filter((item) => item.leader);
        const requestedClubId = Number(searchParams.get("clubId"));
        const selected =
          leaders.find((item) => item.clubId === requestedClubId) ?? leaders[0] ?? null;

        setOwnedClubs(leaders);
        if (!selected) return undefined;

        const [clubData, publicMemberData, manageMemberData, galleryData, eventData] = await Promise.all([
          getClub(selected.clubId),
          getClubMembers(selected.clubId),
          getClubManageMembers(selected.clubId),
          getClubGallery(selected.clubId),
          getEvents({ clubId: selected.clubId }),
        ]);
        if (!mounted) return undefined;
        setClub(clubData);
        setProfileDraft({
          clubName: clubData.clubName,
          description: clubData.description ?? "",
          contactEmail: clubData.contactEmail ?? "",
          contactPhone: clubData.contactPhone ?? "",
          logoUrl: clubData.logoUrl ?? "",
        });
        setPublicMembers(publicMemberData);
        setManageMembers(manageMemberData);
        setGallery(galleryData);
        setClubEvents(eventData);
      } catch (err) {
        if (!mounted) return;
        setClub(null);
        setError(clubErrorMessage(err));
      } finally {
        if (!mounted) return;
        setLoading(false);
      }
    }

    load();

    return () => {
      mounted = false;
    };
  }, [searchParams]);

  const publicMemberRows: PublicMemberRow[] = publicMembers.map((member) => ({
    id: member.membershipId,
    name: member.fullName,
    joined: formatClubDate(member.joinedAt),
    role: club?.leaderName === member.fullName ? "Leader" : "Member",
  }));

  const manageMemberRows: ManageMemberRow[] = manageMembers.map((member) => ({
    id: member.membershipId,
    name: member.fullName,
    email: member.email,
    studentNumber: member.studentNumber,
    year: member.year ? `Year ${member.year}` : "Not set",
    status: member.status,
  }));
  const clubEventRows: ClubEventRow[] = clubEvents.map((event) => ({
    id: event.eventId,
    title: event.title,
    when: formatEventDateTimeRange(event),
    location: event.location ?? "Not set",
    event,
  }));

  const dirty = useMemo(() => {
    if (!club) return false;
    return (
      profileDraft.clubName !== club.clubName ||
      profileDraft.description !== (club.description ?? "") ||
      profileDraft.contactEmail !== (club.contactEmail ?? "") ||
      profileDraft.contactPhone !== (club.contactPhone ?? "") ||
      profileDraft.logoUrl !== (club.logoUrl ?? "")
    );
  }, [club, profileDraft]);

  const saveProfile = () => {
    if (!club) return;
    const validation = validateClubProfile(profileDraft);
    if (validation) {
      setNotice({ tone: "error", text: validation });
      return;
    }

    setSaving(true);
    const payload = cleanClubPayload(profileDraft);
    updateClub(club.clubId, {
      clubName: payload.clubName,
      description: payload.description || null,
      contactEmail: payload.contactEmail || null,
      contactPhone: payload.contactPhone || null,
      logoUrl: payload.logoUrl || null,
    })
      .then((updated) => {
        setClub(updated);
        setProfileDraft({
          clubName: updated.clubName,
          description: updated.description ?? "",
          contactEmail: updated.contactEmail ?? "",
          contactPhone: updated.contactPhone ?? "",
          logoUrl: updated.logoUrl ?? "",
        });
        setNotice({ tone: "success", text: "Club profile updated." });
      })
      .catch((err) => setNotice({ tone: "error", text: clubErrorMessage(err) }))
      .finally(() => setSaving(false));
  };

  const addGallery = () => {
    if (!club) return;
    const validation = validateGalleryDraft(galleryDraft);
    if (validation) {
      setNotice({ tone: "error", text: validation });
      return;
    }

    setGallerySaving(true);
    addClubGalleryItem(club.clubId, {
      imageUrl: galleryDraft.imageUrl.trim(),
      caption: galleryDraft.caption.trim() || null,
    })
      .then((item) => {
        setGallery((current) => [item, ...current]);
        setGalleryDraft(emptyGalleryDraft);
        setNotice({ tone: "success", text: "Gallery image added." });
      })
      .catch((err) => setNotice({ tone: "error", text: clubErrorMessage(err) }))
      .finally(() => setGallerySaving(false));
  };

  const deleteGallery = (item: ClubGalleryItem) => {
    if (!club || !window.confirm("Delete this gallery image?")) return;
    setDeletingGalleryId(item.galleryId);
    deleteClubGalleryItem(club.clubId, item.galleryId)
      .then(() => {
        setGallery((current) => current.filter((galleryItem) => galleryItem.galleryId !== item.galleryId));
        setNotice({ tone: "info", text: "Gallery image deleted." });
      })
      .catch((err) => setNotice({ tone: "error", text: clubErrorMessage(err) }))
      .finally(() => setDeletingGalleryId(null));
  };

  const startEventCreate = () => {
    setEditingEvent(null);
    setEventDraft(emptyEventDraft);
  };

  const startEventEdit = (event: Event) => {
    setEditingEvent(event);
    setEventDraft({
      title: event.title,
      description: event.description ?? "",
      startDatetime: toDateTimeLocal(event.startDatetime),
      endDatetime: toDateTimeLocal(event.endDatetime),
      location: event.location ?? "",
      imageUrl: event.imageUrl ?? "",
    });
  };

  const saveEvent = () => {
    if (!club) return;
    const validation = validateEventDraft(eventDraft);
    if (validation) {
      setNotice({ tone: "error", text: validation });
      return;
    }

    setEventSaving(true);
    const payload = cleanEventDraft(eventDraft);
    const request = {
      title: payload.title,
      description: payload.description || null,
      startDatetime: fromDateTimeLocal(payload.startDatetime),
      endDatetime: fromDateTimeLocal(payload.endDatetime),
      location: payload.location || null,
      imageUrl: payload.imageUrl || null,
    };
    const action = editingEvent
      ? updateEvent(editingEvent.eventId, request)
      : createEvent({ ...request, clubId: club.clubId });

    action
      .then((saved) => {
        setClubEvents((current) => {
          const withoutSaved = current.filter((event) => event.eventId !== saved.eventId);
          return [...withoutSaved, saved].sort((a, b) => a.startDatetime.localeCompare(b.startDatetime));
        });
        setEditingEvent(null);
        setEventDraft(emptyEventDraft);
        setNotice({ tone: "success", text: editingEvent ? "Event updated." : "Event created." });
      })
      .catch((err) => setNotice({ tone: "error", text: eventErrorMessage(err) }))
      .finally(() => setEventSaving(false));
  };

  const removeEvent = (event: Event) => {
    if (!window.confirm(`Delete ${event.title}?`)) return;
    setDeletingEventId(event.eventId);
    deleteEvent(event.eventId)
      .then(() => {
        setClubEvents((current) => current.filter((item) => item.eventId !== event.eventId));
        setNotice({ tone: "info", text: "Event deleted." });
      })
      .catch((err) => setNotice({ tone: "error", text: eventErrorMessage(err) }))
      .finally(() => setDeletingEventId(null));
  };

  if (loading) {
    return (
      <Card className="space-y-3">
        <div className="h-6 w-56 animate-pulse rounded bg-gray-100" />
        <div className="h-40 animate-pulse rounded bg-gray-100" />
      </Card>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader breadcrumb={["Home", "My Club"]} title="My Club" />
        <Alert tone="error">
          <div className="flex items-center justify-between gap-3">
            <span>{error}</span>
            <Button size="sm" variant="secondary" iconLeft={<RefreshCw size={16} />} onClick={loadManagedClub}>
              Retry
            </Button>
          </div>
        </Alert>
      </div>
    );
  }

  if (!club || !canManageClub(user, club)) {
    return (
      <div>
        <PageHeader breadcrumb={["Home", "My Club"]} title="My Club" />
        <Card>
          <p className="text-body text-muted">You do not manage a club yet.</p>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "My Club", club.clubName]}
        title={club.clubName}
        meta={<Badge tone="brand">Leader</Badge>}
        description="Manage your club profile, members and gallery."
      />

      {notice && (
        <div className="mb-4">
          <Alert tone={notice.tone} onDismiss={() => setNotice(null)}>
            {notice.text}
          </Alert>
        </div>
      )}

      {ownedClubs.length > 1 && (
        <Card padding={16} className="mb-6">
          <div className="flex flex-wrap gap-2">
            {ownedClubs.map((item) => (
              <Link
                key={item.clubId}
                href={`/student/my-club?clubId=${item.clubId}`}
                className="inline-flex"
              >
                <Badge tone={item.clubId === club.clubId ? "brand" : "neutral"}>{item.clubName}</Badge>
              </Link>
            ))}
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader
              title="Club profile"
              subtitle="Shown in the student club directory."
              action={
                <Button size="sm" iconLeft={<Save size={16} />} disabled={!dirty || saving} onClick={saveProfile}>
                  Save
                </Button>
              }
            />
            <div className="grid gap-4">
              <Field label="Club name" required>
                <Input
                  value={profileDraft.clubName}
                  onChange={(event) => setProfileDraft({ ...profileDraft, clubName: event.target.value })}
                />
              </Field>
              <Field label="Description">
                <Textarea
                  rows={4}
                  maxLength={2000}
                  value={profileDraft.description}
                  onChange={(event) => setProfileDraft({ ...profileDraft, description: event.target.value })}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Contact email">
                  <Input
                    type="email"
                    icon={<Mail size={16} />}
                    value={profileDraft.contactEmail}
                    onChange={(event) => setProfileDraft({ ...profileDraft, contactEmail: event.target.value })}
                  />
                </Field>
                <Field label="Contact phone">
                  <Input
                    type="tel"
                    icon={<Phone size={16} />}
                    value={profileDraft.contactPhone}
                    onChange={(event) => setProfileDraft({ ...profileDraft, contactPhone: event.target.value })}
                  />
                </Field>
              </div>
              <Field label="Logo URL">
                <Input
                  value={profileDraft.logoUrl}
                  placeholder="https://..."
                  onChange={(event) => setProfileDraft({ ...profileDraft, logoUrl: event.target.value })}
                />
              </Field>
            </div>
          </Card>

          <Card padding={0}>
            <div className="p-6 pb-4">
              <CardHeader
                title="Club events"
                subtitle={`${clubEvents.length} scheduled`}
                className="mb-0"
                action={
                  <Button size="sm" variant="secondary" iconLeft={<Plus size={16} />} onClick={startEventCreate}>
                    New event
                  </Button>
                }
              />
            </div>
            <Table<ClubEventRow>
              bare
              columns={[
                { key: "title", header: "Event" },
                { key: "when", header: "When" },
                { key: "location", header: "Location" },
                {
                  key: "act",
                  header: "",
                  align: "right",
                  width: 180,
                  render: (row) => (
                    <span className="inline-flex justify-end gap-2">
                      <Button size="sm" variant="secondary" onClick={() => startEventEdit(row.event)}>
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={deletingEventId === row.id}
                        onClick={() => removeEvent(row.event)}
                      >
                        Delete
                      </Button>
                    </span>
                  ),
                },
              ]}
              rows={clubEventRows}
              empty="No club events yet."
            />
          </Card>

          <Card>
            <CardHeader
              title={editingEvent ? "Edit event" : "Create event"}
              subtitle="Club association is fixed to this club."
              action={
                <Button size="sm" iconLeft={<Save size={16} />} disabled={eventSaving} onClick={saveEvent}>
                  {editingEvent ? "Save" : "Create"}
                </Button>
              }
            />
            <div className="grid gap-4">
              <Field label="Title" required>
                <Input
                  value={eventDraft.title}
                  onChange={(event) => setEventDraft({ ...eventDraft, title: event.target.value })}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Start" required>
                  <Input
                    type="datetime-local"
                    value={eventDraft.startDatetime}
                    onChange={(event) => setEventDraft({ ...eventDraft, startDatetime: event.target.value })}
                  />
                </Field>
                <Field label="End" required>
                  <Input
                    type="datetime-local"
                    value={eventDraft.endDatetime}
                    onChange={(event) => setEventDraft({ ...eventDraft, endDatetime: event.target.value })}
                  />
                </Field>
              </div>
              <Field label="Location">
                <Input
                  value={eventDraft.location}
                  onChange={(event) => setEventDraft({ ...eventDraft, location: event.target.value })}
                />
              </Field>
              <Field label="Image URL">
                <Input
                  value={eventDraft.imageUrl}
                  placeholder="https://..."
                  onChange={(event) => setEventDraft({ ...eventDraft, imageUrl: event.target.value })}
                />
              </Field>
              <Field label="Description">
                <Textarea
                  rows={3}
                  maxLength={5000}
                  value={eventDraft.description}
                  onChange={(event) => setEventDraft({ ...eventDraft, description: event.target.value })}
                />
              </Field>
            </div>
          </Card>

          <Card padding={0}>
            <div className="p-6 pb-4">
              <CardHeader title="Members" subtitle={`${publicMembers.length} active`} className="mb-0" />
            </div>
            <Table<PublicMemberRow>
              bare
              columns={[
                { key: "name", header: "Name" },
                { key: "joined", header: "Joined" },
                { key: "role", header: "Role", align: "right" },
              ]}
              rows={publicMemberRows}
              empty="No active members yet."
            />
          </Card>

          <Card padding={0}>
            <div className="p-6 pb-4">
              <CardHeader title="Manage members" subtitle="Active memberships" className="mb-0" />
            </div>
            <Table<ManageMemberRow>
              bare
              columns={[
                { key: "name", header: "Name" },
                { key: "email", header: "Email" },
                { key: "studentNumber", header: "Student No." },
                { key: "year", header: "Year" },
                { key: "status", header: "Status", align: "right" },
              ]}
              rows={manageMemberRows}
              empty="No manageable members yet."
            />
          </Card>
        </div>

        <Card>
          <CardHeader title="Gallery" subtitle={`${gallery.length} images`} />
          <div className="flex flex-col gap-4">
            <div className="grid gap-3">
              <Field label="Image URL" required>
                <Input
                  placeholder="https://..."
                  value={galleryDraft.imageUrl}
                  onChange={(event) => setGalleryDraft({ ...galleryDraft, imageUrl: event.target.value })}
                />
              </Field>
              <Field label="Caption">
                <Textarea
                  rows={2}
                  maxLength={500}
                  value={galleryDraft.caption}
                  onChange={(event) => setGalleryDraft({ ...galleryDraft, caption: event.target.value })}
                />
              </Field>
              <Button iconLeft={<Plus size={16} />} disabled={gallerySaving} onClick={addGallery}>
                Add image
              </Button>
            </div>

            {gallery.length === 0 ? (
              <div className="rounded-control border border-(--border-default) bg-gray-50 p-4 text-body text-muted">
                No gallery images have been added yet.
              </div>
            ) : (
              <div className="grid gap-3">
                {gallery.map((item) => (
                  <figure key={item.galleryId} className="overflow-hidden rounded-control border border-(--border-default)">
                    <div className="relative grid aspect-video place-items-center bg-gray-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.imageUrl} alt={item.caption ?? ""} className="h-full w-full object-cover" />
                      <Button
                        className="absolute top-2 right-2"
                        size="sm"
                        variant="destructive"
                        iconLeft={<Trash2 size={14} />}
                        disabled={deletingGalleryId === item.galleryId}
                        onClick={() => deleteGallery(item)}
                      >
                        Delete
                      </Button>
                    </div>
                    <figcaption className="flex items-center gap-2 p-2 text-small text-muted">
                      <ImageIcon size={14} className="text-icon-muted" />
                      {item.caption || "No caption"}
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
