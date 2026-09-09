import type { AcademicGroup } from "@/lib/api/me";
import type { CourseOfferingType, Schedule } from "@/lib/types/timetable";

export type SignupAcademicGroup = AcademicGroup;

export interface ElectiveCourseOffering {
  courseOfferingId: number;
  type: CourseOfferingType;
  subjectId: number;
  subjectCode: string;
  subjectName: string;
  semesterId: number;
  semesterName: string;
  academicGroup: AcademicGroup;
  schedules: Schedule[];
  enrolled: boolean;
}

export interface SignupElectiveSelection {
  academicGroupId: number;
  courseOfferingId: number | null;
}
