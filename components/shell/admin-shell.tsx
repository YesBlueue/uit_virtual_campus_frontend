"use client";

import { useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Search } from "lucide-react";
import { Topbar } from "./topbar";
import { Sidebar } from "./sidebar";
import { ProfileMenu } from "./profile-menu";
import { NotificationMenu } from "./notification-menu";
import { ADMIN_NAV } from "./nav-config";
import { Input } from "@/components/ui/input";
import { adminNotifications } from "@/lib/data";

export function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  // One slot, so the two panels can never be open at the same time.
  const [menu, setMenu] = useState<"profile" | "notifications" | null>(null);
  const toggle = (m: "profile" | "notifications") => setMenu((cur) => (cur === m ? null : m));
  // Owned here so the topbar's teal corner block matches the rail's width.
  const [collapsed, setCollapsed] = useState(false);

  // Messages is a two-pane list+thread layout, so it renders full-bleed.
  const fullBleed = pathname === "/admin/messages";

  return (
    <div className="relative flex h-screen flex-col bg-gray-0">
      <Topbar
        userInitials="NN"
        notifications={adminNotifications.filter((n) => n.unread).length}
        messages={2}
        onMessages={() => router.push("/admin/messages")}
        collapsed={collapsed}
        onNotifications={() => toggle("notifications")}
        onProfile={() => toggle("profile")}
        search={
          <Input icon={<Search size={16} />} placeholder="Search users, rooms or requests" />
        }
      />
      {menu === "notifications" && (
        <NotificationMenu items={adminNotifications} onClose={() => setMenu(null)} />
      )}
      {menu === "profile" && (
        <ProfileMenu
          name="Daw Nwe Ni"
          role="Administrator · Registrar's Office"
          profileHref="/admin/profile"
          onClose={() => setMenu(null)}
          actions={[{ icon: LogOut, label: "Log out", onClick: () => router.push("/login") }]}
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
