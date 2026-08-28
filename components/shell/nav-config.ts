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

export type NavEntry = NavItem | { section: string };

export const STUDENT_NAV: NavItem[] = [
  { href: "/student/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/student/map", icon: Map, label: "Campus Map" },
  { href: "/student/timetable", icon: CalendarDays, label: "Timetable" },
  { href: "/student/reservations", icon: ClipboardCheck, label: "Reservations" },
  { href: "/student/clubs", icon: Users, label: "Clubs" },
  { href: "/student/messages", icon: MessageSquare, label: "Messages", badge: 2 },
  { href: "/student/events", icon: CalendarClock, label: "Events" },
];

export const LEADER_NAV: NavEntry[] = [
  ...STUDENT_NAV,
  { section: "My Club" },
  { href: "/student/my-club", icon: Shield, label: "Java Society" },
];

export const ADMIN_NAV: NavItem[] = [
  { href: "/admin/approvals", icon: ClipboardCheck, label: "Reservation Approvals", badge: 2 },
  { href: "/admin/users", icon: Users, label: "Users" },
  { href: "/admin/schedules", icon: CalendarDays, label: "Schedules" },
  { href: "/admin/events", icon: CalendarClock, label: "Events" },
  { href: "/admin/clubs", icon: Shield, label: "Clubs" },
];
