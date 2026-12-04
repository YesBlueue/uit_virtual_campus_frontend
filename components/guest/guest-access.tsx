"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** Pages a guest can browse. Everything else under /student shows a sign-in screen. */
const GUEST_PAGES = ["/student/dashboard", "/student/map", "/student/timetable", "/student/events", "/student/clubs"];

export function isGuestPage(pathname: string): boolean {
  return GUEST_PAGES.some((page) => pathname === page || pathname.startsWith(`${page}/`));
}

/** Shown on locked pages; reservations and the student list explain what an account unlocks. */
const LOCKED_REASONS: Record<string, string> = {
  "/student/reservations": "Sign in with your UIT account to book a room.",
  "/student/students": "Sign in with your UIT account to see students.",
};

const linkButton =
  "inline-flex h-9 items-center justify-center rounded-control px-4 text-body font-medium transition-colors";

function AccountLinks({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center justify-center gap-2", className)}>
      <Link href="/signup" className={cn(linkButton, "bg-brand-500 text-white hover:bg-brand-600")}>
        Sign up
      </Link>
      <Link
        href="/login"
        className={cn(linkButton, "border border-(--border-default) bg-gray-0 text-heading hover:bg-gray-50")}
      >
        Sign in
      </Link>
    </div>
  );
}

export function GuestBanner() {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-card border border-brand-200 bg-brand-50 px-4 py-2.5 text-small text-brand-900">
      <span>
        You&apos;re browsing as a guest. Sign in with your UIT account to book rooms, join clubs and see your classes.
      </span>
      <span className="flex gap-3 font-medium">
        <Link href="/login" className="text-brand-700 hover:underline">
          Sign in
        </Link>
        <Link href="/signup" className="text-brand-700 hover:underline">
          Sign up
        </Link>
      </span>
    </div>
  );
}

export function GuestLockedPage({ pathname }: { pathname: string }) {
  const reason = LOCKED_REASONS[pathname] ?? "This page needs a UIT account.";
  return (
    <Card className="mx-auto mt-8 max-w-md text-center">
      <span className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-brand-50 text-brand-600">
        <Lock size={22} />
      </span>
      <h1 className="text-h3 font-semibold text-heading">Sign in to continue</h1>
      <p className="mt-1 mb-5 text-body text-muted">{reason}</p>
      <AccountLinks />
    </Card>
  );
}

/**
 * Blurs sample content and asks the guest to sign up. The children must be made-up
 * placeholder content: anything rendered here is still in the page, just blurred.
 */
export function GuestBlur({
  message,
  compact = false,
  className,
  children,
}: {
  message: string;
  /** For short cards: the prompt sits on the blur without its own box. */
  compact?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("relative", className)}>
      <div aria-hidden inert className="pointer-events-none h-full blur-[5px] select-none">
        {children}
      </div>
      <div className="absolute inset-0 grid place-items-center rounded-card bg-gray-0/50 p-4">
        {compact ? (
          <div className="text-center">
            <p className="mb-3 flex items-center justify-center gap-1.5 text-body font-medium text-heading">
              <Lock size={16} className="text-brand-600" />
              {message}
            </p>
            <AccountLinks />
          </div>
        ) : (
          <div className="max-w-xs rounded-card border border-(--border-default) bg-gray-0 p-5 text-center shadow-sm">
            <Lock size={18} className="mx-auto mb-2 text-brand-600" />
            <p className="mb-4 text-body font-medium text-heading">{message}</p>
            <AccountLinks />
          </div>
        )}
      </div>
    </div>
  );
}
