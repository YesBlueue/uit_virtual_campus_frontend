import {
  CalendarPlus,
  ImageIcon,
  Mail,
  Phone,
  Plus,
  Upload,
} from "lucide-react";
import { MemberList } from "@/components/club/member-list";
import { DetailsCard } from "@/components/details-card";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Table } from "@/components/ui/table";
import {
  CLUB_GALLERY_SLOTS,
  clubEvents,
  clubMembers,
  clubs,
  type ClubEvent,
} from "@/lib/data";

export default function MyClubPage() {
  // One source of truth: the editor and the public profile at
  // /student/clubs/[slug] must never be able to disagree.
  const club = clubs.find((c) => c.slug === "java-society")!;

  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Java Society"]}
        title={club.name}
        meta={
          <Badge tone={club.status === "Approved" ? "success" : "warning"} dot>
            {club.status}
          </Badge>
        }
        description="Manage your club's events, members and public profile."
      />

      {/* The roster is reference material the leader scans while working on
          everything else, so it gets its own column rather than a slot in the stack. */}
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="flex flex-col gap-6">
          <Card padding={0}>
            <div className="p-6 pb-4">
              <CardHeader
                title="Club events"
                subtitle="Upcoming"
                className="mb-0"
                action={
                  <Button size="sm" iconLeft={<CalendarPlus size={16} />}>
                    New event
                  </Button>
                }
              />
            </div>
            <Table<ClubEvent>
              bare
              columns={[
                { key: "title", header: "Event" },
                // Dates and room names read as one token — never break them mid-value.
                {
                  key: "when",
                  header: "When",
                  render: (e) => (
                    <span className="whitespace-nowrap">{e.when}</span>
                  ),
                },
                {
                  key: "where",
                  header: "Where",
                  render: (e) => (
                    <span className="whitespace-nowrap">{e.where}</span>
                  ),
                },
                {
                  key: "label",
                  header: "Status",
                  align: "right",
                  render: (e) => <Badge tone={e.tone}>{e.label}</Badge>,
                },
              ]}
              rows={clubEvents}
              empty="No events planned."
            />
          </Card>

          <DetailsCard
            title="Club profile"
            subtitle="Shown to every student on the Clubs page."
            photo={
              <div className="grid size-16 shrink-0 place-items-center rounded-control border border-(--border-default) bg-gray-100">
                <ImageIcon size={20} className="text-icon-muted" />
              </div>
            }
            photoInput={
              <div className="flex flex-col items-start gap-1.5">
                {/* A native file input, visually hidden and driven by its own label —
                    keeps the keyboard and screen-reader behaviour the browser gives free. */}
                <label
                  htmlFor="club-logo"
                  className={buttonClasses({
                    variant: "secondary",
                    size: "sm",
                  })}
                >
                  <Upload size={16} />
                  Choose file
                </label>
                <input
                  id="club-logo"
                  type="file"
                  accept="image/*"
                  className="sr-only"
                />
                <span className="text-small text-muted">
                  Square image, at least 256×256.
                </span>
              </div>
            }
            details={[
              { label: "Club name", value: club.name, required: true },
              {
                label: "Short description",
                value: club.description,
                multiline: true,
                hint: "One line — shown on the club card in the directory.",
              },
              {
                label: "About",
                value: club.about,
                multiline: true,
                rows: 5,
                hint: "The full write-up on your club's public profile page.",
              },
              {
                label: "Contact email",
                value: club.email,
                type: "email",
                icon: <Mail size={16} />,
              },
              {
                label: "Contact phone",
                value: club.phone,
                type: "tel",
                icon: <Phone size={16} />,
              },
            ]}
          />
        </div>

        {/* Taken out of flow at lg so the roster cannot drive the row height:
            the left column sets it, and a longer list scrolls inside the card. */}
        <div className="relative">
          <div className="lg:absolute lg:inset-0">
            <MemberList members={clubMembers} total={club.members} />
          </div>
        </div>
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Gallery"
          subtitle={`${club.gallery} of ${CLUB_GALLERY_SLOTS} slots used`}
          action={
            <Button
              size="sm"
              variant="secondary"
              iconLeft={<Upload size={16} />}
            >
              Upload
            </Button>
          }
        />
        <div className="grid grid-cols-6 gap-2">
          {Array.from({ length: CLUB_GALLERY_SLOTS }, (_, i) => (
            <div
              key={i}
              className="grid aspect-square place-items-center rounded-control border border-(--border-default) bg-gray-100"
            >
              {i < club.gallery ? (
                <ImageIcon size={16} className="text-icon-muted" />
              ) : (
                <Plus size={16} className="text-icon-muted" />
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
