import { Upload } from "lucide-react";
import { DetailsCard } from "@/components/details-card";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export type ProfileRecord = { label: string; value: string };

/**
 * Account settings, shared by the student and admin consoles — the fields the
 * registry owns differ, everything else is the same screen.
 */
export function ProfileView({
  initials,
  records,
  phone,
}: {
  initials: string;
  /** Registry-owned fields. Text, never inputs — the user cannot change them here. */
  records: ProfileRecord[];
  phone: string;
}) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
      <DetailsCard
        title="Account details"
        subtitle="How you appear across the campus system."
        photo={
          <div className="grid size-16 shrink-0 place-items-center rounded-full bg-brand-500 text-h3 font-medium text-white">
            {initials}
          </div>
        }
        photoInput={
          <div className="flex flex-col items-start gap-1.5">
            {/* Visually-hidden native file input, driven by its own label. */}
            <label
              htmlFor="profile-photo"
              className={buttonClasses({ variant: "secondary", size: "sm" })}
            >
              <Upload size={16} />
              Choose photo
            </label>
            <input id="profile-photo" type="file" accept="image/*" className="sr-only" />
            <span className="text-small text-muted">JPG or PNG, at least 200×200.</span>
          </div>
        }
        details={[
          ...records.map((r) => ({ ...r, locked: true })),
          {
            label: "Contact phone",
            value: phone,
            type: "tel" as const,
            hint: "Used for reservation and event reminders.",
          },
        ]}
        note="Name, ID and section come from the registrar's records — contact the registry office to correct them."
      />

      {/* Not read-first: a password form never displays current state, so there
          is nothing to read. Every product treats this as its own action form. */}
      <Card>
        <CardHeader
          title="Password"
          subtitle="Change your sign-in password."
          action={<Button size="sm">Update</Button>}
        />
        <div className="flex flex-col gap-4">
          <Field label="Current password" htmlFor="pw-current">
            <Input id="pw-current" type="password" autoComplete="current-password" />
          </Field>
          <Field label="New password" htmlFor="pw-new" hint="At least 8 characters.">
            <Input id="pw-new" type="password" autoComplete="new-password" />
          </Field>
          <Field label="Confirm new password" htmlFor="pw-confirm">
            <Input id="pw-confirm" type="password" autoComplete="new-password" />
          </Field>
        </div>
      </Card>
    </div>
  );
}
