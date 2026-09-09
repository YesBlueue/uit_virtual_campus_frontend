"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  DoorOpen,
  GraduationCap,
  ListChecks,
  RefreshCw,
  School,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/stat-card";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { getAdminDashboardSummary, type AdminDashboardSummary } from "@/lib/api/admin-dashboard";
import { ApiError } from "@/lib/api/client";
import { getAdminReservations } from "@/lib/api/reservations";

const quickLinks = [
  { href: "/admin/approvals", label: "Reservations", icon: ClipboardCheck },
  { href: "/admin/clubs", label: "Clubs", icon: Users },
  { href: "/admin/events", label: "Events", icon: CalendarDays },
  { href: "/admin/schedules", label: "Timetable", icon: ListChecks },
];

export default function AdminDashboardPage() {
  const [summary, setSummary] = useState<AdminDashboardSummary | null>(null);
  const [totalReservations, setTotalReservations] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = () => {
    setLoading(true);
    setError(null);
    Promise.all([getAdminDashboardSummary(), getAdminReservations()])
      .then(([summaryData, reservations]) => {
        setSummary(summaryData);
        setTotalReservations(reservations.length);
      })
      .catch((err) => {
        setSummary(null);
        setTotalReservations(null);
        setError(adminDashboardErrorMessage(err));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let mounted = true;

    Promise.all([getAdminDashboardSummary(), getAdminReservations()])
      .then(([summaryData, reservations]) => {
        if (!mounted) return;
        setSummary(summaryData);
        setTotalReservations(reservations.length);
      })
      .catch((err) => {
        if (!mounted) return;
        setSummary(null);
        setTotalReservations(null);
        setError(adminDashboardErrorMessage(err));
      })
      .finally(() => {
        if (!mounted) return;
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const value = (key: keyof AdminDashboardSummary) => {
    if (loading) return "...";
    return summary?.[key] ?? 0;
  };

  return (
    <div>
      <PageHeader
        breadcrumb={["Admin", "Dashboard"]}
        title="Dashboard"
        description="Live campus operations summary from the backend."
      />

      {error && (
        <div className="mb-4">
          <Alert tone="error">
            <div className="flex items-center justify-between gap-3">
              <span>{error}</span>
              <Button size="sm" variant="secondary" iconLeft={<RefreshCw size={16} />} onClick={loadSummary}>
                Retry
              </Button>
            </div>
          </Alert>
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="Users" value={value("totalUsers")} />
        <StatCard icon={GraduationCap} label="Students" value={value("totalStudents")} />
        <StatCard icon={DoorOpen} label="Rooms" value={value("totalRooms")} />
        <StatCard icon={School} label="Clubs" value={value("totalClubs")} href="/admin/clubs" />
        <StatCard
          icon={ClipboardCheck}
          label="Pending reservations"
          value={value("pendingReservations")}
          href="/admin/approvals"
        />
        <StatCard
          icon={ClipboardList}
          label="Total reservations"
          value={loading ? "..." : (totalReservations ?? 0)}
          href="/admin/approvals"
        />
        <StatCard icon={CalendarDays} label="Upcoming events" value={value("upcomingEvents")} href="/admin/events" />
        <StatCard icon={ListChecks} label="Schedules" value={value("totalSchedules")} href="/admin/schedules" />
      </div>

      <Card>
        <CardHeader title="Quick links" subtitle="Common admin workspaces." />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {quickLinks.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-2 rounded-card border border-(--border-default) px-3 py-2 text-body text-heading hover:border-brand-300 hover:bg-gray-50"
            >
              <Icon size={16} className="shrink-0 text-icon-muted" />
              <span className="truncate">{label}</span>
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}

function adminDashboardErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Your session has expired. Please sign in again.";
    if (error.status === 403) return "You are not authorized to view the admin dashboard.";
  }
  return "We could not load the admin dashboard summary.";
}
