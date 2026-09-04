"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MailCheck } from "lucide-react";
import { AuthFlowError, useAuth } from "@/components/auth/auth-provider";
import { Logo } from "@/components/shell/logo";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getAcademicGroups, type AcademicGroup } from "@/lib/api/academic-groups";
import { formatAcademicGroupOption } from "@/lib/academic-groups";
import { getPostLoginPath } from "@/lib/auth/routing";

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
};

type Form = typeof BLANK;
type Errors = Partial<Record<keyof Form, string>>;

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function validate(form: Form, groups: AcademicGroup[]): Errors {
  const errors: Errors = {};
  const email = normalizeEmail(form.email);
  const year = Number(form.year);
  const selectedGroup = groups.find((group) => String(group.groupId) === form.academicGroupId);

  if (!form.fullName.trim()) errors.fullName = "Enter your full name.";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.email = "Enter a valid email address.";
  if (!form.studentNumber.trim()) errors.studentNumber = "Enter your student number.";
  if (!form.year) errors.year = "Choose your academic year.";
  if (!form.academicGroupId) errors.academicGroupId = "Choose your academic group.";
  if (form.password.length < 8) errors.password = "Use at least 8 characters.";
  if (form.confirmPassword !== form.password) errors.confirmPassword = "Passwords do not match.";

  if (selectedGroup && selectedGroup.year !== year) {
    errors.academicGroupId = "Choose an academic group for the selected year.";
  }

  return errors;
}

export default function SignUpPage() {
  const router = useRouter();
  const { signup, loading } = useAuth();
  const [form, setForm] = useState<Form>(BLANK);
  const [groups, setGroups] = useState<AcademicGroup[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(true);
  const [errors, setErrors] = useState<Errors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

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
      return year <= 2 ? group.groupType === "SECTION" : group.groupType === "MAJOR";
    });
  }, [form.year, groups]);

  const majorGroupsByDepartment = useMemo(() => {
    return visibleGroups.reduce<Record<string, AcademicGroup[]>>((acc, group) => {
      const department = group.department ?? "Other";
      acc[department] = [...(acc[department] ?? []), group];
      return acc;
    }, {});
  }, [visibleGroups]);

  const set = (key: keyof Form) => (value: string) => {
    setForm((current) => ({
      ...current,
      [key]: value,
      ...(key === "year" ? { academicGroupId: UNSET } : null),
    }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setSubmitError(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validate(form, groups);
    setErrors(found);
    setSubmitError(null);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      const result = await signup({
        email: normalizeEmail(form.email),
        password: form.password,
        fullName: form.fullName,
        studentNumber: form.studentNumber,
        academicGroupId: Number(form.academicGroupId),
        phone: form.phone || null,
      });
      if (result.status === "confirmation_required") {
        setDone(true);
      } else {
        router.replace(getPostLoginPath(result.user));
      }
    } catch (error) {
      if (error instanceof AuthFlowError && error.code === "SIGNUP_FAILED") {
        setSubmitError("We could not create your account. Please check your details and try again.");
      } else {
        setSubmitError("We could not complete student signup. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="grid size-12 place-items-center rounded-full bg-success-bg text-success">
            <MailCheck size={22} />
          </div>
          <div>
            <h1 className="text-h2 font-semibold text-heading">Account created</h1>
            <p className="mt-2 text-body text-muted">
              Check your email to confirm your account, then sign in to complete registration.
            </p>
          </div>
          <Link href="/login" className={buttonClasses({ size: "lg", fullWidth: true })}>
            Back to sign in
          </Link>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <div>
          <h1 className="text-h2 font-semibold text-heading">Create your account</h1>
          <p className="mt-1 text-body text-muted">Student signup only. Staff roles are assigned separately.</p>
        </div>

        {submitError && (
          <Alert tone="error" title="Signup failed">
            {submitError}
          </Alert>
        )}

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

        <Field label="Phone" htmlFor="su-phone" error={errors.phone}>
          <Input
            id="su-phone"
            type="tel"
            autoComplete="tel"
            value={form.phone}
            onChange={(e) => set("phone")(e.target.value)}
          />
        </Field>

        <Field label="Student number" required htmlFor="su-student-number" error={errors.studentNumber}>
          <Input
            id="su-student-number"
            placeholder="UIT-2022-0431"
            aria-invalid={!!errors.studentNumber}
            value={form.studentNumber}
            onChange={(e) => set("studentNumber")(e.target.value)}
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
                ? visibleGroups.map((group) => (
                    <option key={group.groupId} value={group.groupId}>
                      {formatAcademicGroupOption(group)}
                    </option>
                  ))
                : Object.entries(majorGroupsByDepartment).map(([department, departmentGroups]) => (
                    <optgroup key={department} label={department}>
                      {departmentGroups.map((group) => (
                        <option key={group.groupId} value={group.groupId}>
                          {formatAcademicGroupOption(group)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
            </select>
          </Field>
        </div>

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

        <Button type="submit" size="lg" fullWidth disabled={submitting || loading || loadingGroups}>
          {submitting ? "Creating..." : "Create account"}
        </Button>

        <p className="text-center text-small text-muted">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-brand-500 hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
      <div className="flex w-[520px] max-w-full flex-col gap-5 rounded-card border border-(--border-default) bg-gray-0 p-8">
        <Logo className="mb-1" />
        {children}
      </div>
    </div>
  );
}
