import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, Users } from "lucide-react";
import type { Club } from "@/lib/types/clubs";
import { mediaUrl } from "@/lib/media";

/** Up to two initials from the club name, ignoring a trailing "Club". */
function clubInitials(name: string): string {
  const words = name.replace(/\bclub\b/gi, "").split(/[\s&\-]+/).filter(Boolean);
  return (words.length ? words : [name]).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
}

export function ClubCard({
  club,
  badge,
}: {
  club: Club;
  /** Shown in the footer, e.g. your membership in the club. */
  badge?: ReactNode;
}) {
  return (
    // The whole card is the link: a bigger target than a small "View profile" button.
    <Link
      href={`/student/clubs/${club.clubId}`}
      className="group flex min-w-0 flex-col rounded-card border border-(--border-default) bg-gray-0 transition-colors hover:border-brand-300 focus-visible:border-brand-500"
    >
      <div className="flex gap-4 p-4">
        <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-control border border-(--border-default) bg-brand-50">
          {club.logoUrl ? (
            // Backend stores arbitrary URL references; using img avoids Next remote domain config.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaUrl(club.logoUrl)} alt="" className="h-full w-full object-cover" />
          ) : (
            <span aria-hidden className="text-h3 font-semibold text-brand-700">
              {clubInitials(club.clubName)}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          {/* One line keeps every card the same height (the grid stretches a row to its tallest card). */}
          <h3 title={club.clubName} className="truncate text-h3 font-semibold text-heading">
            {club.clubName}
          </h3>
          <p className="mt-1 line-clamp-2 text-small text-muted">{club.description ?? "No description provided."}</p>
        </div>
      </div>
      <div className="mt-auto flex items-center justify-between gap-3 border-t border-(--border-default) px-4 py-2.5">
        <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <span className="flex items-center gap-1.5 text-small text-muted">
            <Users size={14} className="text-icon-muted" />
            {club.activeMemberCount} {club.activeMemberCount === 1 ? "member" : "members"}
          </span>
          {badge}
        </span>
        <span className="flex items-center gap-0.5 text-small font-medium text-brand-500 group-hover:text-brand-700">
          View profile
          <ChevronRight size={14} />
        </span>
      </div>
    </Link>
  );
}
