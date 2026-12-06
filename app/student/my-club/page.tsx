"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Ban, Check, ImageIcon, Mail, Phone, Plus, RefreshCw, RotateCcw, Save, Trash2, X } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { PageHeader } from "@/components/shell/page-header";
import { ClubLogo } from "@/components/club-logo";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Table } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { ImageInput } from "@/components/ui/image-input";
import {
  addClubGalleryItem,
  approveClubJoinRequest,
  deleteClubGalleryItem,
  getClub,
  getClubGallery,
  getClubManageMembers,
  getClubMembers,
  getClubJoinRequests,
  getMyClubs,
  rejectClubJoinRequest,
  reinstateClubMember,
  suspendClubMember,
  updateClub,
} from "@/lib/api/clubs";
import { createEvent, deleteEvent, getEvents, updateEvent } from "@/lib/api/events";
import {
  canManageClub,
  cleanClubPayload,
  clubErrorMessage,
  formatClubDate,
  membershipLabel,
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
import { mediaUrl } from "@/lib/media";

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
  member: ClubMemberManagement;
};

type JoinRequestRow = Record<string, unknown> & {
  id: number;
  name: string;
  email: string;
  studentNumber: string;
  year: string;
  requested: string;
  request: ClubMemberManagement;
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
  const [joinRequests, setJoinRequests] = useState<ClubMemberManagement[]>([]);
  const [answeringId, setAnsweringId] = useState<number | null>(null);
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
  const [eventFormOpen, setEventFormOpen] = useState(false);
  const [eventFormError, setEventFormError] = useState<string | null>(null);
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
          setJoinRequests([]);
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
          getClubJoinRequests(selected.clubId),
        ]).then(([clubData, publicMemberData, manageMemberData, galleryData, eventData, requestData]) => {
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
          setJoinRequests(requestData);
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

        const [clubData, publicMemberData, manageMemberData, galleryData, eventData, requestData] =
          await Promise.all([
            getClub(selected.clubId),
            getClubMembers(selected.clubId),
            getClubManageMembers(selected.clubId),
            getClubGallery(selected.clubId),
            getEvents({ clubId: selected.clubId }),
            getClubJoinRequests(selected.clubId),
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
        setJoinRequests(requestData);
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
    member,
  }));

  /** Suspends an active member or reinstates a suspended one; the student gets a notification. */
  const changeMemberStatus = async (member: ClubMemberManagement, suspend: boolean) => {
    if (!club) return;
    if (suspend && !window.confirm(`Suspend ${member.fullName}? They stop being a member until you reinstate them.`)) {
      return;
    }
    setAnsweringId(member.membershipId);
    setNotice(null);
    try {
      if (suspend) {
        await suspendClubMember(club.clubId, member.membershipId);
      } else {
        await reinstateClubMember(club.clubId, member.membershipId);
      }
      const [clubData, publicMemberData, manageMemberData] = await Promise.all([
        getClub(club.clubId),
        getClubMembers(club.clubId),
        getClubManageMembers(club.clubId),
      ]);
      setClub(clubData);
      setPublicMembers(publicMemberData);
      setManageMembers(manageMemberData);
      setNotice({
        tone: "success",
        text: suspend ? `${member.fullName} is suspended.` : `${member.fullName} is a member again.`,
      });
    } catch (err) {
      setNotice({ tone: "error", text: clubErrorMessage(err) });
      getClubManageMembers(club.clubId).then(setManageMembers).catch(() => undefined);
    } finally {
      setAnsweringId(null);
    }
  };
  const joinRequestRows: JoinRequestRow[] = joinRequests.map((request) => ({
    id: request.membershipId,
    name: request.fullName,
    email: request.email,
    studentNumber: request.studentNumber,
    year: request.year ? `Year ${request.year}` : "Not set",
    requested: formatClubDate(request.joinedAt),
    request,
  }));

  /** Approves or declines a join request; the student gets a notification either way. */
  const answerJoinRequest = async (request: ClubMemberManagement, approve: boolean) => {
    if (!club) return;
    setAnsweringId(request.membershipId);
    setNotice(null);
    try {
      if (approve) {
        await approveClubJoinRequest(club.clubId, request.membershipId);
      } else {
        await rejectClubJoinRequest(club.clubId, request.membershipId);
      }
      setJoinRequests((current) => current.filter((item) => item.membershipId !== request.membershipId));
      if (approve) {
        const [clubData, publicMemberData, manageMemberData] = await Promise.all([
          getClub(club.clubId),
          getClubMembers(club.clubId),
          getClubManageMembers(club.clubId),
        ]);
        setClub(clubData);
        setPublicMembers(publicMemberData);
        setManageMembers(manageMemberData);
      }
      setNotice({
        tone: "success",
        text: approve ? `${request.fullName} is now a member.` : `Request from ${request.fullName} declined.`,
      });
    } catch (err) {
      setNotice({ tone: "error", text: clubErrorMessage(err) });
      // The request may have been answered elsewhere; show the current list.
      getClubJoinRequests(club.clubId).then(setJoinRequests).catch(() => undefined);
    } finally {
      setAnsweringId(null);
    }
  };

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
    setEventFormError(null);
    setEventFormOpen(true);
  };

  const closeEventForm = () => {
    setEventFormOpen(false);
    setEventFormError(null);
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
    setEventFormError(null);
    setEventFormOpen(true);
  };

  const saveEvent = () => {
    if (!club) return;
    const validation = validateEventDraft(eventDraft);
    if (validation) {
      setEventFormError(validation);
      return;
    }

    setEventSaving(true);
    setEventFormError(null);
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
        setEventFormOpen(false);
        setNotice({ tone: "success", text: editingEvent ? "Event updated." : "Event created." });
      })
      .catch((err) => setEventFormError(eventErrorMessage(err)))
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
        <div className="skeleton h-6 w-56 rounded" />
        <div className="skeleton h-40 rounded" />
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
        leading={<ClubLogo name={club.clubName} logoUrl={club.logoUrl} className="size-12 sm:size-16" />}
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

      <div className="grid gap-6 *:min-w-0 lg:grid-cols-[1.4fr_1fr]">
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
            <Field label="Logo">
              <ImageInput
                shape="square"
                value={profileDraft.logoUrl}
                onChange={(url) => setProfileDraft({ ...profileDraft, logoUrl: url })}
              />
            </Field>
          </div>
        </Card>

        {/* On wide screens the gallery takes the profile card's height instead of setting its own. */}
        <div className="relative">
          <Card className="flex flex-col lg:absolute lg:inset-0">
            <CardHeader className="shrink-0" title="Gallery" subtitle={`${gallery.length} images`} />
            {/* Scrolls inside the card so it stays as tall as the club profile next to it. */}
            <div className="-mr-2 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-2">
              <div className="grid gap-3">
                <Field label="Photo" required>
                  <ImageInput value={galleryDraft.imageUrl} onChange={(url) => setGalleryDraft({ ...galleryDraft, imageUrl: url })} />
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
                        <img src={mediaUrl(item.imageUrl)} alt={item.caption ?? ""} className="h-full w-full object-cover" />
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

      <div className="mt-6 flex flex-col gap-6 *:min-w-0">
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

        <Modal
          open={eventFormOpen}
          title={editingEvent ? "Edit event" : "Create event"}
          description={`This event belongs to ${club.clubName}.`}
          onClose={closeEventForm}
          footer={
            <>
              <Button variant="secondary" onClick={closeEventForm}>
                Cancel
              </Button>
              <Button disabled={eventSaving} onClick={saveEvent}>
                {editingEvent ? "Save" : "Create"}
              </Button>
            </>
          }
        >
          <div className="grid gap-4 pb-2">
            {eventFormError && <Alert tone="error">{eventFormError}</Alert>}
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
            <Field label="Image">
              <ImageInput value={eventDraft.imageUrl} onChange={(url) => setEventDraft({ ...eventDraft, imageUrl: url })} />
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
        </Modal>

        <div id="join-requests" className="scroll-mt-24">
          <Card padding={0}>
            <div className="p-6 pb-4">
              <CardHeader
                title="Join requests"
                subtitle={joinRequests.length === 1 ? "1 waiting" : `${joinRequests.length} waiting`}
                className="mb-0"
              />
            </div>
            <Table<JoinRequestRow>
              bare
              columns={[
                { key: "name", header: "Name" },
                { key: "email", header: "Email" },
                { key: "studentNumber", header: "Student No." },
                { key: "year", header: "Year" },
                { key: "requested", header: "Requested" },
                {
                  key: "actions",
                  header: "",
                  align: "right",
                  render: (row) => (
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        iconLeft={<Check size={16} />}
                        disabled={answeringId !== null}
                        onClick={() => answerJoinRequest(row.request, true)}
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        iconLeft={<X size={16} />}
                        disabled={answeringId !== null}
                        onClick={() => answerJoinRequest(row.request, false)}
                      >
                        Reject
                      </Button>
                    </div>
                  ),
                },
              ]}
              rows={joinRequestRows}
              empty="No pending requests."
            />
          </Card>
        </div>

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
            <CardHeader
              title="Manage members"
              subtitle="Suspend a member to take them out of the club, or reinstate them."
              className="mb-0"
            />
          </div>
          <Table<ManageMemberRow>
            bare
            columns={[
              { key: "name", header: "Name" },
              { key: "email", header: "Email" },
              { key: "studentNumber", header: "Student No." },
              { key: "year", header: "Year" },
              {
                key: "status",
                header: "Status",
                render: (row) => (
                  <Badge tone={row.member.status === "SUSPENDED" ? "warning" : "success"}>
                    {membershipLabel(row.member.status)}
                  </Badge>
                ),
              },
              {
                key: "actions",
                header: "",
                align: "right",
                render: (row) =>
                  row.member.userId === club.leaderId ? (
                    <span className="text-small text-muted">Leader</span>
                  ) : row.member.status === "SUSPENDED" ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      iconLeft={<RotateCcw size={16} />}
                      disabled={answeringId !== null}
                      onClick={() => changeMemberStatus(row.member, false)}
                    >
                      Reinstate
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      iconLeft={<Ban size={16} />}
                      disabled={answeringId !== null}
                      onClick={() => changeMemberStatus(row.member, true)}
                    >
                      Suspend
                    </Button>
                  ),
              },
            ]}
            rows={manageMemberRows}
            empty="No manageable members yet."
          />
        </Card>
      </div>
    </div>
  );
}
