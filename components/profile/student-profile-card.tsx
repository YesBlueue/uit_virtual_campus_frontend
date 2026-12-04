"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Loader2, Pencil, Upload, X } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatAcademicGroup, formatAcademicGroupOption } from "@/lib/academic-groups";
import { getAcademicGroups, type AcademicGroup } from "@/lib/api/academic-groups";
import { ApiError } from "@/lib/api/client";
import { updateStudentProfile, type CurrentUser } from "@/lib/api/me";
import { ACCEPTED_IMAGE_TYPES, uploadImage } from "@/lib/api/uploads";
import { mediaUrl } from "@/lib/media";
import { cn } from "@/lib/utils";

const CHOOSE = "Choose…";

type Draft = {
  fullName: string;
  phone: string;
  studentNumber: string;
  year: string;
  groupId: number | null;
  profileImage: string;
};

function draftFrom(user: CurrentUser): Draft {
  const profile = user.studentProfile;
  const group = profile?.academicGroup ?? null;
  const year = group?.year ?? profile?.year;
  return {
    fullName: user.fullName ?? "",
    phone: user.phone ?? "",
    studentNumber: profile?.studentNumber ?? "",
    year: year ? `Year ${year}` : CHOOSE,
    groupId: group?.groupId ?? null,
    profileImage: user.profileImage ?? "",
  };
}

/** The classes a student can pick for a year: sections for years 1–2, majors after (as at sign-up). */
function classesFor(groups: AcademicGroup[], year: number): AcademicGroup[] {
  return groups.filter((g) => g.year === year && g.groupType === (year <= 2 ? "SECTION" : "MAJOR"));
}

/** The student's own profile: read first, with an Edit mode for everything except the university email. */
export function StudentProfileCard({ user }: { user: CurrentUser }) {
  const { refreshCurrentUser } = useAuth();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => draftFrom(user));
  const [groups, setGroups] = useState<AcademicGroup[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // The class list is only needed once the student starts editing.
  useEffect(() => {
    if (!editing || groups) return;
    let mounted = true;
    getAcademicGroups()
      .then((data) => mounted && setGroups(data))
      .catch(() => mounted && setError("The class list could not be loaded. Please try again."));
    return () => {
      mounted = false;
    };
  }, [editing, groups]);

  const yearNumber = Number(draft.year.replace("Year ", "")) || 0;
  const yearOptions = useMemo(
    () => [...new Set((groups ?? []).map((g) => g.year))].sort((a, b) => a - b).map((y) => `Year ${y}`),
    [groups],
  );
  const classOptions = useMemo(() => classesFor(groups ?? [], yearNumber), [groups, yearNumber]);
  const selectedClass = classOptions.find((g) => g.groupId === draft.groupId);

  const start = () => {
    setDraft(draftFrom(user));
    setError(null);
    setSaved(false);
    setEditing(true);
  };

  const cancel = () => {
    setDraft(draftFrom(user));
    setError(null);
    setEditing(false);
  };

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const url = await uploadImage(file);
      setDraft((d) => ({ ...d, profileImage: url }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Please try again.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft.fullName.trim()) return setError("Please enter your full name.");
    if (!draft.studentNumber.trim()) return setError("Please enter your student number.");
    if (!selectedClass) return setError("Please choose your class.");

    setError(null);
    setSaving(true);
    try {
      await updateStudentProfile({
        fullName: draft.fullName.trim(),
        studentNumber: draft.studentNumber.trim(),
        academicGroupId: selectedClass.groupId,
        phone: draft.phone.trim() || null,
        profileImage: draft.profileImage || null,
      });
      await refreshCurrentUser();
      setEditing(false);
      setSaved(true);
    } catch (err) {
      setError(saveErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const shownImage = editing ? draft.profileImage : user.profileImage;
  const profile = user.studentProfile;
  const classChanged = editing && selectedClass && selectedClass.groupId !== profile?.academicGroup?.groupId;

  return (
    <Card className="max-w-3xl">
      <form onSubmit={save} noValidate>
        <CardHeader
          title="Account details"
          subtitle="How you appear across the campus system."
          action={
            editing ? (
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="secondary" onClick={cancel} disabled={saving}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={saving || uploading}>
                  {saving ? "Saving…" : "Save"}
                </Button>
              </div>
            ) : (
              <Button type="button" size="sm" variant="secondary" iconLeft={<Pencil size={16} />} onClick={start}>
                Edit
              </Button>
            )
          }
        />

        <div className="flex flex-col gap-5">
          {saved && !editing && (
            <Alert tone="success" onDismiss={() => setSaved(false)}>
              Your profile has been updated.
            </Alert>
          )}
          {error && <Alert tone="error">{error}</Alert>}

          <div className="flex items-center gap-4">
            <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-brand-500 text-h3 font-medium text-white">
              {uploading ? (
                <Loader2 size={20} className="animate-spin" />
              ) : shownImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={mediaUrl(shownImage)} alt="" className="size-full object-cover" />
              ) : (
                getInitials(user.fullName || user.email)
              )}
            </div>
            {editing && (
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={uploading || saving}
                    onClick={() => fileRef.current?.click()}
                  >
                    <Upload size={14} />
                    {uploading ? "Uploading…" : draft.profileImage ? "Change photo" : "Upload photo"}
                  </Button>
                  {draft.profileImage && !uploading && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={saving}
                      onClick={() => setDraft((d) => ({ ...d, profileImage: "" }))}
                    >
                      <X size={14} />
                      Remove
                    </Button>
                  )}
                </div>
                <span className="text-small text-muted">JPG, PNG, WebP or GIF, up to 5 MB.</span>
                <input
                  ref={fileRef}
                  type="file"
                  accept={ACCEPTED_IMAGE_TYPES.join(",")}
                  className="hidden"
                  onChange={(e) => pickPhoto(e.target.files?.[0])}
                />
              </div>
            )}
          </div>

          {editing ? (
            <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
              <Field label="Full name" htmlFor="profile-name" required>
                <Input
                  id="profile-name"
                  value={draft.fullName}
                  maxLength={255}
                  onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
                />
              </Field>
              <ReadOnly label="University email" value={user.email} hint="This can't be changed." />
              <Field label="Phone" htmlFor="profile-phone">
                <Input
                  id="profile-phone"
                  type="tel"
                  value={draft.phone}
                  maxLength={50}
                  onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                />
              </Field>
              <Field label="Student number" htmlFor="profile-number" required>
                <Input
                  id="profile-number"
                  value={draft.studentNumber}
                  maxLength={50}
                  onChange={(e) => setDraft({ ...draft, studentNumber: e.target.value })}
                />
              </Field>
              <Field label="Year" htmlFor="profile-year" required>
                <Select
                  id="profile-year"
                  options={groups ? yearOptions : [draft.year]}
                  disabled={!groups}
                  value={draft.year}
                  onChange={(e) => setDraft({ ...draft, year: e.target.value, groupId: null })}
                />
              </Field>
              <Field
                label={yearNumber > 0 && yearNumber <= 2 ? "Section" : "Major"}
                htmlFor="profile-class"
                required
                hint={classChanged ? "Changing class removes electives from your old class." : undefined}
              >
                <Select
                  id="profile-class"
                  disabled={!groups}
                  options={[CHOOSE, ...classOptions.map(formatAcademicGroupOption)]}
                  value={selectedClass ? formatAcademicGroupOption(selectedClass) : CHOOSE}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      groupId: classOptions.find((g) => formatAcademicGroupOption(g) === e.target.value)?.groupId ?? null,
                    })
                  }
                />
              </Field>
            </div>
          ) : (
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              <ReadOnly label="Full name" value={user.fullName} />
              <ReadOnly label="University email" value={user.email} />
              <ReadOnly label="Phone" value={user.phone} />
              <ReadOnly label="Student number" value={profile?.studentNumber} />
              <ReadOnly label="Year" value={profile?.year ? `Year ${profile.year}` : null} />
              <ReadOnly label="Class" value={profile?.academicGroup ? formatAcademicGroup(profile.academicGroup) : null} />
            </dl>
          )}
        </div>
      </form>
    </Card>
  );
}

function ReadOnly({ label, value, hint }: { label: string; value?: string | null; hint?: string }) {
  return (
    <div>
      <dt className="text-small text-muted">{label}</dt>
      <dd className={cn("text-body break-words", value ? "text-heading" : "text-muted")}>{value || "Not set"}</dd>
      {hint && <p className="text-small text-muted">{hint}</p>}
    </div>
  );
}

function saveErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401) return "Your session has expired. Please sign in again.";
    if (err.status === 409) return err.message || "That student number is already registered.";
    if (err.status === 400) return "Some details are not valid. Please check them and try again.";
  }
  return "Your profile could not be saved. Please try again.";
}

function getInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "U"
  );
}
