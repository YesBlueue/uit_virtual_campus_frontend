import type { AcademicGroup } from "@/lib/api/me";

export type CourseOfferingType = "MANDATORY" | "ELECTIVE";

export interface Schedule {
  scheduleId: number;
  offeringId: number;
  semesterId: number;
  semesterName: string;
  academicGroup: AcademicGroup;
  subjectId: number;
  subjectCode: string;
  subjectName: string;
  roomId: number;
  roomNumber: string;
  roomName: string | null;
  buildingId: number;
  buildingName: string;
  floorId: number;
  floorNumber: number;
  dayOfWeek: number;
  dayName: string;
  startTime: string;
  endTime: string;
  courseType?: CourseOfferingType;
}

export interface Semester {
  semesterId: number;
  name: string;
  startDate: string;
  endDate: string;
}

export interface Subject {
  subjectId: number;
  subjectCode: string;
  subjectName: string;
  description: string | null;
}

export interface CourseOffering {
  offeringId: number;
  type?: CourseOfferingType;
  semesterId: number;
  semesterName: string;
  academicGroup: AcademicGroup;
  subjectId: number;
  subjectCode: string;
  subjectName: string;
}

export interface CourseOfferingRequest {
  semesterId: number;
  academicGroupId: number;
  subjectId: number;
  type?: CourseOfferingType;
}

export interface ScheduleRequest {
  offeringId: number;
  roomId: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface ScheduleFilters {
  semesterId?: number;
  academicGroupId?: number;
  subjectId?: number;
  roomId?: number;
}

/** What the backend's timetable photo reader found (nothing is saved). */
export interface ImportedClass {
  dayOfWeek: number;
  period: number;
  subjectCode: string;
  roomNumber: string;
  rawText: string;
  uncertain: boolean;
  note: string;
}

export interface TimetableImportResult {
  groupLabel: string;
  classes: ImportedClass[];
  warnings: string[];
}
