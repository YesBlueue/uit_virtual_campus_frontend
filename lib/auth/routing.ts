import type { AppRole, CurrentUser } from "@/lib/api/me";

export const STUDENT_APP_ROLES: AppRole[] = ["STUDENT", "CLUB_LEADER"];

export function hasAppRole(user: CurrentUser | null, role: AppRole): boolean {
  return user?.roles.includes(role) ?? false;
}

export function hasAnyAppRole(user: CurrentUser | null, roles: AppRole[]): boolean {
  return roles.some((role) => hasAppRole(user, role));
}

export function getPostLoginPath(user: CurrentUser): string {
  if (hasAppRole(user, "ADMIN")) return "/admin/dashboard";
  if (hasAnyAppRole(user, STUDENT_APP_ROLES)) return "/student/dashboard";
  return "/login";
}
