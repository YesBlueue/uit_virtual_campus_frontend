// Mock data standing in for the backend (J2EE/Spring + Supabase).
// Replace each export with an API call when the corresponding module lands.

export type Tone = "brand" | "neutral" | "success" | "warning" | "error" | "info";
export type ClassSlot = {
  time: string;
  subject: string;
  section: string;
  room: string;
  teacher: string;
};

export const SECTIONS = ["CS-3A", "CS-3B", "CT-2A"];
export const PROGRAMMES = ["B.C.Sc. (Computer Science)", "B.C.Tech. (Computer Technology)"];
export const YEARS = ["First", "Second", "Third", "Fourth", "Fifth"];
export const CLUB_GALLERY_SLOTS = 12;

export const timetable: ClassSlot[] = [
  { time: "08:30 – 10:00", subject: "Software Engineering", section: "CS-3A", room: "Room 210", teacher: "Dr. Khin Myo" },
  { time: "10:30 – 12:00", subject: "Data Communications", section: "CS-3A", room: "Room 305", teacher: "U Zaw Win" },
  { time: "13:00 – 14:30", subject: "Database Systems", section: "CS-3A", room: "Room 118", teacher: "Daw Nwe Ni" },
  { time: "14:30 – 16:00", subject: "J2EE Laboratory", section: "CS-3A", room: "K-Lab (422)", teacher: "U Zaw Win" },
];

export type Reservation = {
  room: string;
  slot: string;
  purpose: string;
  status: Extract<Tone, "success" | "warning" | "error">;
  label: string;
};

export const reservations: Reservation[] = [
  { room: "K-Lab (422)", slot: "Tue 2 Sep · 14:00–16:00", purpose: "Java study group", status: "warning", label: "Pending approval" },
  { room: "Lecture Hall 1 (101)", slot: "Wed 3 Sep · 09:00–11:00", purpose: "Club orientation", status: "success", label: "Approved" },
  { room: "Multipurpose Hall", slot: "Fri 22 Aug · 14:00–18:00", purpose: "Coding contest", status: "error", label: "Rejected" },
  { room: "Networking Lab (305)", slot: "Mon 18 Aug · 16:00–17:00", purpose: "Lab revision", status: "success", label: "Approved" },
];

export type Club = {
  slug: string;
  name: string;
  description: string;
  about: string;
  members: number;
  status: string;
  gallery: number;
  leader: string;
  email: string;
  phone: string;
};

export const clubs: Club[] = [
  {
    slug: "java-society",
    name: "Java Society",
    description: "Weekly J2EE study sessions and hackathons.",
    about: "A student group for backend engineering practice, code reviews, and project demos.",
    members: 64,
    status: "Approved",
    gallery: 5,
    leader: "Thet Naing",
    email: "java.society@uit.edu.mm",
    phone: "09 123 456 789",
  },
  {
    slug: "uit-robotics",
    name: "UIT Robotics",
    description: "Builds line-follower and drone projects.",
    about: "Robotics students collaborate on embedded systems, sensors, and competitions.",
    members: 41,
    status: "Approved",
    gallery: 4,
    leader: "Su Myat",
    email: "robotics@uit.edu.mm",
    phone: "09 234 567 890",
  },
  {
    slug: "photography-club",
    name: "Photography Club",
    description: "Campus photo walks every other Saturday.",
    about: "A creative club for documenting campus life, events, and student work.",
    members: 28,
    status: "Approved",
    gallery: 7,
    leader: "May Thu",
    email: "photo@uit.edu.mm",
    phone: "09 345 678 901",
  },
  {
    slug: "debate-circle",
    name: "Debate Circle",
    description: "Bilingual debate practice, Burmese and English.",
    about: "Weekly practice for structured debate, public speaking, and critical argument.",
    members: 19,
    status: "Pending",
    gallery: 2,
    leader: "Aye Chan",
    email: "debate@uit.edu.mm",
    phone: "09 456 789 012",
  },
];

export type CampusEvent = {
  title: string;
  when: string;
  location: string;
  today?: boolean;
  description?: string;
};

export const events: CampusEvent[] = [
  { title: "Open Source Day", when: "Fri 12 Sep · 14:00", location: "Multipurpose Hall", description: "Talks and demos from student clubs." },
  { title: "Freshers' Orientation", when: "Mon 15 Sep · 09:00", location: "Lecture Hall 1", description: "Programme introduction for first-year students." },
  { title: "Inter-club Football Final", when: "Sat 20 Sep · 16:00", location: "Sports Ground" },
];

export type Thread = { id: string; name: string; preview: string; time: string };

export const threads: Thread[] = [
  { id: "t1", name: "Aye Chan", preview: "Is K-Lab free at 3 today?", time: "14:02" },
  { id: "t2", name: "Java Society", preview: "Meeting moved to Room 305", time: "12:40" },
  { id: "t3", name: "Kyaw Zin", preview: "Thanks, got the timetable.", time: "Mon" },
];

export type Message = { own: boolean; author?: string; time: string; text: string };

export const messageLog: Record<string, Message[]> = {
  t1: [
    { own: false, author: "Aye Chan", time: "14:01", text: "Is K-Lab free at 3 today?" },
    { own: true, time: "14:02", text: "It shows reserved until 4. I requested 16:00–18:00 instead." },
    { own: false, author: "Aye Chan", time: "14:03", text: "Works for me. Send the room link when it is approved." },
  ],
  t2: [{ own: false, author: "Java Society", time: "12:40", text: "Meeting moved to Room 305 this week." }],
  t3: [{ own: false, author: "Kyaw Zin", time: "Mon", text: "Thanks, got the timetable." }],
};

/* ---------------------------------- admin --------------------------------- */

export type Approval = {
  id: string;
  student: string;
  room: string;
  slot: string;
  purpose: string;
  status: Extract<Tone, "success" | "warning" | "error">;
  label: string;
};

export const approvals: Approval[] = [
  { id: "RQ-1042", student: "Thet Naing", room: "K-Lab (422)", slot: "Tue 2 Sep · 14:00–16:00", purpose: "Java study group", status: "warning", label: "Pending" },
  { id: "RQ-1041", student: "Su Myat", room: "Multipurpose Hall", slot: "Fri 12 Sep · 14:00–18:00", purpose: "Open Source Day", status: "warning", label: "Pending" },
  { id: "RQ-1039", student: "Aye Chan", room: "Lecture Hall 1 (101)", slot: "Wed 3 Sep · 09:00–11:00", purpose: "Club orientation", status: "success", label: "Approved" },
  { id: "RQ-1036", student: "Kyaw Zin", room: "Networking Lab (305)", slot: "Sat 23 Aug · 10:00–12:00", purpose: "Lab revision", status: "error", label: "Rejected" },
];

export type AdminUser = {
  name: string;
  email: string;
  role: "Student" | "Club Leader";
  section: string;
  state: "Active" | "Suspended";
};

export const adminUsers: AdminUser[] = [
  { name: "Thet Naing", email: "thet.naing@uit.edu.mm", role: "Club Leader", section: "CS-3A", state: "Active" },
  { name: "Aye Chan", email: "aye.chan@uit.edu.mm", role: "Student", section: "CS-3A", state: "Active" },
  { name: "Su Myat", email: "su.myat@uit.edu.mm", role: "Student", section: "CT-2A", state: "Active" },
  { name: "Kyaw Zin", email: "kyaw.zin@uit.edu.mm", role: "Student", section: "CS-2B", state: "Suspended" },
];

export type ScheduleRow = {
  code: string;
  subject: string;
  section: string;
  room: string;
  slot: string;
};

export const schedules: ScheduleRow[] = [
  { code: "SE-301", subject: "Software Engineering", section: "CS-3A", room: "Room 210", slot: "Tue 08:30–10:00" },
  { code: "DC-302", subject: "Data Communications", section: "CS-3A", room: "Room 305", slot: "Tue 10:30–12:00" },
  { code: "DB-304", subject: "Database Systems", section: "CS-3A", room: "Room 118", slot: "Tue 13:00–14:30" },
  { code: "J2-310", subject: "J2EE Laboratory", section: "CS-3A", room: "K-Lab (422)", slot: "Tue 14:30–16:00" },
];

export type AdminClub = {
  name: string;
  leader: string;
  members: number;
  status: Extract<Tone, "success" | "warning" | "error">;
  label: string;
};

export const adminClubs: AdminClub[] = [
  { name: "Java Society", leader: "Thet Naing", members: 64, status: "success", label: "Approved" },
  { name: "UIT Robotics", leader: "Su Myat", members: 41, status: "success", label: "Approved" },
  { name: "Debate Circle", leader: "Aye Chan", members: 19, status: "warning", label: "Pending" },
];

export type AdminEventRow = {
  title: string;
  when: string;
  where: string;
  tone: Tone;
  label: string;
};

export const adminEvents: AdminEventRow[] = [
  { title: "Open Source Day", when: "Fri 12 Sep · 14:00", where: "Multipurpose Hall", tone: "info", label: "Published" },
  { title: "Freshers' Orientation", when: "Mon 15 Sep · 09:00", where: "Lecture Hall 1", tone: "info", label: "Published" },
  { title: "Inter-club Football Final", when: "Sat 20 Sep · 16:00", where: "Sports Ground", tone: "neutral", label: "Draft" },
];

/* -------------------------------- club leader ------------------------------- */

export type ClubMember = { name: string; year: string; role: "Leader" | "Officer" | "Member" };

export const clubMembers: ClubMember[] = [
  { name: "Thet Naing", year: "3rd", role: "Leader" },
  { name: "Aye Chan", year: "3rd", role: "Officer" },
  { name: "Su Myat", year: "2nd", role: "Officer" },
  { name: "Kyaw Zin", year: "2nd", role: "Member" },
  { name: "Hnin Wai", year: "1st", role: "Member" },
  { name: "Zin Ko Ko", year: "3rd", role: "Member" },
  { name: "May Thu", year: "2nd", role: "Member" },
  { name: "Nyi Nyi Lwin", year: "1st", role: "Member" },
  { name: "Ei Phyu", year: "3rd", role: "Member" },
  { name: "Wai Yan", year: "1st", role: "Member" },
  { name: "Thiri Aung", year: "2nd", role: "Member" },
  { name: "Ko Ko Naing", year: "3rd", role: "Member" },
];

/** A club's own events — mirrors the rooms the club has booked in `reservations`. */
export type ClubEvent = {
  title: string;
  when: string;
  where: string;
  going: number;
  tone: Tone;
  label: string;
};

export const clubEvents: ClubEvent[] = [
  { title: "J2EE study session", when: "Tue 2 Sep · 14:00", where: "K-Lab (422)", going: 18, tone: "warning", label: "Room pending" },
  { title: "Club orientation", when: "Wed 3 Sep · 09:00", where: "Lecture Hall 1", going: 42, tone: "success", label: "Confirmed" },
  { title: "Open Source Day booth", when: "Fri 12 Sep · 14:00", where: "Multipurpose Hall", going: 26, tone: "info", label: "Published" },
];

/* ------------------------------- notifications ------------------------------ */

export type Notification = {
  id: string;
  title: string;
  detail: string;
  time: string;
  unread: boolean;
  /** Where the notification came from — a row nobody can follow is decoration. */
  href: string;
};

export const studentNotifications: Notification[] = [
  { id: "n1", title: "Reservation approved", detail: "Lecture Hall 1 (101) · Wed 3 Sep, 09:00–11:00", time: "08:12", unread: true, href: "/student/reservations" },
  { id: "n2", title: "New club message", detail: "Java Society · Meeting moved to Room 305", time: "Yesterday", unread: true, href: "/student/messages" },
  { id: "n3", title: "Event reminder", detail: "Open Source Day · Fri 12 Sep, Multipurpose Hall", time: "Mon", unread: true, href: "/student/events" },
  { id: "n4", title: "Reservation rejected", detail: "Multipurpose Hall · clashes with Open Source Day", time: "22 Aug", unread: false, href: "/student/reservations" },
];

export const adminNotifications: Notification[] = [
  { id: "a1", title: "New reservation request", detail: "Thet Naing · K-Lab (422), Tue 2 Sep 14:00–16:00", time: "09:40", unread: true, href: "/admin/approvals" },
  { id: "a2", title: "New club application", detail: "Debate Circle · led by Aye Chan", time: "Yesterday", unread: true, href: "/admin/clubs" },
  { id: "a3", title: "Schedule updated", detail: "CS-3A · Data Communications moved to Room 305", time: "Mon", unread: false, href: "/admin/schedules" },
];
