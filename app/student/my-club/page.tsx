import { CalendarPlus, ImageIcon, Mail, Phone, Plus, Upload } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Table } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { clubEvents, clubMembers, type ClubEvent } from "@/lib/data";

const GALLERY_SLOTS = 12;
const GALLERY_USED = 4;

export default function MyClubPage() {
  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Java Society"]}
        title="Java Society"
        meta={
          <Badge tone="success" dot>
            Approved
          </Badge>
        }
        description="Manage your club's events, members and public profile."
      />

      {/* The roster is reference material the leader scans while working on
          everything else, so it gets its own column rather than a slot in the stack. */}
      <div className="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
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
                  render: (e) => <span className="whitespace-nowrap">{e.when}</span>,
                },
                {
                  key: "where",
                  header: "Where",
                  render: (e) => <span className="whitespace-nowrap">{e.where}</span>,
                },
                { key: "going", header: "Going", align: "right" },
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

          <Card>
            <CardHeader
              title="Club profile"
              subtitle="Shown to every student on the Clubs page."
              action={<Button size="sm">Save</Button>}
            />
            {/* Inputs stop at a readable measure — a 700px-wide email field looks broken. */}
            <div className="flex max-w-lg flex-col gap-4">
              <Field
                label="Club logo"
                htmlFor="club-logo"
                hint="Square image, at least 256×256. Shown wherever the club is listed."
              >
                <div className="flex items-center gap-3">
                  <div className="grid size-16 shrink-0 place-items-center rounded-control border border-(--border-default) bg-gray-100">
                    <ImageIcon size={20} className="text-icon-muted" />
                  </div>
                  {/* A native file input, visually hidden and driven by its own label —
                      keeps the keyboard and screen-reader behaviour the browser gives free. */}
                  <label
                    htmlFor="club-logo"
                    className={buttonClasses({ variant: "secondary", size: "sm" })}
                  >
                    <Upload size={16} />
                    Choose file
                  </label>
                  <input id="club-logo" type="file" accept="image/*" className="sr-only" />
                </div>
              </Field>
              <Field label="Club name" required htmlFor="club-name">
                <Input id="club-name" defaultValue="Java Society" />
              </Field>
              <Field
                label="Description"
                hint="One line — shown on the club card."
                htmlFor="club-desc"
              >
                <Textarea
                  id="club-desc"
                  rows={2}
                  defaultValue="Weekly J2EE study sessions and hackathons."
                />
              </Field>
              <Field label="Contact email" htmlFor="club-email">
                <Input
                  id="club-email"
                  type="email"
                  icon={<Mail size={16} />}
                  defaultValue="java.society@uit.edu.mm"
                />
              </Field>
              <Field label="Contact phone" htmlFor="club-phone">
                <Input
                  id="club-phone"
                  type="tel"
                  icon={<Phone size={16} />}
                  defaultValue="+95 9 795 123 456"
                />
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Gallery"
              subtitle={`${GALLERY_USED} of ${GALLERY_SLOTS} slots used`}
              action={
                <Button size="sm" variant="secondary" iconLeft={<Upload size={16} />}>
                  Upload
                </Button>
              }
            />
            <div className="grid grid-cols-6 gap-2">
              {Array.from({ length: GALLERY_SLOTS }, (_, i) => (
                <div
                  key={i}
                  className="grid aspect-square place-items-center rounded-control border border-(--border-default) bg-gray-100"
                >
                  {i < GALLERY_USED ? (
                    <ImageIcon size={16} className="text-icon-muted" />
                  ) : (
                    <Plus size={16} className="text-icon-muted" />
                  )}
                </div>
              ))}
            </div>
          </Card>
        </div>

        <Card padding={0}>
          <div className="p-6 pb-4">
            {/* ponytail: mock data is a single page. Real paging lands with the API. */}
            <CardHeader
              title="Members"
              subtitle={`Showing ${clubMembers.length} of 64`}
              className="mb-0"
            />
          </div>
          <Table
            bare
            columns={[
              { key: "name", header: "Name" },
              { key: "year", header: "Year" },
              { key: "role", header: "Role", align: "right" },
            ]}
            rows={clubMembers}
          />
        </Card>
      </div>
    </div>
  );
}
