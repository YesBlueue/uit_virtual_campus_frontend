"use client";

import { apiFetch } from "@/lib/api/client";

export interface AdminDashboardSummary {
  totalUsers: number;
  totalStudents: number;
  totalRooms: number;
  pendingReservations: number;
  totalClubs: number;
  upcomingEvents: number;
  totalSchedules: number;
}

export function getAdminDashboardSummary(): Promise<AdminDashboardSummary> {
  return apiFetch<AdminDashboardSummary>("/api/admin/dashboard", { method: "GET" });
}
