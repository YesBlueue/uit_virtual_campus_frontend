import { ImageIcon, Mail, Plus } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Table } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

const MEMBERS = [
  { name: "Thet Naing", year: "3rd", role: "Leader" },
  { name: "Aye Chan", year: "3rd", role: "Member" },
  { name: "Kyaw Zin", year: "2nd", role: "Member" },
];

export default function MyClubPage() {
  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "My Club", "Java Society"]}
        title="Java Society"
        description="Club-leader tools sit in the same shell — no separate portal, no separate theme."
        actions={
          <>
            <Button variant="secondary" iconLeft={<ImageIcon size={16} />}>
              Upload gallery
            </Button>
            <Button>Save changes</Button>
          </>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card>
          <CardHeader
            title="Club profile"
            action={
              <Badge tone="success" dot>
                Approved
              </Badge>
            }
          />
          <div className="flex flex-col gap-4">
            <Field label="Club name" required htmlFor="club-name">
              <Input id="club-name" defaultValue="Java Society" />
            </Field>
            <Field label="Name (Burmese)" htmlFor="club-name-my">
              <Input id="club-name-my" lang="my" defaultValue="ဂျာဗာ အသင်း" />
            </Field>
            <Field label="Description" hint="One line — shown on the club card." htmlFor="club-desc">
              <Textarea
                id="club-desc"
                rows={2}
                defaultValue="Weekly J2EE study sessions and hackathons."
              />
            </Field>
            <Field label="Contact email" htmlFor="club-email">
              <Input
                id="club-email"
                icon={<Mail size={16} />}
                defaultValue="java.society@uit.edu.mm"
              />
            </Field>
          </div>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Gallery" subtitle="4 of 12 slots used" />
            <div className="grid grid-cols-4 gap-2">
              {Array.from({ length: 8 }, (_, i) => (
                <div
                  key={i}
                  className="grid aspect-square place-items-center rounded-control border border-(--border-default) bg-gray-100"
                >
                  {i < 4 ? (
                    <ImageIcon size={16} className="text-icon-muted" />
                  ) : (
                    <Plus size={16} className="text-icon-muted" />
                  )}
                </div>
              ))}
            </div>
          </Card>

          <Card padding={0}>
            <div className="p-6 pb-4">
              <CardHeader title="Members" subtitle="64 total" className="mb-0" />
            </div>
            <Table
              bare
              columns={[
                { key: "name", header: "Name" },
                { key: "year", header: "Year" },
                { key: "role", header: "Role", align: "right" },
              ]}
              rows={MEMBERS}
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
