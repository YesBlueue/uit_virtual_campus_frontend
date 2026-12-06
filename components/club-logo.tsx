import { mediaUrl } from "@/lib/media";
import { cn } from "@/lib/utils";

/** Up to two initials from the club name, ignoring a trailing "Club". */
function clubInitials(name: string): string {
  const words = name.replace(/\bclub\b/gi, "").split(/[\s&\-]+/).filter(Boolean);
  return (words.length ? words : [name]).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
}

/** The club's logo, or its initials when it has none. Size it with `className` (default 64px). */
export function ClubLogo({
  name,
  logoUrl,
  className,
}: {
  name: string;
  logoUrl: string | null | undefined;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid size-16 shrink-0 place-items-center overflow-hidden rounded-control border border-(--border-default) bg-brand-50",
        className,
      )}
    >
      {logoUrl ? (
        // Backend stores arbitrary URL references; using img avoids Next remote domain config.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={mediaUrl(logoUrl)} alt="" className="h-full w-full object-cover" />
      ) : (
        <span aria-hidden className="text-h3 font-semibold text-brand-700">
          {clubInitials(name)}
        </span>
      )}
    </div>
  );
}
