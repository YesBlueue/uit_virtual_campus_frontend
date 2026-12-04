"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { LogOut, Search } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Topbar } from "./topbar";
import { Sidebar } from "./sidebar";
import { ProfileMenu } from "./profile-menu";
import { NotificationMenu } from "./notification-menu";
import { ADMIN_NAV } from "./nav-config";
import { Input } from "@/components/ui/input";
import { NotificationsProvider, useNotifications } from "@/lib/notifications";
import { getAdminReservations } from "@/lib/api/reservations";

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <NotificationsProvider>
      <AdminShellContent>{children}</AdminShellContent>
    </NotificationsProvider>
  );
}

function AdminShellContent({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [menu, setMenu] = useState<"profile" | "notifications" | null>(null);
  const toggle = (m: "profile" | "notifications") => setMenu((cur) => (cur === m ? null : m));
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const closeMobileNav = useCallback(() => setMobileNavOpen(false), []);
  const notifications = useNotifications();
  const [pendingReservationCount, setPendingReservationCount] = useState<number | null>(null);

  const fullBleed = pathname === "/admin/messages";
  const initials = getInitials(user?.fullName ?? user?.email ?? "UIT User");

  const loadPendingReservationCount = useCallback(() => {
    getAdminReservations({ status: "PENDING" })
      .then((reservations) => setPendingReservationCount(reservations.length))
      .catch(() => setPendingReservationCount(null));
  }, []);

  useEffect(() => {
    Promise.resolve().then(() => loadPendingReservationCount());
  }, [loadPendingReservationCount]);

  useEffect(() => {
    const onReservationsChanged = () => loadPendingReservationCount();
    window.addEventListener("admin-reservations-changed", onReservationsChanged);
    return () => window.removeEventListener("admin-reservations-changed", onReservationsChanged);
  }, [loadPendingReservationCount]);

  useEffect(() => {
    const notification = notifications.latestNotification;
    if (!notification || notification.entityType !== "RESERVATION") return;
    if (notification.type !== "RESERVATION_SUBMITTED" && notification.type !== "RESERVATION_CANCELLED") return;

    Promise.resolve().then(() => loadPendingReservationCount());
  }, [loadPendingReservationCount, notifications.latestNotification]);

  const navGroups = useMemo(
    () =>
      ADMIN_NAV.map((group) =>
        group.section === "Requests"
          ? {
              ...group,
              items: group.items.map((item) =>
                item.href === "/admin/approvals" && pendingReservationCount
                  ? { ...item, badge: pendingReservationCount }
                  : { ...item, badge: undefined },
              ),
            }
          : group,
      ),
    [pendingReservationCount],
  );

  return (
    <div className="relative flex h-screen flex-col bg-gray-0">
      <Topbar
        userInitials={initials}
        userImage={user?.profileImage}
        notifications={notifications.unreadCount}
        collapsed={collapsed}
        onNotifications={() => toggle("notifications")}
        onProfile={() => toggle("profile")}
        onMenu={() => setMobileNavOpen(true)}
        search={<Input icon={<Search size={16} />} placeholder="Search users, rooms or requests" />}
      />
      {menu === "notifications" && (
        <NotificationMenu
          items={notifications.items}
          role="admin"
          onMarkRead={notifications.markRead}
          onMarkAllRead={notifications.markAllRead}
          onClose={() => setMenu(null)}
        />
      )}
      {menu === "profile" && (
        <ProfileMenu
          name={user?.fullName ?? user?.email ?? "UIT User"}
          role="Administrator"
          profileHref="/admin/profile"
          onClose={() => setMenu(null)}
          actions={[{ icon: LogOut, label: "Log out", onClick: logout }]}
        />
      )}
      <div className="flex min-h-0 flex-1">
        <Sidebar
          groups={navGroups}
          collapsed={collapsed}
          onToggle={() => setCollapsed((v) => !v)}
          mobileOpen={mobileNavOpen}
          onMobileClose={closeMobileNav}
        />
        <main className={`min-w-0 flex-1 ${fullBleed ? "overflow-hidden" : "overflow-auto"}`}>
          <div className={fullBleed ? "h-full" : "mx-auto max-w-(--content-max) p-4 md:p-6"}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

function getInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "U"
  );
}
