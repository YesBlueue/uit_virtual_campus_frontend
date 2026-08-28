"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Search, Users } from "lucide-react";
import { Topbar } from "./topbar";
import { Sidebar } from "./sidebar";
import { ProfileMenu } from "./profile-menu";
import { ADMIN_NAV } from "./nav-config";
import { Input } from "@/components/ui/input";

export function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="relative flex h-screen flex-col bg-gray-0">
      <Topbar
        userInitials="NN"
        notifications={2}
        onProfile={() => setMenuOpen((v) => !v)}
        search={
          <Input icon={<Search size={16} />} placeholder="Search users, rooms or requests" />
        }
      />
      {menuOpen && (
        <ProfileMenu
          name="Daw Nwe Ni"
          role="Administrator · Registrar's Office"
          onClose={() => setMenuOpen(false)}
          actions={[
            { icon: Users, label: "Switch to student app", onClick: () => router.push("/student/dashboard") },
            { icon: LogOut, label: "Log out", onClick: () => router.push("/login") },
          ]}
        />
      )}
      <div className="flex min-h-0 flex-1">
        <Sidebar items={ADMIN_NAV} />
        <main className="min-w-0 flex-1 overflow-auto">
          <div className="mx-auto max-w-(--content-max) p-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
