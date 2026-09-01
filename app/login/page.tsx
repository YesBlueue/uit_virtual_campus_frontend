"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Logo } from "@/components/shell/logo";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Tabs } from "@/components/ui/tabs";

const PERSONA = {
  student: { email: "thet.naing@uit.edu.mm", href: "/student/dashboard" },
  admin: { email: "nwe.ni@uit.edu.mm", href: "/admin/approvals" },
} as const;

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<keyof typeof PERSONA>("student");
  const [email, setEmail] = useState<string>(PERSONA.student.email);

  const selectRole = (r: string) => {
    const next = r as keyof typeof PERSONA;
    setRole(next);
    setEmail(PERSONA[next].email);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    router.push(PERSONA[role].href);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
      <form
        onSubmit={submit}
        className="flex w-[400px] max-w-full flex-col gap-5 rounded-card border border-(--border-default) bg-gray-0 p-8"
      >
        <Logo className="mb-1" />
        <div>
          <h1 className="text-h2 font-semibold text-heading">Sign in</h1>
          <p className="mt-1 text-body text-muted">Use your UIT account to continue.</p>
        </div>
        <Tabs
          activeId={role}
          onSelect={selectRole}
          tabs={[
            { id: "student", label: "Student" },
            { id: "admin", label: "Administrator" },
          ]}
        />
        <Field label="Email" htmlFor="login-email">
          <Input
            id="login-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@uit.edu.mm"
          />
        </Field>
        <Field label="Password" htmlFor="login-pw">
          <Input id="login-pw" type="password" defaultValue="password" placeholder="Password" />
        </Field>
        <Button type="submit" size="lg" fullWidth>
          Sign in
        </Button>
        {/* Students only — staff accounts come from the registrar. */}
        <p className="text-center text-small text-muted">
          New student?{" "}
          <Link href="/signup" className="font-medium text-brand-500 hover:underline">
            Create an account
          </Link>
        </p>
      </form>
    </div>
  );
}
