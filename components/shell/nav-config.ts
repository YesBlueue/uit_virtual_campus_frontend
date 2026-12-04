import {
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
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
  /** Shown with a lock: guests see the page exists but must sign in to use it. */
  locked?: boolean;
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
      { href: "/student/students", icon: GraduationCap, label: "Students" },
      { href: "/student/messages", icon: MessageSquare, label: "Messages" },
    ],
  },
  {
    section: "My Club",
    items: [{ href: "/student/my-club", icon: Shield, label: "Manage Club" }],
  },
];

export const ADMIN_NAV: NavGroup[] = [
  {
    section: "Navigate",
    items: [{ href: "/admin/dashboard", icon: LayoutDashboard, label: "Dashboard" }],
  },
  {
    section: "Requests",
    items: [
      {
        href: "/admin/approvals",
        icon: ClipboardCheck,
        label: "Reservations",
      },
    ],
  },
  {
    section: "Manage",
    items: [
      { href: "/admin/students", icon: GraduationCap, label: "Students" },
      { href: "/admin/schedules", icon: CalendarDays, label: "Schedules" },
      { href: "/admin/events", icon: CalendarClock, label: "Events" },
      { href: "/admin/clubs", icon: Shield, label: "Clubs" },
    ],
  },
];
