import type { ReactNode } from "react";
import { RouteGuard } from "@/components/auth/route-guard";
import { AdminShell } from "@/components/shell/admin-shell";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RouteGuard allowedRoles={["ADMIN"]}>
      <AdminShell>{children}</AdminShell>
    </RouteGuard>
  );
}
