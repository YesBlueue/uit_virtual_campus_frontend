"use client";

import { publicApiFetch } from "@/lib/api/client";
import type { ElectiveCourseOffering } from "@/lib/types/electives";

export function getSignupAvailableElectives(
  academicGroupId: number,
  options: { signal?: AbortSignal } = {},
): Promise<ElectiveCourseOffering[]> {
  const params = new URLSearchParams({ academicGroupId: String(academicGroupId) });
  return publicApiFetch<ElectiveCourseOffering[]>(`/api/electives/available?${params}`, {
    method: "GET",
    signal: options.signal,
  });
}
