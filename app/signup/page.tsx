"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { AuthFlowError, useAuth } from "@/components/auth/auth-provider";
import { VerifyCode } from "@/components/auth/verify-code";
import { Logo } from "@/components/shell/logo";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getAcademicGroups, type AcademicGroup } from "@/lib/api/academic-groups";
import { getSignupAvailableElectives } from "@/lib/api/electives";
import { formatAcademicGroup, formatAcademicGroupOption } from "@/lib/academic-groups";
import { getPostLoginPath, needsStudentProfile } from "@/lib/auth/routing";
import { ApiError } from "@/lib/api/client";
import { formatScheduleRange, isoWeekdayName, roomLabel } from "@/lib/timetable";
import type { ElectiveCourseOffering } from "@/lib/types/electives";

const UNSET = "";

const BLANK = {
  fullName: "",
  email: "",
  phone: "",
  studentNumber: "",
  year: UNSET,
  academicGroupId: UNSET,
  password: "",
  confirmPassword: "",
  selectedElectiveCourseOfferingId: null as number | null,
};

type Form = typeof BLANK;
type ErrorKey = keyof Form | "electives";
type Errors = Partial<Record<ErrorKey, string>>;
type Step = "account" | "academic" | "electives" | "review";

const STEP_LABELS: Record<Step, string> = {
  account: "Account",
  academic: "Academic",
  electives: "Elective",
  review: "Review",
};

function normalizeStudentNumber(studentNumber: string): string {
  return studentNumber.trim().toUpperCase();
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function selectedAcademicGroup(form: Form, groups: AcademicGroup[]): AcademicGroup | undefined {
  return groups.find((group) => String(group.groupId) === form.academicGroupId);
}

function validateAccount(form: Form): Errors {
  const errors: Errors = {};
  const email = normalizeEmail(form.email);

  if (!form.fullName.trim()) errors.fullName = "Enter your full name.";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.email = "Enter a valid email address.";
  else if (!email.endsWith("@uit.edu.mm")) errors.email = "Use your UIT email, ending in @uit.edu.mm.";
  if (form.password.length < 8) errors.password = "Use at least 8 characters.";
  if (form.confirmPassword !== form.password) errors.confirmPassword = "Passwords do not match.";

  return errors;
}

function validateAcademic(form: Form, groups: AcademicGroup[]): Errors {
  const errors: Errors = {};
  const year = Number(form.year);
  const group = selectedAcademicGroup(form, groups);

  const studentNumber = normalizeStudentNumber(form.studentNumber);

  if (!studentNumber) {
    errors.studentNumber = "Enter your student number.";
  } else if (!/^TNT-\d{4}$/.test(studentNumber)) {
    errors.studentNumber = "Student number must start with TNT- followed by 4 digits (e.g., TNT-2026).";
  }
  if (!form.year) errors.year = "Choose your academic year.";
  if (!form.academicGroupId) errors.academicGroupId = "Choose your academic group.";

  if (group && group.year !== year) {
    errors.academicGroupId = "Choose an academic group for the selected year.";
  }

  return errors;
}

function validateElectives(form: Form, electives: ElectiveCourseOffering[]): Errors {
  if (electives.length > 0 && form.selectedElectiveCourseOfferingId == null) {
    return { electives: "Please choose one elective subject before continuing." };
  }
  return {};
}

function validateName(form: Form): Errors {
  return form.fullName.trim() ? {} : { fullName: "Enter your full name." };
}

function validateAll(
  form: Form,
  groups: AcademicGroup[],
  electives: ElectiveCourseOffering[],
  completing = false,
): Errors {
  return {
    ...(completing ? validateName(form) : validateAccount(form)),
    ...validateAcademic(form, groups),
    ...validateElectives(form, electives),
  };
}

function hasErrors(errors: Errors): boolean {
  return Object.values(errors).some(Boolean);
}

function scheduleSummary(offering: ElectiveCourseOffering): string[] {
  return offering.schedules.map(
    (schedule) => `${isoWeekdayName(schedule.dayOfWeek)} ${formatScheduleRange(schedule)} • ${roomLabel(schedule)}`,
  );
}

export default function SignUpPage() {
  const router = useRouter();
  const { signup, loading, session, user, profileMissing, completeProfile, logout } = useAuth();
  // Signed in but sign-up never finished (e.g. email confirmed in another browser):
  // skip the account step and save the student details for this account.
  const completing = !!session && (profileMissing || (!!user && needsStudentProfile(user)));
  const signedInEmail = session?.user.email ?? user?.email ?? "";
  const [form, setForm] = useState<Form>(BLANK);
  const [step, setStep] = useState<Step>("account");
  const [groups, setGroups] = useState<AcademicGroup[]>([]);
  const [electives, setElectives] = useState<ElectiveCourseOffering[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(true);
  const [loadingElectives, setLoadingElectives] = useState(false);
  const [electiveLoadError, setElectiveLoadError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Set once the account exists: show the "enter the code" step for this email.
  const [verifyingEmail, setVerifyingEmail] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const electiveRequestId = useRef(0);
  // When finishing a profile, start from the name the account already has until it's edited.
  const [nameEdited, setNameEdited] = useState(false);
  const defaultName = user?.fullName ?? (session?.user.user_metadata?.full_name as string | undefined) ?? "";
  const formC: Form = completing && !nameEdited && !form.fullName ? { ...form, fullName: defaultName } : form;

  useEffect(() => {
    let mounted = true;
    getAcademicGroups()
      .then((data) => {
        if (mounted) setGroups(data);
      })
      .catch(() => {
        if (mounted) setSubmitError("Academic groups could not be loaded. Please try again.");
      })
      .finally(() => {
        if (mounted) setLoadingGroups(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const yearOptions = useMemo(
    () =>
      Array.from(new Set(groups.map((group) => group.year)))
        .sort((a, b) => a - b)
        .map(String),
    [groups],
  );

  const visibleGroups = useMemo(() => {
    const year = Number(form.year);
    if (!year) return [];
    return groups.filter((group) => {
      if (group.year !== year) return false;
      return year <= 2 ? group.groupType === "SECTION" : group.groupType === "MAJOR" || group.groupType === "DEPARTMENT";
    });
  }, [form.year, groups]);

  const majorGroupsByDepartment = useMemo(() => {
    return visibleGroups.reduce<Record<string, AcademicGroup[]>>((acc, group) => {
      const department = group.department ?? "Other";
      acc[department] = [...(acc[department] ?? []), group];
      return acc;
    }, {});
  }, [visibleGroups]);

  const group = useMemo(() => selectedAcademicGroup(form, groups), [form, groups]);
  const steps = useMemo<Step[]>(() => {
    const all: Step[] =
      electives.length > 0 ? ["account", "academic", "electives", "review"] : ["account", "academic", "review"];
    return completing ? all.filter((item) => item !== "account") : all;
  }, [completing, electives.length]);
  const currentStep = steps.includes(step) ? step : step === "account" ? steps[0] : "review";
  const stepIndex = steps.indexOf(currentStep);

  const loadElectives = (academicGroupId: number) => {
    const requestId = ++electiveRequestId.current;
    setElectives([]);
    setElectiveLoadError(null);
    setLoadingElectives(true);

    getSignupAvailableElectives(academicGroupId)
      .then((data) => {
        if (requestId === electiveRequestId.current) {
          setElectives(data.filter((offering) => offering.type === "ELECTIVE"));
        }
      })
      .catch(() => {
        if (requestId === electiveRequestId.current) {
          setElectiveLoadError("Elective subjects could not be loaded. Please try again.");
        }
      })
      .finally(() => {
        if (requestId === electiveRequestId.current) {
          setLoadingElectives(false);
        }
      });
  };

  const set = (key: keyof Form) => (value: string) => {
    if (key === "fullName") setNameEdited(true);
    if (key === "year" || key === "academicGroupId") {
      electiveRequestId.current += 1;
      setElectives([]);
      setElectiveLoadError(null);
      setLoadingElectives(false);
    }
    setForm((current) => ({
      ...current,
      [key]: value,
      ...(key === "year" ? { academicGroupId: UNSET, selectedElectiveCourseOfferingId: null } : null),
      ...(key === "academicGroupId" ? { selectedElectiveCourseOfferingId: null } : null),
    }));
    setErrors((current) => ({ ...current, [key]: undefined, electives: undefined }));
    setSubmitError(null);
    if (key === "academicGroupId") {
      const academicGroupId = Number(value);
      if (academicGroupId) loadElectives(academicGroupId);
    }
  };

  const selectElective = (courseOfferingId: number) => {
    setForm((current) => ({
      ...current,
      selectedElectiveCourseOfferingId: courseOfferingId,
    }));
    setErrors((current) => ({ ...current, electives: undefined }));
    setSubmitError(null);
  };

  const currentStepErrors = (): Errors => {
    if (currentStep === "account") return validateAccount(form);
    if (currentStep === "academic") {
      return { ...(completing ? validateName(formC) : {}), ...validateAcademic(form, groups) };
    }
    if (currentStep === "electives") return validateElectives(form, electives);
    return validateAll(formC, groups, electives, completing);
  };

  const next = () => {
    const found = currentStepErrors();
    setErrors(found);
    setSubmitError(null);
    if (hasErrors(found)) return;
    if (currentStep === "academic" && loadingElectives) return;
    if (currentStep === "academic" && electiveLoadError) {
      setErrors({ academicGroupId: electiveLoadError });
      return;
    }

    const nextIndex = Math.min(stepIndex + 1, steps.length - 1);
    setStep(steps[nextIndex]);
  };

  const back = () => {
    const previousIndex = Math.max(stepIndex - 1, 0);
    setStep(steps[previousIndex]);
    setSubmitError(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validateAll(formC, groups, electives, completing);
    setErrors(found);
    setSubmitError(null);
    if (hasErrors(found)) {
      const firstInvalidStep: Step = completing
        ? hasErrors({ ...validateName(formC), ...validateAcademic(form, groups) })
          ? "academic"
          : "electives"
        : hasErrors(validateAccount(form))
        ? "account"
        : hasErrors(validateAcademic(form, groups))
          ? "academic"
          : "electives";
      setStep(firstInvalidStep);
      return;
    }

    setSubmitting(true);
    if (completing) {
      try {
        const currentUser = await completeProfile({
          fullName: formC.fullName.trim(),
          studentNumber: normalizeStudentNumber(form.studentNumber),
          academicGroupId: Number(form.academicGroupId),
          phone: form.phone || null,
          electiveCourseOfferingId: form.selectedElectiveCourseOfferingId,
        });
        router.replace(getPostLoginPath(currentUser));
      } catch (error) {
        setSubmitError(
          error instanceof ApiError && error.status === 409
            ? "That student number is already registered to another account."
            : "We could not save your student details. Please try again.",
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }
    try {
      const result = await signup({
        email: normalizeEmail(form.email),
        password: form.password,
        fullName: form.fullName,
        studentNumber: normalizeStudentNumber(form.studentNumber),
        academicGroupId: Number(form.academicGroupId),
        phone: form.phone || null,
        electiveCourseOfferingId: form.selectedElectiveCourseOfferingId,
      });
      if (result.status === "confirmation_required") {
        setVerifyingEmail(normalizeEmail(form.email));
      } else {
        router.replace(getPostLoginPath(result.user));
      }
    } catch (error) {
      if (error instanceof AuthFlowError && error.code === "SIGNUP_FAILED") {
        setSubmitError(error.message);
      } else if (error instanceof Error && error.message) {
        setSubmitError(error.message);
      } else {
        setSubmitError("We could not complete student signup. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (verifyingEmail) {
    return (
      <Shell>
        <VerifyCode
          email={verifyingEmail}
          codeSent
          onVerified={(verified) => {
            if (verified && !needsStudentProfile(verified)) {
              router.replace(getPostLoginPath(verified));
            } else {
              setVerifyingEmail(null);
              setStep("academic");
              setSubmitError("Your email is verified, but we could not save your student details. Please check them and try again.");
            }
          }}
          onBack={() => {
            setVerifyingEmail(null);
            setStep("account");
          }}
        />
        <p className="mt-5 text-center text-small text-muted">
          No code? You may already have an account.{" "}
          <Link href="/login" className="font-medium text-brand-500 hover:underline">
            Sign in
          </Link>
        </p>
      </Shell>
    );
  }

  return (
    <Shell>
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <div>
          <h1 className="text-h2 font-semibold text-heading">
            {completing ? "Finish your profile" : "Create your account"}
          </h1>
          <p className="mt-1 text-body text-muted">
            {completing
              ? `Signed in as ${signedInEmail}. Add your student details to continue.`
              : "Student signup only. Staff roles are assigned separately."}
          </p>
        </div>

        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {steps.map((item, index) => (
            <li
              key={item}
              className={`rounded-control border px-3 py-2 text-small font-medium ${
              item === currentStep
                  ? "border-brand-500 bg-brand-50 text-brand-700"
                  : index < stepIndex
                    ? "border-success-border bg-success-bg text-success"
                    : "border-(--border-default) bg-gray-0 text-muted"
              }`}
            >
              {STEP_LABELS[item]}
            </li>
          ))}
        </ol>

        {submitError && (
          <Alert tone="error" title="Signup failed">
            {submitError}
          </Alert>
        )}

        {currentStep === "account" && (
          <div className="grid gap-4">
            <Field label="Full name" required htmlFor="su-name" error={errors.fullName}>
              <Input
                id="su-name"
                autoComplete="name"
                aria-invalid={!!errors.fullName}
                value={form.fullName}
                onChange={(e) => set("fullName")(e.target.value)}
              />
            </Field>

            <Field label="UIT email" required htmlFor="su-email" error={errors.email}>
              <Input
                id="su-email"
                type="email"
                autoComplete="email"
                placeholder="you@uit.edu.mm"
                aria-invalid={!!errors.email}
                value={form.email}
                onChange={(e) => set("email")(e.target.value)}
              />
            </Field>

            <Field
              label="Password"
              required
              htmlFor="su-pw"
              hint="At least 8 characters."
              error={errors.password}
            >
              <Input
                id="su-pw"
                type="password"
                autoComplete="new-password"
                aria-invalid={!!errors.password}
                value={form.password}
                onChange={(e) => set("password")(e.target.value)}
              />
            </Field>

            <Field
              label="Confirm password"
              required
              htmlFor="su-confirm"
              error={errors.confirmPassword}
            >
              <Input
                id="su-confirm"
                type="password"
                autoComplete="new-password"
                aria-invalid={!!errors.confirmPassword}
                value={form.confirmPassword}
                onChange={(e) => set("confirmPassword")(e.target.value)}
              />
            </Field>
          </div>
        )}

        {currentStep === "academic" && (
          <div className="grid gap-4">
            {completing && (
              <Field label="Full name" required htmlFor="su-name" error={errors.fullName}>
                <Input
                  id="su-name"
                  autoComplete="name"
                  aria-invalid={!!errors.fullName}
                  value={formC.fullName}
                  onChange={(e) => set("fullName")(e.target.value)}
                />
              </Field>
            )}
            <Field label="Student number" required htmlFor="su-student-number" error={errors.studentNumber}>
              <Input
                id="su-student-number"
                placeholder="TNT-2026"
                aria-invalid={!!errors.studentNumber}
                value={form.studentNumber}
                onChange={(e) => set("studentNumber")(e.target.value)}
              />
            </Field>

            <Field label="Phone" htmlFor="su-phone" error={errors.phone}>
              <Input
                id="su-phone"
                type="tel"
                autoComplete="tel"
                value={form.phone}
                onChange={(e) => set("phone")(e.target.value)}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Academic year" required htmlFor="su-year" error={errors.year}>
                <select
                  id="su-year"
                  value={form.year}
                  onChange={(e) => set("year")(e.target.value)}
                  disabled={loadingGroups}
                  aria-invalid={!!errors.year}
                  className="h-9 w-full rounded-control border border-(--border-default) bg-gray-0 px-3 text-body text-heading hover:border-gray-300 disabled:cursor-not-allowed disabled:bg-gray-50"
                >
                  <option value="">{loadingGroups ? "Loading..." : "Select"}</option>
                  {yearOptions.map((year) => (
                    <option key={year} value={year}>
                      Year {year}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Academic group" required htmlFor="su-group" error={errors.academicGroupId}>
                <select
                  id="su-group"
                  value={form.academicGroupId}
                  onChange={(e) => set("academicGroupId")(e.target.value)}
                  disabled={!form.year || loadingGroups}
                  aria-invalid={!!errors.academicGroupId}
                  className="h-9 w-full rounded-control border border-(--border-default) bg-gray-0 px-3 text-body text-heading hover:border-gray-300 disabled:cursor-not-allowed disabled:bg-gray-50"
                >
                  <option value="">{loadingGroups ? "Loading..." : "Select"}</option>
                  {Number(form.year) <= 2
                    ? visibleGroups.map((item) => (
                        <option key={item.groupId} value={item.groupId}>
                          {formatAcademicGroupOption(item)}
                        </option>
                      ))
                    : Object.entries(majorGroupsByDepartment).map(([department, departmentGroups]) => (
                        <optgroup key={department} label={department}>
                          {departmentGroups.map((item) => (
                            <option key={item.groupId} value={item.groupId}>
                              {formatAcademicGroupOption(item)}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                </select>
              </Field>
            </div>

            {loadingElectives && (
              <div className="flex items-center gap-2 text-small text-muted">
                <Loader2 size={16} className="animate-spin" />
                Loading elective subjects
              </div>
            )}
            {electiveLoadError && (
              <Alert tone="error" title="Elective unavailable">
                {electiveLoadError}
              </Alert>
            )}
          </div>
        )}

        {currentStep === "electives" && (
          <div className="grid gap-4">
            <div>
              <h2 className="text-h3 font-semibold text-heading">Choose Your Elective Subject</h2>
              <p className="mt-1 text-body text-muted">
                Select the elective subject you are taking this semester.
              </p>
            </div>

            {errors.electives && (
              <Alert tone="error" title="Elective required">
                {errors.electives}
              </Alert>
            )}

            <div className="grid gap-3">
              {electives.map((offering) => {
                const selected = form.selectedElectiveCourseOfferingId === offering.courseOfferingId;
                const schedules = scheduleSummary(offering);
                return (
                  <Card
                    key={offering.courseOfferingId}
                    padding={16}
                    className={selected ? "border-brand-500 bg-brand-50" : undefined}
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <label className="flex min-w-0 flex-1 cursor-pointer gap-3">
                        <input
                          type="radio"
                          name="signup-elective"
                          className="mt-1 size-4 accent-brand-500"
                          checked={selected}
                          onChange={() => selectElective(offering.courseOfferingId)}
                        />
                        <span className="min-w-0">
                          <span className="block text-small font-semibold text-brand-600">
                            {offering.subjectCode}
                          </span>
                          <span className="block text-body font-semibold text-heading">
                            {offering.subjectName}
                          </span>
                          <span className="mt-2 grid gap-1 text-small text-muted">
                            {schedules.length > 0 ? (
                              schedules.map((summary) => <span key={summary}>{summary}</span>)
                            ) : (
                              <span>Schedule to be announced</span>
                            )}
                          </span>
                        </span>
                      </label>
                      <Button
                        type="button"
                        variant={selected ? "primary" : "secondary"}
                        size="sm"
                        iconLeft={selected ? <Check size={14} /> : undefined}
                        onClick={() => selectElective(offering.courseOfferingId)}
                      >
                        {selected ? "Selected" : "Select"}
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {currentStep === "review" && (
          <div className="grid gap-4">
            <ReviewBlock
              title="Account"
              rows={[
                ["Name", formC.fullName],
                ["Email", completing ? signedInEmail : normalizeEmail(form.email)],
                ["Phone", form.phone || "Not provided"],
              ]}
            />
            <ReviewBlock
              title="Academic"
              rows={[
                ["Student number", normalizeStudentNumber(form.studentNumber)],
                ["Academic group", formatAcademicGroup(group)],
              ]}
            />
            {electives.length > 0 && (
              <ReviewBlock
                title="Elective Subject"
                rows={electives
                  .filter((offering) => form.selectedElectiveCourseOfferingId === offering.courseOfferingId)
                  .map((offering) => [
                    offering.subjectCode,
                    `${offering.subjectName} (${offering.semesterName})`,
                  ])}
              />
            )}
          </div>
        )}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          {stepIndex > 0 ? (
            <Button type="button" variant="secondary" iconLeft={<ChevronLeft size={16} />} onClick={back}>
              Back
            </Button>
          ) : (
            <span />
          )}

          {/* Separate keys: if React reused one <button> and flipped it to type="submit" during
              the Continue click, the browser would submit the form and skip the review step. */}
          {currentStep === "review" ? (
            <Button key="submit" type="submit" size="lg" disabled={submitting || loading || loadingGroups}>
              {completing ? (submitting ? "Saving..." : "Finish setup") : submitting ? "Creating..." : "Create account"}
            </Button>
          ) : (
            <Button
              key="next"
              type="button"
              size="lg"
              disabled={loadingGroups || (currentStep === "academic" && loadingElectives)}
              onClick={next}
            >
              <span>Continue</span>
              <ChevronRight size={16} />
            </Button>
          )}
        </div>

        {completing ? (
          <p className="text-center text-small text-muted">
            Not your account?{" "}
            <button type="button" onClick={logout} className="font-medium text-brand-500 hover:underline">
              Sign out
            </button>
          </p>
        ) : (
          <p className="text-center text-small text-muted">
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-brand-500 hover:underline">
              Sign in
            </Link>
          </p>
        )}
      </form>
    </Shell>
  );
}

function ReviewBlock({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <Card padding={16}>
      <div className="mb-3 flex items-center gap-2">
        <div className="text-body font-semibold text-heading">{title}</div>
        <Badge tone="neutral">{rows.length}</Badge>
      </div>
      <dl className="grid gap-2">
        {rows.map(([label, value]) => (
          <div key={label} className="grid gap-1 sm:grid-cols-[140px_minmax(0,1fr)]">
            <dt className="text-small text-muted">{label}</dt>
            <dd className="min-w-0 break-words text-body text-heading">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
      <div className="flex w-[680px] max-w-full flex-col gap-5 rounded-card border border-(--border-default) bg-gray-0 p-6 sm:p-8">
        <Logo className="mb-1" />
        {children}
      </div>
    </div>
  );
}
