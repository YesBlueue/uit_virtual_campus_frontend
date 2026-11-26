import type { AcademicGroup } from "@/lib/api/me";

const MAJOR_LABELS: Record<string, string> = {
  SE: "Software Engineering",
  BIS: "Business Information System",
  KE: "Knowledge Engineering",
  HPC: "High Performance Computing",
  Network: "Communication and Networking",
  Cybersecurity: "Cyber Security",
};

export function formatMajor(major: string | null): string {
  if (!major) return "";
  return MAJOR_LABELS[major] ?? major;
}

export function formatAcademicGroup(group: AcademicGroup | null | undefined): string {
  if (!group) return "UIT";
  if (group.groupType === "SECTION") {
    return `Year ${group.year} • Section ${group.sectionName ?? ""}`.trim();
  }

  return [`Year ${group.year}`, group.department, formatMajor(group.major)]
    .filter(Boolean)
    .join(" • ");
}

export function formatAcademicGroupOption(group: AcademicGroup): string {
  if (group.groupType === "SECTION") {
    return `Section ${group.sectionName ?? ""}`;
  }
  if (group.groupType === "DEPARTMENT") {
    return `${group.department ?? "Department"} (whole department)`;
  }
  return formatMajor(group.major);
}

