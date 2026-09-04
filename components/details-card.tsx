"use client";

import { useState, type ReactNode } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type Detail = {
  label: string;
  /** Nullable: most profile fields are optional, and absent is not the same as blank. */
  value: string | null;
  /** Owned elsewhere — the registry, say. Stays text even while editing. */
  locked?: boolean;
  hint?: string;
  type?: "text" | "email" | "tel";
  multiline?: boolean;
  /** Textarea height for a multiline field. */
  rows?: number;
  icon?: ReactNode;
  required?: boolean;
};

const fieldId = (label: string) => label.toLowerCase().replace(/[^a-z]+/g, "-");

/**
 * Read-first settings card: values are text until the user asks to edit them.
 *
 * Chosen over an always-live form because this data is public-facing or
 * registry-owned, and because settings are read far more often than changed —
 * a wall of input boxes is harder to scan than a list of values.
 */
export function DetailsCard({
  title,
  subtitle,
  details,
  photo,
  photoInput,
  note,
  editable = true,
}: {
  title: string;
  subtitle?: string;
  details: Detail[];
  /** Avatar or logo preview — shown in both modes. */
  photo?: ReactNode;
  /** The file picker beside it — only offered while editing. */
  photoInput?: ReactNode;
  note?: string;
  editable?: boolean;
}) {
  const initial = Object.fromEntries(details.map((d) => [d.label, d.value ?? ""]));
  const [values, setValues] = useState(initial);
  // Edits live in a separate copy so Cancel is a discard, not an undo.
  const [draft, setDraft] = useState(initial);
  const [editing, setEditing] = useState(false);

  const start = () => {
    setDraft(values);
    setEditing(true);
  };
  const save = () => {
    setValues(draft);
    setEditing(false);
  };
  const cancel = () => {
    setDraft(values);
    setEditing(false);
  };

  const dirty = details.some((d) => !d.locked && draft[d.label] !== values[d.label]);

  return (
    <Card>
      <CardHeader
        title={title}
        subtitle={subtitle}
        action={
          !editable ? undefined : editing ? (
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={cancel}>
                Cancel
              </Button>
              <Button size="sm" onClick={save} disabled={!dirty}>
                Save
              </Button>
            </div>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              iconLeft={<Pencil size={16} />}
              onClick={start}
            >
              Edit
            </Button>
          )
        }
      />

      <div className="flex flex-col gap-5">
        {photo && (
          <div className="flex items-center gap-4">
            {photo}
            {editing && photoInput}
          </div>
        )}

        {editing ? (
          <div className="flex max-w-lg flex-col gap-4">
            {details.map((d) =>
              d.locked ? (
                <div key={d.label}>
                  <span className="block text-small text-muted">{d.label}</span>
                  <span
                    className={cn(
                      "block text-body",
                      values[d.label] ? "text-heading" : "text-muted",
                    )}
                  >
                    {values[d.label] || "Not set"}
                  </span>
                </div>
              ) : (
                <Field
                  key={d.label}
                  label={d.label}
                  htmlFor={fieldId(d.label)}
                  hint={d.hint}
                  required={d.required}
                >
                  {d.multiline ? (
                    <Textarea
                      id={fieldId(d.label)}
                      rows={d.rows ?? 2}
                      value={draft[d.label]}
                      onChange={(e) => setDraft({ ...draft, [d.label]: e.target.value })}
                    />
                  ) : (
                    <Input
                      id={fieldId(d.label)}
                      type={d.type}
                      icon={d.icon}
                      value={draft[d.label]}
                      onChange={(e) => setDraft({ ...draft, [d.label]: e.target.value })}
                    />
                  )}
                </Field>
              ),
            )}
          </div>
        ) : (
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {details.map((d) => (
              <div key={d.label} className={d.multiline ? "sm:col-span-2" : undefined}>
                <dt className="text-small text-muted">{d.label}</dt>
                <dd className={cn("text-body", values[d.label] ? "text-heading" : "text-muted")}>
                  {values[d.label] || "Not set"}
                </dd>
              </div>
            ))}
          </dl>
        )}

        {note && <p className="text-small text-muted">{note}</p>}
      </div>
    </Card>
  );
}
