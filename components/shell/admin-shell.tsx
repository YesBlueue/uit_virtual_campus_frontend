"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { LogOut, Search } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Topbar } from "./topbar";
import { Sidebar } from "./sidebar";
import { ProfileMenu } from "./profile-menu";
import { ADMIN_NAV } from "./nav-config";
import { Input } from "@/components/ui/input";

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [menu, setMenu] = useState<"profile" | null>(null);
  const toggle = (m: "profile") => setMenu((cur) => (cur === m ? null : m));
  const [collapsed, setCollapsed] = useState(false);

  const fullBleed = pathname === "/admin/messages";
  const initials = getInitials(user?.fullName ?? user?.email ?? "UIT User");

  return (
    <div className="relative flex h-screen flex-col bg-gray-0">
      <Topbar
        userInitials={initials}
        collapsed={collapsed}
        onProfile={() => toggle("profile")}
        search={<Input icon={<Search size={16} />} placeholder="Search users, rooms or requests" />}
      />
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
          groups={ADMIN_NAV}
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
