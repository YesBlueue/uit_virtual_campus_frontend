"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Copy, RefreshCw, Search } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Table, type Column } from "@/components/ui/table";
import { formatAcademicGroup } from "@/lib/academic-groups";
import { ApiError } from "@/lib/api/client";
import { getStudents, type Student } from "@/lib/api/students";
import { mediaUrl } from "@/lib/media";

const ALL_YEARS = "All years";
const ALL_CLASSES = "All classes";

const columns: Column<Student>[] = [
  {
    key: "fullName",
    header: "Name",
    render: (s) => (
      <span className="flex min-w-0 items-center gap-3">
        <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-brand-50 text-small font-medium text-brand-700">
          {s.profileImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaUrl(s.profileImage)} alt="" className="size-full object-cover" />
          ) : (
            getInitials(s.fullName || s.email)
          )}
        </span>
        <CopyIdName name={s.fullName || s.email} userId={s.userId} />
      </span>
    ),
  },
  { key: "studentNumber", header: "Student number", nowrap: true, render: (s) => s.studentNumber ?? "—" },
  { key: "class", header: "Class", render: (s) => classLabel(s) ?? "—" },
  {
    key: "email",
    header: "Email",
    render: (s) => (
      <a href={`mailto:${s.email}`} className="break-all text-brand-600 hover:underline">
        {s.email}
      </a>
    ),
  },
  { key: "phone", header: "Phone", nowrap: true, render: (s) => s.phone || "—" },
];

export default function StudentsPage() {
  const [students, setStudents] = useState<Student[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [year, setYear] = useState(ALL_YEARS);
  const [group, setGroup] = useState(ALL_CLASSES);

  const load = useCallback((isCurrent: () => boolean = () => true) => {
    return getStudents()
      .then((data) => isCurrent() && setStudents(data))
      .catch((err) => isCurrent() && setError(studentsErrorMessage(err)));
  }, []);

  useEffect(() => {
    let mounted = true;
    load(() => mounted);
    return () => {
      mounted = false;
    };
  }, [load]);

  const retry = () => {
    setError(null);
    load();
  };

  const years = useMemo(
    () =>
      [...new Set((students ?? []).map(studentYear))]
        .filter((y) => y !== null)
        .sort((a, b) => a - b)
        .map((y) => `Year ${y}`),
    [students],
  );
  const inYear = useMemo(
    () => (students ?? []).filter((s) => year === ALL_YEARS || `Year ${studentYear(s)}` === year),
    [students, year],
  );
  const classes = useMemo(
    () => [...new Set(inYear.map(classLabel))].filter((c) => c !== null).sort(),
    [inYear],
  );
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inYear.filter(
      (s) =>
        (group === ALL_CLASSES || classLabel(s) === group) &&
        [s.fullName, s.email, s.studentNumber].some((v) => v?.toLowerCase().includes(q)),
    );
  }, [inYear, group, query]);

  return (
    <div>
      <PageHeader
        breadcrumb={["Admin", "Students"]}
        title="Students"
        description="Students who have an account. Click a name to copy that student's user ID."
      />

      {error && (
        <div className="mb-4">
          <Alert tone="error">
            <div className="flex items-center justify-between gap-3">
              <span>{error}</span>
              <Button size="sm" variant="secondary" iconLeft={<RefreshCw size={16} />} onClick={retry}>
                Retry
              </Button>
            </div>
          </Alert>
        </div>
      )}

      {!(error && !students) && (
        <>
          <Card padding={16} className="mb-4">
            <div className="grid gap-4 lg:grid-cols-[2fr_1fr_1.5fr]">
              <Field label="Search" htmlFor="student-search">
                <Input
                  id="student-search"
                  type="search"
                  icon={<Search size={16} />}
                  placeholder="Name, email or student number"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </Field>
              <Field label="Year" htmlFor="student-year">
                <Select
                  id="student-year"
                  options={[ALL_YEARS, ...years]}
                  value={year}
                  onChange={(e) => {
                    setYear(e.target.value);
                    setGroup(ALL_CLASSES);
                  }}
                />
              </Field>
              <Field label="Class" htmlFor="student-class">
                <Select
                  id="student-class"
                  options={[ALL_CLASSES, ...classes]}
                  value={group}
                  onChange={(e) => setGroup(e.target.value)}
                />
              </Field>
            </div>
          </Card>

          <p aria-live="polite" className="mb-2 min-h-5 text-small text-muted">
            {students && `${rows.length} of ${students.length} ${students.length === 1 ? "student" : "students"}`}
          </p>
          <Table<Student>
            columns={columns}
            rows={rows}
            loading={!students}
            empty={students?.length ? "No students match your search." : "No students have signed up yet."}
          />
        </>
      )}
    </div>
  );
}

/** The student's name; clicking it copies their user ID (UUID) for use in admin tools and the database. */
function CopyIdName({ name, userId }: { name: string; userId: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(userId);
      setState("copied");
    } catch {
      setState("failed");
    }
  };

  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2">
      <button
        type="button"
        onClick={copy}
        title={`Copy user ID: ${userId}`}
        aria-label={`${name}. Copy user ID`}
        className="group flex min-w-0 cursor-pointer items-center gap-1.5 text-left font-medium break-words text-heading hover:text-brand-600"
      >
        {name}
        <Copy size={14} className="shrink-0 text-icon-muted opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />
      </button>
      <span aria-live="polite" className="flex items-center gap-1 text-small">
        {state === "copied" && (
          <span className="flex items-center gap-1 text-success">
            <Check size={14} />
            ID copied
          </span>
        )}
        {state === "failed" && <span className="text-error">Couldn&apos;t copy</span>}
      </span>
    </span>
  );
}

function studentYear(s: Student): number | null {
  return s.academicGroup?.year ?? s.year;
}

function classLabel(s: Student): string | null {
  return s.academicGroup ? formatAcademicGroup(s.academicGroup) : null;
}

function studentsErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401) return "Your session has expired. Please sign in again.";
    if (err.status === 403) return "You are not allowed to view students.";
  }
  return "Could not load students. Please try again.";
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
