import Link from "next/link";
import { ImageIcon, Users } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import type { Club } from "@/lib/types/clubs";

export function ClubCard({ club }: { club: Club }) {
  return (
    <article className="flex flex-col gap-3 rounded-card border border-(--border-default) bg-gray-0 p-4">
      <div className="grid h-24 place-items-center overflow-hidden rounded-control bg-gray-100">
        {club.logoUrl ? (
          // Backend stores arbitrary URL references; using img avoids Next remote domain config.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={club.logoUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <ImageIcon size={20} className="text-icon-muted" />
        )}
      </div>
      <div>
        <h3 className="text-h3 font-semibold text-heading">{club.clubName}</h3>
        <p className="mt-1 line-clamp-2 text-body text-muted">
          {club.description ?? "No description provided."}
        </p>
      </div>
      <div className="mt-auto flex items-center justify-between gap-3 pt-1">
        <span className="flex items-center gap-1.5 text-small text-muted">
          <Users size={14} className="text-icon-muted" />
          {club.activeMemberCount} members
        </span>
        <Link
          href={`/student/clubs/${club.clubId}`}
          className={buttonClasses({ variant: "ghost", size: "sm" })}
        >
          View profile
        </Link>
      </div>
    </article>
  );
}

