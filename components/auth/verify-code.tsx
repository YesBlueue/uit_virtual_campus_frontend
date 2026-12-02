"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { CurrentUser } from "@/lib/api/me";

const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;

/** "Enter the code we emailed you" step, shown after sign-up or when signing in unverified. */
export function VerifyCode({
  email,
  codeSent,
  onVerified,
  onBack,
}: {
  email: string;
  /** A code was just emailed, so "resend" starts on its countdown. */
  codeSent: boolean;
  /** user is null when the email is verified but the student details are still missing. */
  onVerified: (user: CurrentUser | null) => void;
  onBack: () => void;
}) {
  const { verifyEmailCode, resendEmailCode } = useAuth();
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(codeSent ? RESEND_SECONDS : 0);
  const [sent, setSent] = useState(codeSent);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (verifying) return;
    if (code.length !== CODE_LENGTH) {
      setError(`Enter all ${CODE_LENGTH} digits.`);
      return;
    }
    setVerifying(true);
    setError(null);
    setNotice(null);
    try {
      onVerified(await verifyEmailCode(email, code));
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not check the code. Please try again.");
      setVerifying(false);
    }
  };

  const resend = async () => {
    setSending(true);
    setError(null);
    setNotice(null);
    try {
      await resendEmailCode(email);
      setCode("");
      setSent(true);
      setCooldown(RESEND_SECONDS);
      setNotice("Code sent. Only the newest code works.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not send the code. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="grid size-12 place-items-center rounded-full bg-brand-50 text-brand-500">
          <MailCheck size={22} />
        </div>
        <div>
          <h1 className="text-h2 font-semibold text-heading">Verify your email</h1>
          <p className="mt-2 text-body text-muted">
            {sent ? `Enter the ${CODE_LENGTH}-digit code we sent to ` : "Send a code to "}
            <span className="font-medium break-all text-heading">{email}</span>
            {sent ? ". Check your spam folder too." : " to finish setting up your account."}
          </p>
        </div>
      </div>
      {error && (
        <Alert tone="error" title="Not verified yet">
          {error}
        </Alert>
      )}
      {notice && <Alert tone="info">{notice}</Alert>}
      <Field label="Code" htmlFor="verify-code">
        <Input
          id="verify-code"
          className="h-12 text-center text-h2 font-semibold tracking-[0.4em]"
          inputMode="numeric"
          autoComplete="one-time-code"
          value={code}
          onChange={(e) => {
            setCode(e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH));
            setError(null);
          }}
        />
      </Field>
      <Button
        type="submit"
        size="lg"
        fullWidth
        disabled={verifying}
        iconLeft={verifying ? <Loader2 size={16} className="animate-spin" /> : undefined}
      >
        {verifying ? "Verifying…" : "Verify email"}
      </Button>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" size="sm" variant="ghost" onClick={onBack} disabled={verifying}>
          Use a different email
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={resend} disabled={sending || verifying || cooldown > 0}>
          {sending ? "Sending…" : cooldown > 0 ? `Resend in ${cooldown}s` : sent ? "Resend code" : "Send code"}
        </Button>
      </div>
    </form>
  );
}
