"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { Logo } from "@/components/shell/logo";
import { Button, buttonClasses } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { PROGRAMMES, SECTIONS, YEARS } from "@/lib/data";

/** Stands in for "nothing chosen yet" so a student is never silently filed into CS-3A. */
const UNSET = "Select…";

const BLANK = {
  name: "",
  email: "",
  studentId: "",
  section: UNSET,
  year: UNSET,
  programme: UNSET,
  password: "",
  confirm: "",
};

type Form = typeof BLANK;
type Errors = Partial<Record<keyof Form, string>>;

function validate(f: Form): Errors {
  const e: Errors = {};
  if (!f.name.trim()) e.name = "Enter your full name.";
  // Institutional address only — the registrar matches it against their records.
  if (!/^[^@\s]+@uit\.edu\.mm$/i.test(f.email.trim()))
    e.email = "Use your university email, ending in @uit.edu.mm.";
  if (!f.studentId.trim()) e.studentId = "Enter the ID on your matriculation card.";
  // Required at sign-up even though the profile stores them as nullable: an
  // existing student always knows these, and it saves the registrar chasing them.
  if (f.section === UNSET) e.section = "Choose your section.";
  if (f.year === UNSET) e.year = "Choose your year.";
  if (f.programme === UNSET) e.programme = "Choose your programme.";
  if (f.password.length < 8) e.password = "Use at least 8 characters.";
  if (f.confirm !== f.password) e.confirm = "Passwords do not match.";
  return e;
}

export default function SignUpPage() {
  const [form, setForm] = useState<Form>(BLANK);
  const [errors, setErrors] = useState<Errors>({});
  const [done, setDone] = useState(false);

  const set = (key: keyof Form) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    // Clear the error as soon as the field is touched; re-checked on submit.
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length === 0) setDone(true);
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
              Your details have gone to the registrar&apos;s office. The account activates once
              your Student ID has been verified — usually within one working day.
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
          <p className="mt-1 text-body text-muted">
            For students. Staff accounts are issued by the registrar&apos;s office.
          </p>
        </div>

        <Field label="Full name" required htmlFor="su-name" error={errors.name}>
          <Input
            id="su-name"
            autoComplete="name"
            aria-invalid={!!errors.name}
            value={form.name}
            onChange={(e) => set("name")(e.target.value)}
          />
        </Field>

        <Field label="University email" required htmlFor="su-email" error={errors.email}>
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

        <Field label="Student ID" required htmlFor="su-id" error={errors.studentId}>
          <Input
            id="su-id"
            placeholder="UIT-2022-0431"
            aria-invalid={!!errors.studentId}
            value={form.studentId}
            onChange={(e) => set("studentId")(e.target.value)}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Section" required htmlFor="su-section" error={errors.section}>
            <Select
              id="su-section"
              options={[UNSET, ...SECTIONS]}
              value={form.section}
              onChange={(e) => set("section")(e.target.value)}
            />
          </Field>
          <Field label="Year" required htmlFor="su-year" error={errors.year}>
            <Select
              id="su-year"
              options={[UNSET, ...YEARS]}
              value={form.year}
              onChange={(e) => set("year")(e.target.value)}
            />
          </Field>
        </div>

        <Field label="Programme" required htmlFor="su-programme" error={errors.programme}>
          <Select
            id="su-programme"
            options={[UNSET, ...PROGRAMMES]}
            value={form.programme}
            onChange={(e) => set("programme")(e.target.value)}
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

        <Field label="Confirm password" required htmlFor="su-confirm" error={errors.confirm}>
          <Input
            id="su-confirm"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!errors.confirm}
            value={form.confirm}
            onChange={(e) => set("confirm")(e.target.value)}
          />
        </Field>

        <Button type="submit" size="lg" fullWidth>
          Create account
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
      <div className="flex w-[460px] max-w-full flex-col gap-5 rounded-card border border-(--border-default) bg-gray-0 p-8">
        <Logo className="mb-1" />
        {children}
      </div>
    </div>
  );
}
