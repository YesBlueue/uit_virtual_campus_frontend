"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
import { AttentionCard } from "@/components/admin/attention-card";
import { CampusNowCard } from "@/components/admin/campus-now-card";
import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/stat-card";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { campusNow, roomClashes } from "@/lib/admin-dashboard";
import { getAdminDashboardSummary, type AdminDashboardSummary } from "@/lib/api/admin-dashboard";
import { ApiError } from "@/lib/api/client";
import { getRooms } from "@/lib/api/campus";
import { getAdminReservations } from "@/lib/api/reservations";
import { getSchedules, getSemesters } from "@/lib/api/timetable";
import { useNotifications } from "@/lib/notifications";
import { myanmarTimeInput } from "@/lib/time";
import { findActiveSemester } from "@/lib/timetable";
import type { Reservation } from "@/lib/types/reservations";

/** The current term's timetable and rooms, for the two cards below the counts. */
async function loadCampus() {
  const [rooms, semesters] = await Promise.all([getRooms(), getSemesters()]);
  const semester = findActiveSemester(semesters);
  const schedules = semester ? await getSchedules({ semesterId: semester.semesterId }) : [];
  return { rooms, semester, schedules };
}

export default function AdminDashboardPage() {
  const [summary, setSummary] = useState<AdminDashboardSummary | null>(null);
  const [reservations, setReservations] = useState<Reservation[] | null>(null);
  const [campus, setCampus] = useState<Awaited<ReturnType<typeof loadCampus>> | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { latestNotification } = useNotifications();

  const load = useCallback((isCurrent: () => boolean = () => true) => {
    return Promise.all([getAdminDashboardSummary(), getAdminReservations(), loadCampus()])
      .then(([summaryData, reservationData, campusData]) => {
        if (!isCurrent()) return;
        setSummary(summaryData);
        setReservations(reservationData);
        setCampus(campusData);
        setNow(new Date());
      })
      .catch((err) => {
        if (isCurrent()) setError(adminDashboardErrorMessage(err));
      })
      .finally(() => {
        if (isCurrent()) setLoading(false);
      });
  }, []);

  const retry = () => {
    setLoading(true);
    setError(null);
    load();
  };

  useEffect(() => {
    let mounted = true;
    load(() => mounted);
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, [load]);

  // A new or cancelled request arrived while the dashboard was open.
  useEffect(() => {
    if (latestNotification?.entityType !== "RESERVATION") return;
    let mounted = true;
    Promise.all([getAdminDashboardSummary(), getAdminReservations()])
      .then(([summaryData, reservationData]) => {
        if (!mounted) return;
        setSummary(summaryData);
        setReservations(reservationData);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [latestNotification]);

  const status = useMemo(
    () =>
      campus && reservations && now
        ? campusNow(campus.rooms, campus.schedules, reservations, campus.semester, now)
        : null,
    [campus, reservations, now],
  );
  const clashes = useMemo(() => (campus ? roomClashes(campus.schedules) : null), [campus]);
  const pending = useMemo(
    () =>
      reservations
        ?.filter((r) => r.status === "PENDING")
        .sort((a, b) => a.reservationDate.localeCompare(b.reservationDate) || a.startTime.localeCompare(b.startTime)) ??
      null,
    [reservations],
  );

  const onDecided = (updated: Reservation) => {
    setReservations((all) => all?.map((r) => (r.reservationId === updated.reservationId ? updated : r)) ?? null);
    setSummary((s) => s && { ...s, pendingReservations: Math.max(0, s.pendingReservations - 1) });
  };

  const value = (key: keyof AdminDashboardSummary) => {
    if (loading) return "...";
    return summary?.[key] ?? 0;
  };

  return (
    <div>
      <PageHeader
        breadcrumb={["Admin", "Dashboard"]}
        title="Dashboard"
        description="What is happening on campus and what needs a decision."
      />

      {error && (
        <div className="mb-4">
          <Alert tone="error">
            <div className="flex items-center justify-between gap-3">
              <span>{error}</span>
              <Button size="sm" variant="secondary" iconLeft={<RefreshCw size={16} />} onClick={retry}>
                Retry
              </Button>
            </div>
          </Alert>
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="Users" value={value("totalUsers")} />
        <StatCard icon={GraduationCap} label="Students" value={value("totalStudents")} href="/admin/students" />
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
          value={loading ? "..." : (reservations?.length ?? 0)}
          href="/admin/approvals"
        />
        <StatCard icon={CalendarDays} label="Upcoming events" value={value("upcomingEvents")} href="/admin/events" />
        <StatCard icon={ListChecks} label="Schedules" value={value("totalSchedules")} href="/admin/schedules" />
      </div>

      {(loading || campus) && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <CampusNowCard data={status} time={now ? myanmarTimeInput(now) : ""} />
          <AttentionCard pending={pending} clashes={clashes} onDecided={onDecided} />
        </div>
      )}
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
