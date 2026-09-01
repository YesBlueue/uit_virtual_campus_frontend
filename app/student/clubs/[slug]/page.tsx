import Link from "next/link";
import { notFound } from "next/navigation";
import { ImageIcon, Mail, Phone, Users } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { CLUB_GALLERY_SLOTS, clubs } from "@/lib/data";

// The club list is fixed data, so every profile can be built ahead of time.
export function generateStaticParams() {
  return clubs.map((c) => ({ slug: c.slug }));
}

export default async function ClubProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const club = clubs.find((c) => c.slug === slug);
  if (!club) notFound();

  // The signed-in student leads Java Society, so offering to "join" it would
  // contradict the sidebar. Real membership checks land with auth.
  const isLeader = club.slug === "java-society";

  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Clubs", club.name]}
        title={club.name}
        meta={
          <Badge tone={club.status === "Approved" ? "success" : "warning"} dot>
            {club.status}
          </Badge>
        }
        description={club.description}
        actions={
          isLeader ? (
            <Link href="/student/my-club" className={buttonClasses({ variant: "secondary" })}>
              Manage club
            </Link>
          ) : (
            <button type="button" className={buttonClasses()}>
              Join club
            </button>
          )
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="About" />
            <p className="text-body text-ink">{club.about}</p>
          </Card>

          <Card>
            <CardHeader
              title="Gallery"
              subtitle={club.gallery ? `${club.gallery} photos` : "No photos yet"}
            />
            <div className="grid grid-cols-6 gap-2">
              {Array.from({ length: CLUB_GALLERY_SLOTS }, (_, i) => (
                <div
                  key={i}
                  className="grid aspect-square place-items-center rounded-control border border-(--border-default) bg-gray-100"
                >
                  {i < club.gallery && <ImageIcon size={16} className="text-icon-muted" />}
                </div>
              ))}
            </div>
          </Card>
        </div>

        <Card>
          <CardHeader title="Details" />
          <div className="flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <div className="grid size-14 shrink-0 place-items-center rounded-control border border-(--border-default) bg-gray-100">
                <ImageIcon size={18} className="text-icon-muted" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-body font-medium text-heading">{club.leader}</div>
                <div className="text-small text-muted">Club leader</div>
              </div>
            </div>

            <dl className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-small text-muted">
                  <Users size={14} className="text-icon-muted" />
                  Members
                </dt>
                <dd className="text-body text-heading tabular-nums">{club.members}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-small text-muted">
                  <Mail size={14} className="text-icon-muted" />
                  Email
                </dt>
                <dd className="truncate text-body text-heading">{club.email}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-small text-muted">
                  <Phone size={14} className="text-icon-muted" />
                  Phone
                </dt>
                <dd className="whitespace-nowrap text-body text-heading">{club.phone}</dd>
              </div>
            </dl>
          </div>
        </Card>
      </div>
    </div>
  );
}
