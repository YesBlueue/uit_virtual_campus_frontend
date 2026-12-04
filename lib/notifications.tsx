"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import {
  getNotificationStreamUrl,
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/api/notifications";
import type { Notification } from "@/lib/types/notifications";

type SseMessage = {
  event: string;
  data: string;
};

type NotificationsContextValue = ReturnType<typeof useNotificationState>;

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const value = useNotificationState();
  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications() {
  const value = useContext(NotificationsContext);
  if (!value) {
    throw new Error("useNotifications must be used within NotificationsProvider");
  }
  return value;
}

function useNotificationState() {
  const { isAuthenticated, session, user } = useAuth();
  const [items, setItems] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [latestNotification, setLatestNotification] = useState<Notification | null>(null);
  const accessToken = session?.access_token;
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const eventListenersRef = useRef(new Map<string, Set<(data: string) => void>>());
  const reconnectListenersRef = useRef(new Set<() => void>());
  const hasConnectedOnceRef = useRef(false);

  const subscribeStreamEvent = useCallback((eventName: string, listener: (data: string) => void) => {
    const map = eventListenersRef.current;
    let listeners = map.get(eventName);
    if (!listeners) {
      listeners = new Set();
      map.set(eventName, listeners);
    }
    listeners.add(listener);
    return () => {
      const current = map.get(eventName);
      if (!current) return;
      current.delete(listener);
      if (current.size === 0) {
        map.delete(eventName);
      }
    };
  }, []);

  const subscribeStreamReconnect = useCallback((listener: () => void) => {
    const listeners = reconnectListenersRef.current;
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !accessToken || !user) {
      Promise.resolve().then(() => {
        setItems([]);
        setUnreadCount(0);
      });
      return;
    }

    let mounted = true;
    Promise.resolve().then(() => {
      if (mounted) setLoading(true);
    });

    Promise.all([getNotifications(), getUnreadNotificationCount()])
      .then(([notifications, unread]) => {
        if (!mounted) return;
        setItems(notifications);
        setUnreadCount(unread.count);
      })
      .catch(() => {
        if (!mounted) return;
        setItems([]);
        setUnreadCount(0);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [accessToken, isAuthenticated, user]);

  useEffect(() => {
    if (!isAuthenticated || !accessToken || !user) {
      hasConnectedOnceRef.current = false;
      return;
    }

    const controller = new AbortController();
    let stopped = false;
    let reconnectAttempt = 0;

    const scheduleReconnect = () => {
      if (stopped) return;
      const baseDelay = Math.min(30_000, 2_500 * 2 ** reconnectAttempt);
      const jitter = Math.floor(Math.random() * 1_000);
      reconnectAttempt = Math.min(reconnectAttempt + 1, 5);
      reconnectTimer.current = setTimeout(connect, baseDelay + jitter);
    };

    const connect = async () => {
      try {
        const response = await fetch(getNotificationStreamUrl(), {
          method: "GET",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: "text/event-stream",
          },
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          scheduleReconnect();
          return;
        }

        reconnectAttempt = 0;
        if (hasConnectedOnceRef.current) {
          reconnectListenersRef.current.forEach((listener) => listener());
        } else {
          hasConnectedOnceRef.current = true;
        }

        await readSseStream(response.body, (message) => {
          if (message.event === "notification") {
            try {
              const notification = JSON.parse(message.data) as Notification;
              setItems((current) => upsertNotification(current, notification));
              setLatestNotification(notification);
              if (!notification.isRead) {
                setUnreadCount((count) => count + 1);
              }
            } catch {
              // Ignore malformed stream events; the persisted list remains authoritative.
            }
            return;
          }

          const listeners = eventListenersRef.current.get(message.event);
          if (listeners) {
            listeners.forEach((listener) => listener(message.data));
          }
        });
        scheduleReconnect();
      } catch {
        if (!controller.signal.aborted) {
          scheduleReconnect();
        }
      }
    };

    connect();

    return () => {
      stopped = true;
      controller.abort();
      if (reconnectTimer.current) {
        clearTimeout(reconnectTimer.current);
        reconnectTimer.current = null;
      }
    };
  }, [accessToken, isAuthenticated, user]);

  const markRead = useCallback(async (id: number) => {
    const updated = await markNotificationRead(id);
    setItems((current) => current.map((item) => (item.notificationId === id ? updated : item)));
    setUnreadCount((count) => Math.max(0, count - 1));
  }, []);

  const markAllRead = useCallback(async () => {
    await markAllNotificationsRead();
    setItems((current) =>
      current.map((item) => ({
        ...item,
        isRead: true,
        readAt: item.readAt ?? new Date().toISOString(),
      })),
    );
    setUnreadCount(0);
  }, []);

  return useMemo(
    () => ({
      items,
      unreadCount,
      loading,
      latestNotification,
      markRead,
      markAllRead,
      subscribeStreamEvent,
      subscribeStreamReconnect,
    }),
    [
      items,
      latestNotification,
      loading,
      markAllRead,
      markRead,
      subscribeStreamEvent,
      subscribeStreamReconnect,
      unreadCount,
    ],
  );
}

export function notificationHref(notification: Notification, role: "student" | "admin"): string {
  if (notification.entityType === "RESERVATION") {
    return role === "admin" || notification.type === "RESERVATION_SUBMITTED"
      ? "/admin/approvals"
      : "/student/reservations";
  }
  if (notification.entityType === "CLUB" && notification.entityId) {
    if (role === "admin") return "/admin/clubs";
    // A join request is for the leader to answer on their club management page.
    return notification.type === "CLUB_JOIN_REQUESTED"
      ? `/student/my-club?clubId=${notification.entityId}#join-requests`
      : `/student/clubs/${notification.entityId}`;
  }
  if (notification.entityType === "EVENT" && notification.entityId) {
    return role === "admin" ? "/admin/events" : `/student/events/${notification.entityId}`;
  }
  return role === "admin" ? "/admin/notifications" : "/student/notifications";
}

export function formatNotificationTime(value: string): string {
  const date = new Date(value);
  const deltaMs = Date.now() - date.getTime();
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (deltaMs < minute) return "Now";
  if (deltaMs < hour) return `${Math.floor(deltaMs / minute)}m`;
  if (deltaMs < day) return `${Math.floor(deltaMs / hour)}h`;
  if (deltaMs < 7 * day) return `${Math.floor(deltaMs / day)}d`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

async function readSseStream(stream: ReadableStream<Uint8Array>, onMessage: (message: SseMessage) => void) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");

    let boundary = buffer.indexOf("\n\n");
    while (boundary !== -1) {
      const raw = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      const message = parseSseMessage(raw);
      if (message) onMessage(message);
      boundary = buffer.indexOf("\n\n");
    }
  }
}

function parseSseMessage(raw: string): SseMessage | null {
  let event = "message";
  const data: string[] = [];

  for (const line of raw.split(/\r?\n/)) {
    if (line.startsWith("event:")) {
      event = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      data.push(line.slice(5).trimStart());
    }
  }

  if (data.length === 0) return null;
  return { event, data: data.join("\n") };
}

function upsertNotification(items: Notification[], notification: Notification): Notification[] {
  const existingIndex = items.findIndex((item) => item.notificationId === notification.notificationId);
  if (existingIndex !== -1) {
    return items.map((item) => (item.notificationId === notification.notificationId ? notification : item));
  }
  return [notification, ...items].sort((a, b) => {
    const createdDiff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    return createdDiff || b.notificationId - a.notificationId;
  });
}
