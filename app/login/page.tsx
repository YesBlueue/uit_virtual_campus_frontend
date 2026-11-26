"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { AuthFlowError, useAuth } from "@/components/auth/auth-provider";
import { Logo } from "@/components/shell/logo";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getPostLoginPath } from "@/lib/auth/routing";

export default function LoginPage() {
  const router = useRouter();
  const { user, loading, isAuthenticated, login, bootstrapError, profileMissing } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && isAuthenticated && user) {
      router.replace(getPostLoginPath(user));
    } else if (!loading && profileMissing) {
      router.replace("/signup");
    }
  }, [isAuthenticated, loading, profileMissing, router, user]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const currentUser = await login(email, password);
      router.replace(getPostLoginPath(currentUser));
    } catch (err) {
      if (err instanceof AuthFlowError && err.code === "CAMPUS_PROFILE_MISSING") {
        router.replace("/signup");
        return;
      } else if (err instanceof AuthFlowError && err.code === "SESSION_FAILED") {
        setError("Your session could not be verified. Please sign in again.");
      } else if (err instanceof AuthFlowError && err.code === "INVALID_CREDENTIALS") {
        setError("Invalid email or password.");
      } else {
        setError("We could not sign you in. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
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
        {(error || bootstrapError) && (
          <Alert tone="error" title="Sign in failed">
            {error ?? bootstrapError}
          </Alert>
        )}
        <Field label="Email" htmlFor="login-email">
          <Input
            id="login-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@uit.edu.mm"
            autoComplete="email"
            required
          />
        </Field>
        <Field label="Password" htmlFor="login-pw">
          <Input
            id="login-pw"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            autoComplete="current-password"
            required
          />
        </Field>
        <Button type="submit" size="lg" fullWidth disabled={submitting || loading}>
          {submitting ? "Signing in..." : "Sign in"}
        </Button>
        <p className="text-center text-small text-muted">
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="font-medium text-brand-500 hover:underline">
            Sign up
          </Link>
        </p>
      </form>
    </div>
  );
}
