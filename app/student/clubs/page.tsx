"use client";

import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import { ClubCard } from "@/components/club-card";
import { PageHeader } from "@/components/shell/page-header";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getClubs, getMyClubs } from "@/lib/api/clubs";
import { clubErrorMessage, membershipLabel } from "@/lib/clubs";
import type { Club, MyClub } from "@/lib/types/clubs";

export default function ClubsPage() {
  const [q, setQ] = useState("");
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

  const shown = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return clubs;
    return clubs.filter((club) =>
      `${club.clubName} ${club.description ?? ""} ${club.leaderName}`.toLowerCase().includes(query),
    );
  }, [clubs, q]);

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

      <div className="mb-6 max-w-80">
        <Input
          icon={<Search size={16} />}
          placeholder="Search clubs"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      <Card padding={16} className="mb-6">
        <div className="mb-3 text-small font-medium text-heading">My Clubs</div>
        {loading ? (
          <div className="h-6 w-48 animate-pulse rounded bg-gray-100" />
        ) : myClubs.length === 0 ? (
          <p className="text-body text-muted">You have not joined any clubs yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {myClubs.map((membership) => (
              <a
                key={membership.clubId}
                href={`/student/clubs/${membership.clubId}`}
                className="rounded-full border border-(--border-default) px-3 py-1 text-small text-secondary hover:bg-gray-50"
              >
                {membership.clubName} - {membershipLabel(membership.membershipStatus)}
              </a>
            ))}
          </div>
        )}
      </Card>

      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="space-y-3">
              <div className="h-24 animate-pulse rounded-control bg-gray-100" />
              <div className="h-4 w-40 animate-pulse rounded bg-gray-100" />
              <div className="h-4 animate-pulse rounded bg-gray-100" />
            </Card>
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
