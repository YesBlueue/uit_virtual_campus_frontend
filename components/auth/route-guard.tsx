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
  children,
}: {
  allowedRoles: AppRole[];
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading, isAuthenticated, bootstrapError, logout } = useAuth();
  const allowed = hasAnyAppRole(user, allowedRoles);

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [isAuthenticated, loading, pathname, router]);

  if (loading) {
    return <AppLoading />;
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
