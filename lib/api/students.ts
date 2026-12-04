"use client";

import { apiFetch } from "@/lib/api/client";
import type { AcademicGroup } from "@/lib/api/me";

/** A student account. The study details are null until the student finishes sign-up. */
export type Student = {
  userId: string;
  email: string;
  fullName: string;
  profileImage: string | null;
  phone: string | null;
  studentNumber: string | null;
  year: number | null;
  department: string | null;
  programme: string | null;
  academicGroup: AcademicGroup | null;
};

/** A fellow student as students see them: no phone number or account id. */
export type DirectoryStudent = {
  email: string;
  fullName: string;
  profileImage: string | null;
  studentNumber: string | null;
  year: number | null;
  academicGroup: AcademicGroup | null;
};

export function getStudentDirectory(): Promise<DirectoryStudent[]> {
  return apiFetch<DirectoryStudent[]>("/api/students/directory", { method: "GET" });
}

export function getStudents(): Promise<Student[]> {
  return apiFetch<Student[]>("/api/students", { method: "GET" });
}
