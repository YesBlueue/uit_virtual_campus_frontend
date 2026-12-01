"use client";

import { apiFetch } from "@/lib/api/client";
import type {
  CourseOffering,
  CourseOfferingRequest,
  Schedule,
  ScheduleFilters,
  ScheduleRequest,
  Semester,
  Subject,
  TimetableImportResult,
} from "@/lib/types/timetable";

export function getMyTimetable(): Promise<Schedule[]> {
  return apiFetch<Schedule[]>("/api/timetable/me", { method: "GET" });
}

function scheduleQuery(filters: ScheduleFilters = {}): string {
  const params = new URLSearchParams();
  if (filters.semesterId !== undefined) params.set("semesterId", String(filters.semesterId));
  if (filters.academicGroupId !== undefined) params.set("academicGroupId", String(filters.academicGroupId));
  if (filters.subjectId !== undefined) params.set("subjectId", String(filters.subjectId));
  if (filters.roomId !== undefined) params.set("roomId", String(filters.roomId));
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function getSemesters(): Promise<Semester[]> {
  return apiFetch<Semester[]>("/api/semesters", { method: "GET" });
}

export function getSubjects(): Promise<Subject[]> {
  return apiFetch<Subject[]>("/api/subjects", { method: "GET" });
}

/** Admin only. Fails with 409 if the code already exists. */
export function createSubject(request: { subjectCode: string; subjectName: string; description?: string | null }): Promise<Subject> {
  return apiFetch<Subject>("/api/admin/subjects", { method: "POST", body: { ...request } });
}

export function getSchedules(filters: ScheduleFilters = {}): Promise<Schedule[]> {
  return apiFetch<Schedule[]>(`/api/schedules${scheduleQuery(filters)}`, { method: "GET" });
}

export function createSchedule(request: ScheduleRequest): Promise<Schedule> {
  return apiFetch<Schedule>("/api/schedules", { method: "POST", body: { ...request } });
}

export function updateSchedule(scheduleId: number, request: ScheduleRequest): Promise<Schedule> {
  return apiFetch<Schedule>(`/api/schedules/${scheduleId}`, { method: "PUT", body: { ...request } });
}

export function deleteSchedule(scheduleId: number): Promise<void> {
  return apiFetch<void>(`/api/schedules/${scheduleId}`, { method: "DELETE" });
}

export function getCourseOfferings(filters: ScheduleFilters = {}): Promise<CourseOffering[]> {
  return apiFetch<CourseOffering[]>(`/api/course-offerings${scheduleQuery(filters)}`, { method: "GET" });
}

export function createCourseOffering(request: CourseOfferingRequest): Promise<CourseOffering> {
  return apiFetch<CourseOffering>("/api/course-offerings", { method: "POST", body: { ...request } });
}

/** Sends a timetable photo/PDF to the backend, which reads it with Claude. Read-only. */
export function importTimetablePhoto(file: File): Promise<TimetableImportResult> {
  const body = new FormData();
  body.append("file", file);
  return apiFetch<TimetableImportResult>("/api/admin/timetable-import", { method: "POST", body });
}
