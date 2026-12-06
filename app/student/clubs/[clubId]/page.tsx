"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Mail, MessageCircle, Phone, RefreshCw, Users } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { ClubLogo } from "@/components/club-logo";
import { PageHeader } from "@/components/shell/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Table } from "@/components/ui/table";
import {
  getClub,
  getClubGallery,
  getClubMembers,
  getMyClubs,
  joinClub,
  leaveClub,
} from "@/lib/api/clubs";
import {
  canManageClub,
  clubErrorMessage,
  formatClubDate,
  membershipForClub,
  membershipLabel,
} from "@/lib/clubs";
import type { Club, ClubGalleryItem, ClubMember, MyClub } from "@/lib/types/clubs";
import { mediaUrl } from "@/lib/media";
import { useMessages } from "@/lib/messages";
import { OPEN_CHAT_PARAM } from "@/lib/messages-link";

type MemberRow = Record<string, unknown> & {
  id: number;
  name: string;
  joined: string;
};

export default function ClubProfilePage() {
  const { user, isGuest } = useAuth();
  const router = useRouter();
  const { startConversation } = useMessages();
  const [openingChat, setOpeningChat] = useState(false);
  const params = useParams<{ clubId: string }>();
  const clubId = Number(params.clubId);
  const validClubId = Number.isFinite(clubId);
  const [club, setClub] = useState<Club | null>(null);
  const [myClubs, setMyClubs] = useState<MyClub[]>([]);
  const [members, setMembers] = useState<ClubMember[]>([]);
  const [gallery, setGallery] = useState<ClubGalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);
  const [acting, setActing] = useState(false);

  const loadClub = () => {
    if (!validClubId) return;
    setLoading(true);
    setError(null);
    loadClubData(clubId, isGuest)
      .then(([clubData, myClubData, memberData, galleryData]) => {
        setClub(clubData);
        setMyClubs(myClubData);
        setMembers(memberData);
        setGallery(galleryData);
      })
      .catch((err) => {
        setClub(null);
        setError(clubErrorMessage(err));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!validClubId) return;
    let mounted = true;

    loadClubData(clubId, isGuest)
      .then(([clubData, myClubData, memberData, galleryData]) => {
        if (!mounted) return;
        setClub(clubData);
        setMyClubs(myClubData);
        setMembers(memberData);
        setGallery(galleryData);
      })
      .catch((err) => {
        if (!mounted) return;
        setClub(null);
        setError(clubErrorMessage(err));
      })
      .finally(() => {
        if (!mounted) return;
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [clubId, validClubId, isGuest]);

  const membership = useMemo(
    () => (club ? membershipForClub(myClubs, club.clubId) : null),
    [club, myClubs],
  );
  const canManage = canManageClub(user, club);
  const memberRows: MemberRow[] = members.map((member) => ({
    id: member.membershipId,
    name: member.fullName,
    joined: formatClubDate(member.joinedAt),
  }));

  const join = () => {
    if (!club) return;
    setActing(true);
    joinClub(club.clubId)
      .then(async (updated) => {
        const [clubData, memberData] = await Promise.all([
          getClub(club.clubId),
          getClubMembers(club.clubId),
        ]);
        setClub(clubData);
        setMembers(memberData);
        setMyClubs((current) => [
          updated,
          ...current.filter((item) => item.clubId !== updated.clubId),
        ]);
        setNotice({
          tone: "success",
          text: "Request sent. You'll get a notification when the club leader approves or declines it.",
        });
      })
      .catch((err) => setNotice({ tone: "error", text: clubErrorMessage(err) }))
      .finally(() => setActing(false));
  };

  const leave = () => {
    if (!club) return;
    setActing(true);
    leaveClub(club.clubId)
      .then(async (updated) => {
        const [clubData, memberData] = await Promise.all([
          getClub(club.clubId),
          getClubMembers(club.clubId),
        ]);
        setClub(clubData);
        setMembers(memberData);
        setMyClubs((current) =>
          current.map((item) => (item.clubId === updated.clubId ? updated : item)),
        );
        setNotice({
          tone: "info",
          text: membership?.membershipStatus === "PENDING" ? "Your join request was cancelled." : "You left this club.",
        });
      })
      .catch((err) => setNotice({ tone: "error", text: clubErrorMessage(err) }))
      .finally(() => setActing(false));
  };

  // Opens (or reuses) the direct chat with the leader in Messages.
  const messageLeader = () => {
    if (!club) return;
    setOpeningChat(true);
    startConversation(club.leaderId)
      .then((conversation) => router.push(`/student/messages?${OPEN_CHAT_PARAM}=${conversation.conversationId}`))
      .catch((err) => {
        setNotice({ tone: "error", text: clubErrorMessage(err) });
        setOpeningChat(false);
      });
  };

  if (!validClubId) {
    return (
      <div>
        <PageHeader breadcrumb={["Home", "Clubs"]} title="Club profile" />
        <Alert tone="error">The club could not be found.</Alert>
      </div>
    );
  }

  if (loading) {
    return (
      <Card className="space-y-3">
        <div className="skeleton h-6 w-56 rounded" />
        <div className="skeleton h-20 rounded" />
      </Card>
    );
  }

  if (error || !club) {
    return (
      <div>
        <PageHeader breadcrumb={["Home", "Clubs"]} title="Club profile" />
        <Alert tone="error">
          <div className="flex items-center justify-between gap-3">
            <span>{error ?? "The club could not be found."}</span>
            <Button size="sm" variant="secondary" iconLeft={<RefreshCw size={16} />} onClick={loadClub}>
              Retry
            </Button>
          </div>
        </Alert>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Clubs", club.clubName]}
        title={club.clubName}
        leading={<ClubLogo name={club.clubName} logoUrl={club.logoUrl} className="size-12 sm:size-16" />}
        meta={
          isGuest ? undefined : (
          <Badge
            tone={
              membership?.membershipStatus === "ACTIVE"
                ? "success"
                : membership?.membershipStatus === "PENDING"
                  ? "warning"
                  : "neutral"
            }
            dot
          >
            {membershipLabel(membership?.membershipStatus)}
          </Badge>
          )
        }
        description={club.description ?? "No description provided."}
        actions={
          isGuest ? (
            <Link href="/login" className={buttonClasses({})}>
              Sign in to join
            </Link>
          ) : canManage ? (
            <Link href={`/student/my-club?clubId=${club.clubId}`} className={buttonClasses({ variant: "secondary" })}>
              Manage club
            </Link>
          ) : membership?.membershipStatus === "ACTIVE" ? (
            <Button variant="secondary" disabled={acting} onClick={leave}>
              Leave club
            </Button>
          ) : membership?.membershipStatus === "PENDING" ? (
            <Button variant="secondary" disabled={acting} onClick={leave}>
              Cancel request
            </Button>
          ) : membership?.membershipStatus === "SUSPENDED" ? (
            <Button disabled>Suspended</Button>
          ) : (
            <Button disabled={acting} onClick={join}>
              {membership?.membershipStatus === "LEFT"
                ? "Join again"
                : membership?.membershipStatus === "REJECTED"
                  ? "Ask again"
                  : "Join club"}
            </Button>
          )
        }
      />

      {notice && (
        <div className="mb-4">
          <Alert tone={notice.tone} onDismiss={() => setNotice(null)}>
            {notice.text}
          </Alert>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="About" />
            <p className="text-body text-ink">{club.description ?? "No description provided."}</p>
          </Card>

          <Card>
            <CardHeader title="Gallery" subtitle={gallery.length ? `${gallery.length} photos` : "No photos yet"} />
            {gallery.length === 0 ? (
              <p className="text-body text-muted">No gallery images have been added yet.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {gallery.map((item) => (
                  <figure key={item.galleryId} className="overflow-hidden rounded-control border border-(--border-default)">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={mediaUrl(item.imageUrl)} alt={item.caption ?? ""} className="aspect-video w-full object-cover" />
                    {item.caption && <figcaption className="p-2 text-small text-muted">{item.caption}</figcaption>}
                  </figure>
                ))}
              </div>
            )}
          </Card>

          {/* Member names are for students only; guests see the count under Details. */}
          {!isGuest && (
          <Card padding={0}>
            <div className="p-6 pb-4">
              <CardHeader title="Members" subtitle={`${club.activeMemberCount} active`} className="mb-0" />
            </div>
            <Table<MemberRow>
              bare
              columns={[
                { key: "name", header: "Name" },
                { key: "joined", header: "Joined", align: "right" },
              ]}
              rows={memberRows}
              empty="No active members yet."
            />
          </Card>
          )}
        </div>

        <Card>
          <CardHeader title="Details" />
          <div className="flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-full bg-brand-50 text-body font-medium text-brand-700">
                {club.leaderProfileImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={mediaUrl(club.leaderProfileImage)} alt="" className="size-full object-cover" />
                ) : (
                  initials(club.leaderName)
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-body font-medium text-heading">{club.leaderName}</div>
                <div className="text-small text-muted">Club leader</div>
              </div>
              {/* Students can message the leader; not guests, and not the leader themself. */}
              {!isGuest && user?.userId !== club.leaderId && (
                <Button
                  size="sm"
                  variant="secondary"
                  iconLeft={<MessageCircle size={16} />}
                  disabled={openingChat}
                  onClick={messageLeader}
                >
                  Message
                </Button>
              )}
            </div>

            <dl className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-small text-muted">
                  <Users size={14} className="text-icon-muted" />
                  Members
                </dt>
                <dd className="text-body text-heading tabular-nums">{club.activeMemberCount}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-small text-muted">
                  <Mail size={14} className="text-icon-muted" />
                  Email
                </dt>
                <dd className="truncate text-body text-heading">{club.contactEmail ?? "Not set"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-small text-muted">
                  <Phone size={14} className="text-icon-muted" />
                  Phone
                </dt>
                <dd className="whitespace-nowrap text-body text-heading">{club.contactPhone ?? "Not set"}</dd>
              </div>
            </dl>
          </div>
        </Card>
      </div>
    </div>
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

/** Guests can't load memberships or member names, so they get the club and its gallery only. */
function loadClubData(
  clubId: number,
  isGuest: boolean,
): Promise<[Club, MyClub[], ClubMember[], ClubGalleryItem[]]> {
  if (isGuest) {
    return Promise.all([getClub(clubId), getClubGallery(clubId)]).then(([club, gallery]) => [club, [], [], gallery]);
  }
  return Promise.all([getClub(clubId), getMyClubs(), getClubMembers(clubId), getClubGallery(clubId)]);
}
