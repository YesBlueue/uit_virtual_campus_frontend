import { DetailsCard, type Detail } from "@/components/details-card";
import { mediaUrl } from "@/lib/media";

export function ProfileView({
  initials,
  profileImage,
  fields,
  note,
}: {
  initials: string;
  profileImage?: string | null;
  fields: Detail[];
  note?: string;
}) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
      <DetailsCard
        title="Account details"
        subtitle="How you appear across the campus system."
        photo={
          profileImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={mediaUrl(profileImage)}
              alt=""
              className="size-16 shrink-0 rounded-full object-cover"
            />
          ) : (
            <div className="grid size-16 shrink-0 place-items-center rounded-full bg-brand-500 text-h3 font-medium text-white">
              {initials}
            </div>
          )
        }
        details={fields}
        editable={false}
        note={note ?? "These details come from campus records. Contact the registry office to correct them."}
      />
    </div>
  );
}
