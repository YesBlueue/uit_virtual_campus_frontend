"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { createClub, deleteClub, getClubs } from "@/lib/api/clubs";
import { cleanClubPayload, clubErrorMessage, validateClubProfile } from "@/lib/clubs";
import type { Club } from "@/lib/types/clubs";
import { PageHeader } from "@/components/shell/page-header";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Table } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

type AdminClubRow = Record<string, unknown> & {
  id: number;
  name: string;
  leader: string;
  members: number;
  contact: string;
  club: Club;
};

const emptyDraft = {
  leaderId: "",
  clubName: "",
  description: "",
  contactEmail: "",
  contactPhone: "",
  logoUrl: "",
};

export default function AdminClubsPage() {
  const [clubs, setClubs] = useState<Club[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);
  const [openCreate, setOpenCreate] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [sizeFilter, setSizeFilter] = useState<"all" | "has-members" | "no-members">("all");

  const loadClubs = () => {
    setLoading(true);
    setError(null);
    getClubs()
      .then(setClubs)
      .catch((err) => {
        setClubs([]);
        setError(clubErrorMessage(err));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let mounted = true;

    getClubs()
      .then((data) => {
        if (!mounted) return;
        setClubs(data);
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

  const filteredClubs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clubs.filter((club) => {
      if (sizeFilter === "has-members" && club.activeMemberCount === 0) return false;
      if (sizeFilter === "no-members" && club.activeMemberCount > 0) return false;
      if (!q) return true;
      return `${club.clubName} ${club.leaderName}`.toLowerCase().includes(q);
    });
  }, [clubs, query, sizeFilter]);

  const rows: AdminClubRow[] = filteredClubs.map((club) => ({
    id: club.clubId,
    name: club.clubName,
    leader: club.leaderName,
    members: club.activeMemberCount,
    contact: club.contactEmail ?? "Not set",
    club,
  }));

  const submitCreate = () => {
    const validation = validateClubProfile(draft);
    if (validation) {
      setNotice({ tone: "error", text: validation });
      return;
    }
    if (!draft.leaderId.trim()) {
      setNotice({ tone: "error", text: "Leader ID is required." });
      return;
    }

    setSaving(true);
    const payload = cleanClubPayload(draft);
    createClub({
      leaderId: payload.leaderId,
      clubName: payload.clubName,
      description: payload.description || null,
      contactEmail: payload.contactEmail || null,
      contactPhone: payload.contactPhone || null,
      logoUrl: payload.logoUrl || null,
    })
      .then((club) => {
        setClubs((current) => [...current, club].sort((a, b) => a.clubName.localeCompare(b.clubName)));
        setDraft(emptyDraft);
        setOpenCreate(false);
        setNotice({ tone: "success", text: "Club created." });
      })
      .catch((err) => setNotice({ tone: "error", text: clubErrorMessage(err) }))
      .finally(() => setSaving(false));
  };

  const removeClub = (club: Club) => {
    if (!window.confirm(`Delete ${club.clubName}?`)) return;
    setDeletingId(club.clubId);
    deleteClub(club.clubId)
      .then(() => {
        setClubs((current) => current.filter((item) => item.clubId !== club.clubId));
        setNotice({ tone: "info", text: "Club deleted." });
      })
      .catch((err) => setNotice({ tone: "error", text: clubErrorMessage(err) }))
      .finally(() => setDeletingId(null));
  };

  return (
    <div>
      <PageHeader
        breadcrumb={["Admin", "Clubs"]}
        title="Clubs"
        description="Create clubs, assign exact leaders, and remove clubs when needed."
        actions={
          <Button iconLeft={<Plus size={16} />} onClick={() => setOpenCreate(true)}>
            New club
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
              <Button size="sm" variant="secondary" iconLeft={<RefreshCw size={16} />} onClick={loadClubs}>
                Retry
              </Button>
            </div>
          </Alert>
        </div>
      )}

      <div className="mb-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
        <Field label="Search">
          <Input
            icon={<Search size={16} />}
            placeholder="Club or leader name"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </Field>
        <Field label="Membership">
          <select
            className="h-9 w-full rounded-control border border-(--border-default) bg-gray-0 px-3 text-body text-heading"
            value={sizeFilter}
            onChange={(event) => setSizeFilter(event.target.value as typeof sizeFilter)}
          >
            <option value="all">All clubs</option>
            <option value="has-members">Has members</option>
            <option value="no-members">No members</option>
          </select>
        </Field>
      </div>

      {loading ? (
        <Card className="space-y-3">
          <div className="h-10 animate-pulse rounded bg-gray-100" />
          <div className="h-10 animate-pulse rounded bg-gray-100" />
          <div className="h-10 animate-pulse rounded bg-gray-100" />
        </Card>
      ) : (
        <Table<AdminClubRow>
          rows={rows}
          empty={clubs.length === 0 ? "No clubs are registered yet." : "No clubs match that search."}
          columns={[
            { key: "name", header: "Club" },
            { key: "leader", header: "Leader" },
            { key: "members", header: "Members", width: 100 },
            { key: "contact", header: "Contact" },
            {
              key: "act",
              header: "",
              align: "right",
              width: 120,
              render: (row) => (
                <Button
                  size="sm"
                  variant="destructive"
                  iconLeft={<Trash2 size={14} />}
                  disabled={deletingId === row.id}
                  onClick={() => removeClub(row.club)}
                >
                  Delete
                </Button>
              ),
            },
          ]}
        />
      )}

      <Modal
        open={openCreate}
        title="Create club"
        description="Leader ID must be a student user with the CLUB_LEADER role."
        onClose={() => setOpenCreate(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpenCreate(false)}>
              Cancel
            </Button>
            <Button disabled={saving} onClick={submitCreate}>
              Create
            </Button>
          </>
        }
      >
        <div className="grid gap-4 pb-2">
          <Field label="Leader user ID" required>
            <Input
              value={draft.leaderId}
              onChange={(event) => setDraft({ ...draft, leaderId: event.target.value })}
              placeholder="UUID"
            />
          </Field>
          <Field label="Club name" required>
            <Input
              value={draft.clubName}
              onChange={(event) => setDraft({ ...draft, clubName: event.target.value })}
            />
          </Field>
          <Field label="Description">
            <Textarea
              rows={3}
              maxLength={2000}
              value={draft.description}
              onChange={(event) => setDraft({ ...draft, description: event.target.value })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Contact email">
              <Input
                type="email"
                value={draft.contactEmail}
                onChange={(event) => setDraft({ ...draft, contactEmail: event.target.value })}
              />
            </Field>
            <Field label="Contact phone">
              <Input
                type="tel"
                value={draft.contactPhone}
                onChange={(event) => setDraft({ ...draft, contactPhone: event.target.value })}
              />
            </Field>
          </div>
          <Field label="Logo URL">
            <Input
              value={draft.logoUrl}
              placeholder="https://..."
              onChange={(event) => setDraft({ ...draft, logoUrl: event.target.value })}
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}

