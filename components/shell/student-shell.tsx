"use client";

import { useState, type ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";
import { LogOut, Shield, Users } from "lucide-react";
import { Topbar } from "./topbar";
import { Sidebar } from "./sidebar";
import { ProfileMenu } from "./profile-menu";
import { STUDENT_NAV, LEADER_NAV } from "./nav-config";
import { SearchAutocomplete } from "@/components/search-autocomplete";
import { rooms } from "@/lib/data";

export function StudentShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  // Prototype-only toggle. In production this comes from the user's
  // role/membership record, not client state.
  const [isLeader, setIsLeader] = useState(false);

  // Messages is a two-pane list+thread layout, so it renders full-bleed.
  const fullBleed = pathname === "/student/messages";

  return (
    <div className="relative flex h-screen flex-col bg-gray-0">
      <Topbar
        userInitials="TN"
        notifications={3}
        messages={2}
        onMessages={() => router.push("/student/messages")}
        onProfile={() => setMenuOpen((v) => !v)}
        search={<SearchAutocomplete results={rooms} onSelect={() => router.push("/student/map")} />}
      />
      {menuOpen && (
        <ProfileMenu
          name="Thet Naing"
          role={isLeader ? "Club Leader · CS-3A" : "Student · CS-3A"}
          onClose={() => setMenuOpen(false)}
          actions={[
            {
              icon: Shield,
              label: isLeader ? "Switch to student view" : "Switch to club-leader view",
              onClick: () => {
                setIsLeader((v) => !v);
                router.push("/student/dashboard");
              },
            },
            { icon: Users, label: "Switch to admin console", onClick: () => router.push("/admin/approvals") },
            { icon: LogOut, label: "Log out", onClick: () => router.push("/login") },
          ]}
        />
      )}
      <div className="flex min-h-0 flex-1">
        <Sidebar items={isLeader ? LEADER_NAV : STUDENT_NAV} />
        <main className={`min-w-0 flex-1 ${fullBleed ? "overflow-hidden" : "overflow-auto"}`}>
          <div
            className={`mx-auto max-w-(--content-max) ${fullBleed ? "h-full" : "p-6"}`}
          >
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
