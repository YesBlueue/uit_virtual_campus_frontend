"use client";

import { publicApiFetch } from "@/lib/api/client";
import type { AcademicGroup, AcademicGroupType } from "@/lib/api/me";

export type { AcademicGroup, AcademicGroupType };

export function getAcademicGroups(): Promise<AcademicGroup[]> {
  return publicApiFetch<AcademicGroup[]>("/api/academic-groups", { method: "GET" });
}
