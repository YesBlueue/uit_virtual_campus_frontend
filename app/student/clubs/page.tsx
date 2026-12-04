"use client";

import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { ClubCard } from "@/components/club-card";
import { PageHeader } from "@/components/shell/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getClubs, getMyClubs } from "@/lib/api/clubs";
import { clubErrorMessage } from "@/lib/clubs";
import type { Club, MyClub } from "@/lib/types/clubs";

export default function ClubsPage() {
  const { isGuest } = useAuth();
  const [q, setQ] = useState("");
  const [clubs, setClubs] = useState<Club[]>([]);
  const [myClubs, setMyClubs] = useState<MyClub[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadClubs = () => {
    setLoading(true);
    setError(null);
    Promise.all([getClubs(), isGuest ? Promise.resolve<MyClub[]>([]) : getMyClubs()])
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

    Promise.all([getClubs(), isGuest ? Promise.resolve<MyClub[]>([]) : getMyClubs()])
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
  }, [isGuest]);

  // My Clubs holds clubs you're in and requests still waiting for an answer;
  // every other club is listed below it.
  const membershipByClub = useMemo(
    () =>
      new Map(
        myClubs
          .filter((m) => m.membershipStatus === "ACTIVE" || m.membershipStatus === "PENDING")
          .map((m) => [m.clubId, m]),
      ),
    [myClubs],
  );

  const matches = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return clubs;
    return clubs.filter((club) =>
      `${club.clubName} ${club.description ?? ""} ${club.leaderName}`.toLowerCase().includes(query),
    );
  }, [clubs, q]);
  const mine = matches.filter((club) => membershipByClub.has(club.clubId));
  const others = matches.filter((club) => !membershipByClub.has(club.clubId));
  const searching = q.trim() !== "";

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

      <div className="mb-6">
        <Field label="Search">
          <Input
            icon={<Search size={16} />}
            placeholder="Search clubs"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </Field>
      </div>

      {!isGuest && (
      <section className="mb-8">
        <h2 className="mb-3 text-h3 font-semibold text-heading">My Clubs</h2>
        {loading ? (
          <CardSkeletons count={2} />
        ) : mine.length === 0 ? (
          <Card>
            <p className="text-body text-muted">
              {searching && membershipByClub.size > 0
                ? "None of your clubs match that search."
                : "You have not joined any clubs yet."}
            </p>
          </Card>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {mine.map((club) => (
              <ClubCard key={club.clubId} club={club} badge={membershipBadge(membershipByClub.get(club.clubId))} />
            ))}
          </div>
        )}
      </section>
      )}

      <section>
        <h2 className="mb-3 text-h3 font-semibold text-heading">
          {membershipByClub.size > 0 ? "More clubs" : "All clubs"}
        </h2>
        {loading ? (
          <CardSkeletons count={3} />
        ) : others.length === 0 ? (
          <Card>
            <p className="text-body text-muted">
              {clubs.length === 0
                ? "No clubs are available yet."
                : searching
                  ? "No other clubs match that search."
                  : "You're already in every club."}
            </p>
          </Card>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((club) => (
              <ClubCard key={club.clubId} club={club} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function membershipBadge(membership: MyClub | undefined) {
  if (!membership) return null;
  if (membership.membershipStatus === "PENDING") return <Badge tone="warning">Request pending</Badge>;
  return <Badge tone="brand">{membership.leader ? "Leader" : "Member"}</Badge>;
}

function CardSkeletons({ count }: { count: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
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
  );
}
