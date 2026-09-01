// Mock data standing in for the backend (J2EE/Spring + Supabase).
// Replace each export with an API call when the corresponding module lands.

export type Tone = "brand" | "neutral" | "success" | "warning" | "error" | "info";
export type RoomStatus = "available" | "occupied" | "reserved";

/* -------------------------- academic reference data ------------------------- */
// Guesses from the existing mock records — correct these against the real
// prospectus. They come from the registry API once the backend is up.
export const SECTIONS = ["CS-3A", "CS-3B", "CT-2A"];
export const PROGRAMMES = ["B.C.Sc. (Computer Science)", "B.C.Tech. (Computer Technology)"];
export const YEARS = ["First", "Second", "Third", "Fourth", "Fifth"];

export type Room = {
  name: string;
  code: string;
  building: string;
  status: RoomStatus;
  capacity: number;
  nextClass: string;
};

export const rooms: Room[] = [
  { name: "K-Lab", code: "422", building: "Building B", status: "reserved", capacity: 40, nextClass: "14:00 J2EE Lab" },
  { name: "Lecture Hall 1", code: "101", building: "Building A", status: "available", capacity: 180, nextClass: "—" },
  { name: "Multipurpose Hall", code: "MPH", building: "Central", status: "occupied", capacity: 400, nextClass: "Open Source Day" },
  { name: "Networking Lab", code: "305", building: "Building B", status: "available", capacity: 36, nextClass: "10:30 Data Comms" },
];

export type ClassSlot = {
  time: string;
  subject: string;
  section: string;
  room: string;
  teacher: string;
};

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

/** Gallery capacity, shared by the club editor and the public profile. */
export const CLUB_GALLERY_SLOTS = 12;

export type Club = {
  slug: string;
  name: string;
  /** One line, for the card. */
  description: string;
  /** The full write-up, for the club's own page. */
  about: string;
  leader: string;
  email: string;
  phone: string;
  members: number;
  status: string;
  /** Filled gallery slots; the rest render as empty placeholders. */
  gallery: number;
};

export const clubs: Club[] = [
  {
    slug: "java-society",
    name: "Java Society",
    description: "Weekly J2EE study sessions and hackathons.",
    about:
      "Java Society runs weekly J2EE study sessions, mentors first-year students through their first web application, and organises the annual campus hackathon. Sessions are open to every section and assume no prior Java experience.",
    leader: "Thet Naing",
    email: "java.society@uit.edu.mm",
    phone: "+95 9 795 123 456",
    members: 64,
    status: "Approved",
    gallery: 4,
  },
  {
    slug: "uit-robotics",
    name: "UIT Robotics",
    description: "Builds line-follower and drone projects.",
    about:
      "UIT Robotics builds line-follower robots, quadcopters and sensor rigs, and enters the national student robotics competition each year. The workshop in Building B is open on Wednesday and Saturday afternoons.",
    leader: "Su Myat",
    email: "uit.robotics@uit.edu.mm",
    phone: "+95 9 250 884 013",
    members: 41,
    status: "Approved",
    gallery: 6,
  },
  {
    slug: "photography-club",
    name: "Photography Club",
    description: "Campus photo walks every other Saturday.",
    about:
      "The Photography Club runs campus photo walks every other Saturday, monthly print critiques, and covers university events for the student archive. Members may borrow the club's two lenses.",
    leader: "Hnin Wai",
    email: "photo.club@uit.edu.mm",
    phone: "+95 9 421 007 552",
    members: 28,
    status: "Approved",
    gallery: 9,
  },
  {
    slug: "debate-circle",
    name: "Debate Circle",
    description: "Bilingual debate practice, Burmese and English.",
    about:
      "Debate Circle practises British Parliamentary format in both Burmese and English, with a beginners' session before each main round. The club is awaiting approval from the registrar's office.",
    leader: "Aye Chan",
    email: "debate.circle@uit.edu.mm",
    phone: "+95 9 688 314 220",
    members: 19,
    status: "Pending",
    gallery: 0,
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

export type ClubMember = {
  name: string;
  /** Spelled out — "1st" reads as a rank, not a year of study. */
  year: "First" | "Second" | "Third";
  /** Exactly one Leader per club; everyone else is a Member. */
  role: "Leader" | "Member";
};

export const clubMembers: ClubMember[] = [
  { name: "Thet Naing", year: "Third", role: "Leader" },
  { name: "Aye Chan", year: "Third", role: "Member" },
  { name: "Su Myat", year: "Second", role: "Member" },
  { name: "Kyaw Zin", year: "Second", role: "Member" },
  { name: "Hnin Wai", year: "First", role: "Member" },
  { name: "Zin Ko Ko", year: "Third", role: "Member" },
  { name: "May Thu", year: "Second", role: "Member" },
  { name: "Nyi Nyi Lwin", year: "First", role: "Member" },
];

/** A club's own events — mirrors the rooms the club has booked in `reservations`. */
export type ClubEvent = {
  title: string;
  when: string;
  where: string;
  tone: Tone;
  label: string;
};

export const clubEvents: ClubEvent[] = [
  { title: "J2EE study session", when: "Tue 2 Sep · 14:00", where: "K-Lab (422)", tone: "warning", label: "Room pending" },
  { title: "Club orientation", when: "Wed 3 Sep · 09:00", where: "Lecture Hall 1", tone: "success", label: "Confirmed" },
  { title: "Open Source Day booth", when: "Fri 12 Sep · 14:00", where: "Multipurpose Hall", tone: "info", label: "Published" },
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
