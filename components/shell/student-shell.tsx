"use client";

import { useState, type ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { Topbar } from "./topbar";
import { Sidebar } from "./sidebar";
import { ProfileMenu } from "./profile-menu";
import { STUDENT_NAV } from "./nav-config";
import { SearchAutocomplete } from "@/components/search-autocomplete";
import { rooms } from "@/lib/data";

export function StudentShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  // Owned here so the topbar's teal corner block matches the rail's width.
  const [collapsed, setCollapsed] = useState(false);

  // Messages is a two-pane list+thread layout, so it renders full-bleed.
  const fullBleed = pathname === "/student/messages";

  return (
    <div className="relative flex h-screen flex-col bg-gray-0">
      <Topbar
        userInitials="TN"
        notifications={3}
        messages={2}
        collapsed={collapsed}
        onMessages={() => router.push("/student/messages")}
        onProfile={() => setMenuOpen((v) => !v)}
        search={<SearchAutocomplete results={rooms} onSelect={() => router.push("/student/map")} />}
      />
      {menuOpen && (
        <ProfileMenu
          name="Thet Naing"
          role="Club Leader · CS-3A"
          onClose={() => setMenuOpen(false)}
          actions={[{ icon: LogOut, label: "Log out", onClick: () => router.push("/login") }]}
        />
      )}
      <div className="flex min-h-0 flex-1">
        <Sidebar
          groups={STUDENT_NAV}
          collapsed={collapsed}
          onToggle={() => setCollapsed((v) => !v)}
        />
        <main className={`min-w-0 flex-1 ${fullBleed ? "overflow-hidden" : "overflow-auto"}`}>
          <div className={fullBleed ? "h-full" : "mx-auto max-w-(--content-max) p-6"}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
