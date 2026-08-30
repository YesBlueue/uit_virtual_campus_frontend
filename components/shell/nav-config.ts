import {
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  LayoutDashboard,
  Map,
  MessageSquare,
  Shield,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  icon: LucideIcon;
  label: string;
  badge?: number;
};

/** Nav is grouped so the sections describe what the system does, not just list screens. */
export type NavGroup = {
  section: string;
  items: NavItem[];
};

export const STUDENT_NAV: NavGroup[] = [
  {
    section: "Navigate",
    items: [
      { href: "/student/dashboard", icon: LayoutDashboard, label: "Dashboard" },
      { href: "/student/map", icon: Map, label: "Campus Map" },
    ],
  },
  {
    section: "Bookings",
    items: [
      { href: "/student/timetable", icon: CalendarDays, label: "Timetable" },
      { href: "/student/reservations", icon: ClipboardCheck, label: "Reservations" },
    ],
  },
  {
    section: "Campus Life",
    items: [
      { href: "/student/clubs", icon: Users, label: "Clubs" },
      { href: "/student/events", icon: CalendarClock, label: "Events" },
      { href: "/student/messages", icon: MessageSquare, label: "Messages", badge: 2 },
    ],
  },
  // The signed-in student leads Java Society. Once auth exists this section
  // should appear only when the user's role/membership record says so.
  {
    section: "My Club",
    items: [{ href: "/student/my-club", icon: Shield, label: "Java Society" }],
  },
];

export const ADMIN_NAV: NavGroup[] = [
  {
    section: "Requests",
    items: [
      {
        href: "/admin/approvals",
        icon: ClipboardCheck,
        label: "Reservations",
        badge: 2,
      },
      { href: "/admin/messages", icon: MessageSquare, label: "Messages", badge: 2 },
    ],
  },
  {
    section: "Manage",
    items: [
      { href: "/admin/schedules", icon: CalendarDays, label: "Schedules" },
      { href: "/admin/events", icon: CalendarClock, label: "Events" },
      { href: "/admin/clubs", icon: Shield, label: "Clubs" },
      { href: "/admin/users", icon: Users, label: "Users" },
    ],
  },
];
