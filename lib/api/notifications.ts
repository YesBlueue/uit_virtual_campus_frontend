"use client";

import { apiFetch } from "@/lib/api/client";
import type { Notification } from "@/lib/types/notifications";

export function getNotifications(): Promise<Notification[]> {
  return apiFetch<Notification[]>("/api/notifications", { method: "GET" });
}

export function getUnreadNotificationCount(): Promise<{ count: number }> {
  return apiFetch<{ count: number }>("/api/notifications/unread-count", { method: "GET" });
}

export function markNotificationRead(id: number): Promise<Notification> {
  return apiFetch<Notification>(`/api/notifications/${id}/read`, { method: "PATCH" });
}

export function markAllNotificationsRead(): Promise<void> {
  return apiFetch<void>("/api/notifications/read-all", { method: "PATCH" });
}

export function getNotificationStreamUrl(): string {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!baseUrl) {
    throw new Error("Missing required environment variable: NEXT_PUBLIC_API_BASE_URL");
  }
  return `${baseUrl.replace(/\/+$/, "")}/api/notifications/stream`;
}
