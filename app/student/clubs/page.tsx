"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { RefreshCw, Search } from "lucide-react";
import { ClubCard } from "@/components/club-card";
import { PageHeader } from "@/components/shell/page-header";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getClubs, getMyClubs } from "@/lib/api/clubs";
import { clubErrorMessage, membershipLabel } from "@/lib/clubs";
import type { Club, MyClub } from "@/lib/types/clubs";

type MembershipFilter = "all" | "joined" | "not-joined";

export default function ClubsPage() {
  const [q, setQ] = useState("");
  const [membershipFilter, setMembershipFilter] = useState<MembershipFilter>("all");
  const [clubs, setClubs] = useState<Club[]>([]);
  const [myClubs, setMyClubs] = useState<MyClub[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadClubs = () => {
    setLoading(true);
    setError(null);
    Promise.all([getClubs(), getMyClubs()])
      .then(([clubData, myClubData]) => {
        setClubs(clubData);
        setMyClubs(myClubData);
      })
      .catch((err) => {
        setClubs([]);
        setError(clubErrorMessage(err));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let mounted = true;

    Promise.all([getClubs(), getMyClubs()])
      .then(([clubData, myClubData]) => {
        if (!mounted) return;
        setClubs(clubData);
        setMyClubs(myClubData);
      })
      .catch((err) => {
        if (!mounted) return;
        setClubs([]);
        setError(clubErrorMessage(err));
      })
      .finally(() => {
        if (!mounted) return;
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Only real members count as joined; pending requests and past memberships don't.
  const joinedClubIds = useMemo(
    () => new Set(myClubs.filter((m) => m.membershipStatus === "ACTIVE").map((m) => m.clubId)),
    [myClubs],
  );
  // The "My Clubs" strip shows clubs you're in and requests still waiting for an answer.
  const currentClubs = useMemo(
    () => myClubs.filter((m) => m.membershipStatus === "ACTIVE" || m.membershipStatus === "PENDING"),
    [myClubs],
  );

  const shown = useMemo(() => {
    const query = q.trim().toLowerCase();
    return clubs.filter((club) => {
      const joined = joinedClubIds.has(club.clubId);
      if (membershipFilter === "joined" && !joined) return false;
      if (membershipFilter === "not-joined" && joined) return false;
      if (!query) return true;
      return `${club.clubName} ${club.description ?? ""} ${club.leaderName}`.toLowerCase().includes(query);
    });
  }, [clubs, q, membershipFilter, joinedClubIds]);

  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Clubs"]}
        title="Clubs"
        description="Browse club profiles, members, galleries and contact details."
      />

      {error && (
        <div className="mb-4">
          <Alert tone="error">
            <div className="flex items-center justify-between gap-3">
              <span>{error}</span>
              <Button size="sm" variant="secondary" iconLeft={<RefreshCw size={16} />} onClick={loadClubs}>
                Retry
              </Button>
            </div>
          </Alert>
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-[minmax(0,1fr)_220px]">
        <Field label="Search">
          <Input
            icon={<Search size={16} />}
            placeholder="Search clubs"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </Field>
        <Field label="Membership">
          <select
            className="h-9 w-full rounded-control border border-(--border-default) bg-gray-0 px-3 text-body text-heading"
            value={membershipFilter}
            onChange={(event) => setMembershipFilter(event.target.value as MembershipFilter)}
          >
            <option value="all">All clubs</option>
            <option value="joined">Clubs I&apos;ve joined</option>
            <option value="not-joined">Clubs I haven&apos;t joined</option>
          </select>
        </Field>
      </div>

      <Card padding={16} className="mb-6">
        <div className="mb-3 text-small font-medium text-heading">My Clubs</div>
        {loading ? (
          <div className="skeleton h-6 w-48 rounded" />
        ) : currentClubs.length === 0 ? (
          <p className="text-body text-muted">You have not joined any clubs yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {currentClubs.map((membership) => (
              <Link
                key={membership.clubId}
                href={`/student/clubs/${membership.clubId}`}
                className="rounded-full border border-(--border-default) px-3 py-1 text-small text-secondary hover:bg-gray-50"
              >
                {membership.clubName} - {membershipLabel(membership.membershipStatus)}
              </Link>
            ))}
          </div>
        )}
      </Card>

      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-card border border-(--border-default) bg-gray-0">
              <div className="flex gap-4 p-4">
                <div className="skeleton size-16 shrink-0 rounded-control" />
                <div className="flex-1 space-y-2 pt-1">
                  <div className="skeleton h-4 w-3/5 rounded" />
                  <div className="skeleton h-3 rounded" />
                  <div className="skeleton h-3 w-4/5 rounded" />
                </div>
              </div>
              <div className="flex justify-between border-t border-(--border-default) px-4 py-3">
                <div className="skeleton h-3 w-20 rounded" />
                <div className="skeleton h-3 w-20 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : shown.length === 0 ? (
        <Card>
          <p className="text-body text-muted">
            {clubs.length === 0 ? "No clubs are available yet." : "No clubs match that search."}
          </p>
        </Card>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((club) => (
            <ClubCard key={club.clubId} club={club} />
          ))}
        </div>
      )}
    </div>
  );
}
