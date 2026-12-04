"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { AppLoading } from "@/components/ui/app-loading";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth/auth-provider";
import type { AppRole } from "@/lib/api/me";
import { hasAnyAppRole } from "@/lib/auth/routing";

export function RouteGuard({
  allowedRoles,
  allowGuest = false,
  children,
}: {
  allowedRoles: AppRole[];
  /** Let "Use as Guest" visitors in; each page decides what they can see. */
  allowGuest?: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading, isAuthenticated, isGuest, bootstrapError, logout } = useAuth();
  const allowed = hasAnyAppRole(user, allowedRoles);
  const guestAllowed = allowGuest && isGuest;

  useEffect(() => {
    if (!loading && !isAuthenticated && !guestAllowed) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [guestAllowed, isAuthenticated, loading, pathname, router]);

  if (loading) {
    return <AppLoading />;
  }

  if (!isAuthenticated && guestAllowed) {
    return children;
  }

  if (!isAuthenticated) {
    return <AppLoading label="Redirecting to sign in…" />;
  }

  if (!allowed) {
    return (
      <div className="grid min-h-screen place-items-center bg-gray-50 p-6">
        <div className="w-[420px] max-w-full">
          <Alert tone="error" title="Access denied">
            {bootstrapError ?? "Your account does not have access to this area."}
          </Alert>
          <Button type="button" className="mt-4" onClick={logout}>
            Sign out
          </Button>
        </div>
      </div>
    );
  }

  return children;
}
