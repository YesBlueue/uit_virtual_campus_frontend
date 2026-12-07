"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { AuthFlowError, useAuth } from "@/components/auth/auth-provider";
import { VerifyCode } from "@/components/auth/verify-code";
import { InstallAppButton } from "@/components/pwa/install";
import { Logo } from "@/components/shell/logo";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getPostLoginPath } from "@/lib/auth/routing";
import { hasSavedSession } from "@/lib/auth/supabase";

const noSubscribe = () => () => {};

export default function LoginPage() {
  const router = useRouter();
  const { user, loading, isAuthenticated, login, bootstrapError, profileMissing, enterGuestMode } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Right password, but the email was never verified: ask for a code instead.
  const [verifyingEmail, setVerifyingEmail] = useState<string | null>(null);
  const busy = submitting || loading;
  // The free-tier backend sleeps when idle and can take up to a minute to wake,
  // so explain a long wait instead of leaving a silently greyed-out button.
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [busy]);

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
      } else if (err instanceof AuthFlowError && err.code === "EMAIL_NOT_CONFIRMED") {
        setVerifyingEmail(email);
      } else if (err instanceof AuthFlowError && err.code === "SESSION_FAILED") {
        setError("Your session could not be verified. Please sign in again.");
      } else if (err instanceof AuthFlowError && err.code === "INVALID_CREDENTIALS") {
        setError("Invalid email or password.");
      } else if (err instanceof AuthFlowError && err.code === "NETWORK_OR_SERVER") {
        setError("We couldn't reach the sign-in service. Check your internet connection (try Wi-Fi or mobile data instead) and sign in again.");
      } else {
        setError("We could not sign you in. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Already signed in on this device: the app opens here, and while the sleeping
  // backend wakes up the form looked like a sign-out. Show that we're signing in.
  const savedSession = useSyncExternalStore(noSubscribe, hasSavedSession, () => false);
  if (loading && savedSession && !submitting && !verifyingEmail) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
        <div
          role="status"
          className="flex w-[400px] max-w-full flex-col items-center gap-4 rounded-card border border-(--border-default) bg-gray-0 p-8 text-center"
        >
          <Logo />
          <Loader2 size={24} className="animate-spin text-brand-500" />
          <p className="text-body font-medium text-heading">Signing you in…</p>
          {slow && <p className="text-small text-muted">The server is waking up. This can take up to a minute.</p>}
        </div>
      </div>
    );
  }

  if (verifyingEmail) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
        <div className="flex w-[400px] max-w-full flex-col gap-5 rounded-card border border-(--border-default) bg-gray-0 p-8">
          <Logo className="mb-1" />
          <VerifyCode
            email={verifyingEmail}
            codeSent={false}
            onVerified={(verified) => router.replace(verified ? getPostLoginPath(verified) : "/signup")}
            onBack={() => setVerifyingEmail(null)}
          />
        </div>
      </div>
    );
  }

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
        <div className="flex flex-col gap-2">
          <Button
            type="submit"
            size="lg"
            fullWidth
            disabled={busy}
            iconLeft={busy ? <Loader2 size={16} className="animate-spin" /> : undefined}
          >
            {submitting ? "Signing in…" : loading ? "Connecting to server…" : "Sign in"}
          </Button>
          {slow && (
            <p role="status" className="text-center text-small text-muted sm:whitespace-nowrap">
              The server is waking up. This can take up to a minute.
            </p>
          )}
        </div>
        <div className="flex items-center gap-3 text-small text-muted">
          <span className="h-px flex-1 bg-(--border-default)" />
          or
          <span className="h-px flex-1 bg-(--border-default)" />
        </div>
        <Button
          type="button"
          size="lg"
          variant="secondary"
          fullWidth
          disabled={busy}
          onClick={() => {
            enterGuestMode();
            router.push("/student/dashboard");
          }}
        >
          Use as Guest
        </Button>
        <p className="text-center text-small text-muted">
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="font-medium text-brand-500 hover:underline">
            Sign up
          </Link>
        </p>
        <InstallAppButton />
      </form>
    </div>
  );
}
