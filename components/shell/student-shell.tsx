"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Download, LogIn, LogOut, UserPlus } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { useInstallApp } from "@/components/pwa/install";
import { Topbar } from "./topbar";
import { Sidebar } from "./sidebar";
import { ProfileMenu } from "./profile-menu";
import { NotificationMenu } from "./notification-menu";
import { STUDENT_NAV } from "./nav-config";
import { SearchAutocomplete } from "@/components/search-autocomplete";
import { GuestLockedPage, isGuestPage } from "@/components/guest/guest-access";
import { getMyClubs } from "@/lib/api/clubs";
import { formatAcademicGroup } from "@/lib/academic-groups";
import { FOCUS_ROOM_EVENT, FOCUS_ROOM_PARAM } from "@/lib/campus-map";
import { NotificationsProvider, useNotifications } from "@/lib/notifications";
import { MessagesProvider, useMessages } from "@/lib/messages";
import type { MyClub } from "@/lib/types/clubs";

export function StudentShell({ children }: { children: ReactNode }) {
  return (
    <NotificationsProvider>
      <MessagesProvider>
        <StudentShellContent>{children}</StudentShellContent>
      </MessagesProvider>
    </NotificationsProvider>
  );
}

function StudentShellContent({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout, isGuest } = useAuth();
  const [menu, setMenu] = useState<"profile" | "notifications" | null>(null);
  const toggle = (m: "profile" | "notifications") => setMenu((cur) => (cur === m ? null : m));
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const closeMobileNav = useCallback(() => setMobileNavOpen(false), []);
  const [managedClubs, setManagedClubs] = useState<MyClub[]>([]);
  const notifications = useNotifications();
  const messages = useMessages();

  const fullBleed = pathname === "/student/messages";
  const initials = isGuest ? "G" : getInitials(user?.fullName ?? user?.email ?? "UIT User");
  const roleLabel = user?.roles.includes("CLUB_LEADER") ? "Club Leader" : "Student";
  const profileLabel = user?.studentProfile
    ? `${roleLabel} - ${formatAcademicGroup(user.studentProfile.academicGroup)}`
    : roleLabel;

  useEffect(() => {
    if (isGuest) return;
    let mounted = true;

    getMyClubs()
      .then((clubs) => {
        if (!mounted) return;
        setManagedClubs(clubs.filter((club) => club.leader));
      })
      .catch(() => {
        if (!mounted) return;
        setManagedClubs([]);
      });

    return () => {
      mounted = false;
    };
  }, [isGuest]);

  const navGroups = useMemo(
    () =>
      isGuest
        ? // Guests see the same menu, minus Messages; Reservations and Students show blurred samples.
          STUDENT_NAV.filter((group) => group.section !== "My Club").map((group) => ({
            ...group,
            items: group.items.filter((item) => item.href !== "/student/messages"),
          }))
        : STUDENT_NAV.filter((group) => group.section !== "My Club" || managedClubs.length > 0).map((group) =>
        group.section === "My Club" && managedClubs[0]
          ? {
              ...group,
              items: group.items.map((item) => ({ ...item, label: managedClubs[0].clubName })),
            }
          : group,
      ),
    [isGuest, managedClubs],
  );

  // "Install app" appears only where this browser can install it and it isn't installed yet.
  const installApp = useInstallApp();
  const installAction = installApp.mode ? [{ icon: Download, label: "Install app", onClick: installApp.install }] : [];

  return (
    <div className="relative flex h-dvh flex-col bg-gray-0">
      {installApp.iosHelp}
      <Topbar
        userInitials={initials}
        userImage={user?.profileImage}
        notifications={notifications.unreadCount}
        messages={isGuest ? 0 : messages.totalUnreadCount}
        collapsed={collapsed}
        onMessages={isGuest ? undefined : () => router.push("/student/messages")}
        onNotifications={isGuest ? undefined : () => toggle("notifications")}
        onProfile={() => toggle("profile")}
        onMenu={() => setMobileNavOpen(true)}
        search={
          <SearchAutocomplete
            onSelect={(room) => {
              // Opens the room on the map, gliding to it (see app/student/map/page.tsx).
              if (pathname === "/student/map") {
                window.dispatchEvent(new CustomEvent(FOCUS_ROOM_EVENT, { detail: room }));
              } else {
                router.push(`/student/map?${FOCUS_ROOM_PARAM}=${room.roomId}`);
              }
            }}
          />
        }
      />
      {menu === "notifications" && (
        <NotificationMenu
          items={notifications.items}
          role="student"
          onMarkRead={notifications.markRead}
          onMarkAllRead={notifications.markAllRead}
          onClose={() => setMenu(null)}
        />
      )}
      {menu === "profile" && isGuest && (
        <ProfileMenu
          name="Guest"
          role="Browsing without an account"
          onClose={() => setMenu(null)}
          actions={[
            { icon: LogIn, label: "Sign in", onClick: () => router.push("/login") },
            { icon: UserPlus, label: "Sign up", onClick: () => router.push("/signup") },
            ...installAction,
          ]}
        />
      )}
      {menu === "profile" && !isGuest && (
        <ProfileMenu
          name={user?.fullName ?? user?.email ?? "UIT User"}
          role={profileLabel}
          profileHref="/student/profile"
          onClose={() => setMenu(null)}
          actions={[...installAction, { icon: LogOut, label: "Log out", onClick: logout }]}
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
            {isGuest && !isGuestPage(pathname) ? <GuestLockedPage pathname={pathname} /> : children}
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
