import Link from "next/link";
import { Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import type { Club } from "@/lib/data";

export function ClubCard({ slug, name, description, members, status }: Club) {
  return (
    <article className="flex flex-col gap-3 rounded-card border border-(--border-default) bg-gray-0 p-4">
      <div className="grid h-24 place-items-center rounded-control bg-gray-100">
        <Users size={20} className="text-icon-muted" />
      </div>
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-h3 font-semibold text-heading">{name}</h3>
        <Badge tone={status === "Approved" ? "success" : "warning"} dot>
          {status}
        </Badge>
      </div>
      <p className="text-body text-muted">{description}</p>
      <div className="mt-auto flex items-center justify-between pt-1">
        <span className="flex items-center gap-1.5 text-small text-muted">
          <Users size={14} className="text-icon-muted" />
          {members} members
        </span>
        <Link
          href={`/student/clubs/${slug}`}
          className={buttonClasses({ variant: "ghost", size: "sm" })}
        >
          View profile
        </Link>
      </div>
    </article>
  );
}
