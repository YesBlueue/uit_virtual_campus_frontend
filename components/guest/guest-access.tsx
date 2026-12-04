"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Lock, Search } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Tabs } from "@/components/ui/tabs";
import { Table } from "@/components/ui/table";
import { cn } from "@/lib/utils";

/** Pages a guest can browse. Everything else under /student shows a sign-in screen. */
const GUEST_PAGES = ["/student/dashboard", "/student/map", "/student/timetable", "/student/events", "/student/clubs"];

export function isGuestPage(pathname: string): boolean {
  return GUEST_PAGES.some((page) => pathname === page || pathname.startsWith(`${page}/`));
}

/** Shown on locked pages; reservations and the student list explain what an account unlocks. */
const LOCKED_REASONS: Record<string, string> = {
  "/student/reservations": "Sign in with your UIT account to book a room.",
  "/student/students": "Sign in with your UIT account to see students.",
};

const linkButton =
  "inline-flex h-9 items-center justify-center rounded-control px-4 text-body font-medium transition-colors";

function AccountLinks({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center justify-center gap-2", className)}>
      <Link href="/signup" className={cn(linkButton, "bg-brand-500 text-white hover:bg-brand-600")}>
        Sign up
      </Link>
      <Link
        href="/login"
        className={cn(linkButton, "border border-(--border-default) bg-gray-0 text-heading hover:bg-gray-50")}
      >
        Sign in
      </Link>
    </div>
  );
}

export function GuestLockedPage({ pathname }: { pathname: string }) {
  const reason = LOCKED_REASONS[pathname] ?? "This page needs a UIT account.";
  if (pathname === "/student/reservations") return <SampleReservations message={reason} />;
  if (pathname === "/student/students") return <SampleStudents message={reason} />;
  return (
    <Card className="mx-auto mt-8 max-w-md text-center">
      <span className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-brand-50 text-brand-600">
        <Lock size={22} />
      </span>
      <h1 className="text-h3 font-semibold text-heading">Sign in to continue</h1>
      <p className="mt-1 mb-5 text-body text-muted">{reason}</p>
      <AccountLinks />
    </Card>
  );
}

/**
 * Blurs sample content and asks the guest to sign up. The children must be made-up
 * placeholder content: anything rendered here is still in the page, just blurred.
 */
export function GuestBlur({
  message,
  compact = false,
  className,
  children,
}: {
  message: string;
  /** For short cards: the prompt sits on the blur without its own box. */
  compact?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("relative", className)}>
      <div aria-hidden inert className="pointer-events-none h-full blur-[5px] select-none">
        {children}
      </div>
      <div className="absolute inset-0 grid place-items-center rounded-card bg-gray-0/50 p-4">
        {compact ? (
          <div className="text-center">
            <p className="mb-3 flex items-center justify-center gap-1.5 text-body font-medium text-heading">
              <Lock size={16} className="text-brand-600" />
              {message}
            </p>
            <AccountLinks />
          </div>
        ) : (
          <div className="max-w-xs rounded-card border border-(--border-default) bg-gray-0 p-5 text-center shadow-sm">
            <Lock size={18} className="mx-auto mb-2 text-brand-600" />
            <p className="mb-4 text-body font-medium text-heading">{message}</p>
            <AccountLinks />
          </div>
        )}
      </div>
    </div>
  );
}

// Made-up rows shown blurred on locked pages, so guests see what the page holds
// without any real reservation or student data being sent to them.

type SampleReservation = Record<string, unknown> & {
  id: number;
  room: string;
  date: string;
  time: string;
  purpose: string;
  status: "Approved" | "Pending" | "Rejected";
};

const SAMPLE_RESERVATIONS: SampleReservation[] = [
  { id: 1, room: "Room 201", date: "Mon, Dec 7", time: "1:00 PM – 3:00 PM", purpose: "Project meeting", status: "Approved" },
  { id: 2, room: "Lab 2", date: "Tue, Dec 8", time: "10:00 AM – 12:00 PM", purpose: "Club workshop", status: "Pending" },
  { id: 3, room: "Room 305", date: "Wed, Dec 9", time: "3:00 PM – 4:00 PM", purpose: "Study group", status: "Pending" },
  { id: 4, room: "Seminar Room", date: "Fri, Dec 11", time: "9:00 AM – 11:00 AM", purpose: "Presentation practice", status: "Rejected" },
  { id: 5, room: "Room 102", date: "Mon, Dec 14", time: "2:00 PM – 3:00 PM", purpose: "Team discussion", status: "Approved" },
];

const STATUS_TONE = { Approved: "success", Pending: "warning", Rejected: "error" } as const;

function SampleReservations({ message }: { message: string }) {
  return (
    <div>
      <PageHeader breadcrumb={["Home", "Reservations"]} title="Room Reservation" />
      {/* Looks like the real page; the tabs don't filter anything for guests. */}
      <Tabs
        activeId="all"
        onSelect={() => undefined}
        className="mb-4"
        tabs={[
          { id: "all", label: "All", count: SAMPLE_RESERVATIONS.length },
          { id: "PENDING", label: "Pending", count: 2 },
          { id: "APPROVED", label: "Approved", count: 2 },
          { id: "REJECTED", label: "Rejected", count: 1 },
          { id: "CANCELLED", label: "Cancelled", count: 0 },
        ]}
      />
      <GuestBlur message={message}>
        <Table<SampleReservation>
          columns={[
            { key: "room", header: "Room" },
            { key: "date", header: "Date", nowrap: true },
            { key: "time", header: "Time", nowrap: true },
            { key: "purpose", header: "Purpose" },
            {
              key: "status",
              header: "Status",
              align: "right",
              render: (row) => <Badge tone={STATUS_TONE[row.status]}>{row.status}</Badge>,
            },
          ]}
          rows={SAMPLE_RESERVATIONS}
        />
      </GuestBlur>
    </div>
  );
}

type SampleStudent = Record<string, unknown> & {
  id: number;
  name: string;
  studentNumber: string;
  className: string;
  email: string;
};

const SAMPLE_STUDENTS: SampleStudent[] = [
  { id: 1, name: "Sample Student", studentNumber: "UIT-0001", className: "Year 1 • Section A", email: "student1@example.com" },
  { id: 2, name: "Sample Student", studentNumber: "UIT-0002", className: "Year 2 • Section C", email: "student2@example.com" },
  { id: 3, name: "Sample Student", studentNumber: "UIT-0003", className: "Year 3 • CS", email: "student3@example.com" },
  { id: 4, name: "Sample Student", studentNumber: "UIT-0004", className: "Year 4 • CT • Cyber Security", email: "student4@example.com" },
  { id: 5, name: "Sample Student", studentNumber: "UIT-0005", className: "Year 5 • CS • Software Engineering", email: "student5@example.com" },
  { id: 6, name: "Sample Student", studentNumber: "UIT-0006", className: "Year 1 • Section D", email: "student6@example.com" },
];

function SampleStudents({ message }: { message: string }) {
  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Students"]}
        title="Students"
        description="Find classmates and other UIT students by name, year or class."
      />
      {/* Looks like the real page's filters; they do nothing for guests. */}
      <Card padding={16} className="mb-4">
        <div className="grid gap-4 lg:grid-cols-[2fr_1fr_1.5fr]">
          <Field label="Search" htmlFor="guest-student-search">
            <Input
              id="guest-student-search"
              type="search"
              icon={<Search size={16} />}
              placeholder="Name, email or student number"
              readOnly
            />
          </Field>
          <Field label="Year" htmlFor="guest-student-year">
            <Select id="guest-student-year" options={["All years"]} defaultValue="All years" />
          </Field>
          <Field label="Class" htmlFor="guest-student-class">
            <Select id="guest-student-class" options={["All classes"]} defaultValue="All classes" />
          </Field>
        </div>
      </Card>
      <GuestBlur message={message}>
        <Table<SampleStudent>
          columns={[
            {
              key: "name",
              header: "Name",
              render: (row) => (
                <span className="flex items-center gap-3">
                  <span className="size-8 shrink-0 rounded-full bg-brand-50" />
                  <span className="font-medium text-heading">{row.name}</span>
                </span>
              ),
            },
            { key: "studentNumber", header: "Student number", nowrap: true },
            { key: "className", header: "Class" },
            { key: "email", header: "Email" },
          ]}
          rows={SAMPLE_STUDENTS}
        />
      </GuestBlur>
    </div>
  );
}
