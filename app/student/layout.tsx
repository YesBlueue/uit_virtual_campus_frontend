import type { ReactNode } from "react";
import { RouteGuard } from "@/components/auth/route-guard";
import { StudentShell } from "@/components/shell/student-shell";

export default function StudentLayout({ children }: { children: ReactNode }) {
  return (
    <RouteGuard allowedRoles={["STUDENT", "CLUB_LEADER"]} allowGuest>
      <StudentShell>{children}</StudentShell>
    </RouteGuard>
  );
}
