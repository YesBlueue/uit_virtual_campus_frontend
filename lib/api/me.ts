"use client";

import { apiFetch } from "@/lib/api/client";

export type AppRole = "STUDENT" | "CLUB_LEADER" | "ADMIN";

export type AcademicGroupType = "SECTION" | "DEPARTMENT" | "MAJOR";

export interface AcademicGroup {
  groupId: number;
  year: number;
  groupType: AcademicGroupType;
  sectionName: string | null;
  department: string | null;
  major: string | null;
}

export interface StudentProfile {
  studentNumber: string;
  department: string | null;
  programme: string | null;
  year: number | null;
  academicGroup: AcademicGroup | null;
}

export interface StaffProfile {
  employeeNumber: string | null;
  department: string | null;
  position: string | null;
}

export interface CurrentUser {
  userId: string;
  email: string;
  fullName: string;
  profileImage: string | null;
  phone: string | null;
  roles: AppRole[];
  studentProfile?: StudentProfile | null;
  staffProfile?: StaffProfile | null;
}

export interface StudentOnboardingRequest {
  fullName: string;
  studentNumber: string;
  academicGroupId: number;
  phone?: string | null;
  electiveCourseOfferingId?: number | null;
}

/** A student's own edit of their profile. The university email can't be changed. */
export interface StudentProfileUpdateRequest {
  fullName: string;
  studentNumber: string;
  academicGroupId: number;
  phone: string | null;
  profileImage: string | null;
}

export function updateStudentProfile(request: StudentProfileUpdateRequest): Promise<CurrentUser> {
  return apiFetch<CurrentUser>("/api/me/student-profile", { method: "PUT", body: { ...request } });
}

export function getCurrentUser(accessToken?: string): Promise<CurrentUser> {
  // Give up after 90 s (a sleeping server wakes in under a minute) so sign-in
  // shows an error instead of spinning forever on a stalled connection.
  return apiFetch<CurrentUser>("/api/me", { method: "GET", accessToken, signal: AbortSignal.timeout(90_000) });
}

export function completeStudentOnboarding(
  request: StudentOnboardingRequest,
  accessToken?: string,
): Promise<CurrentUser> {
  return apiFetch<CurrentUser>("/api/me/student-profile", {
    method: "POST",
    body: { ...request },
    accessToken,
  });
}
