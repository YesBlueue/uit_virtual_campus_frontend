export type NotificationType =
  | "RESERVATION_SUBMITTED"
  | "RESERVATION_APPROVED"
  | "RESERVATION_REJECTED"
  | "RESERVATION_CANCELLED"
  | "CLUB_MEMBER_JOINED"
  | "CLUB_MEMBER_LEFT"
  | "EVENT_CREATED"
  | "EVENT_UPDATED"
  | "EVENT_CANCELLED";

export type NotificationEntityType = "RESERVATION" | "CLUB" | "EVENT";

export interface Notification {
  notificationId: number;
  type: NotificationType;
  title: string;
  message: string;
  entityType: NotificationEntityType | null;
  entityId: number | null;
  isRead: boolean;
  createdAt: string;
  readAt: string | null;
}
