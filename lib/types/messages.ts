import type { AcademicGroup } from "@/lib/api/me";

export type ConversationType = "DIRECT" | "SAVED";

export type MessageContact = {
  userId: string;
  fullName: string | null;
  profileImage: string | null;
  studentNumber: string | null;
  academicGroup: AcademicGroup | null;
};

export type ReplyPreview = {
  messageId: number;
  senderId: string;
  senderName: string;
  bodyPreview: string;
};

export type ChatMessage = {
  messageId: number;
  conversationId: number;
  senderId: string;
  body: string;
  replyTo: ReplyPreview | null;
  forwardedFromName: string | null;
  createdAt: string;
  editedAt: string | null;
  /** Client-only optimistic state while a POST is in flight. */
  pending?: boolean;
  failed?: boolean;
  clientKey?: string;
};

export type MessagePage = {
  messages: ChatMessage[];
  hasMore: boolean;
  nextBeforeId: number | null;
};

export type ConversationSummary = {
  conversationId: number;
  type: ConversationType;
  peer: MessageContact | null;
  lastMessagePreview: string | null;
  lastMessageAt: string | null;
  lastSenderId: string | null;
  unreadCount: number;
  peerLastReadMessageId: number | null;
};

export type MessageReadEvent = {
  conversationId: number;
  readerId: string;
  lastReadMessageId: number;
  lastReadAt: string;
};

export type MessageTypingEvent = {
  conversationId: number;
  senderId: string;
};

export type MessageDeletedEvent = {
  conversationId: number;
  messageId: number;
  deletedBy: string;
  lastMessagePreview: string | null;
  lastMessageAt: string | null;
  lastSenderId: string | null;
};
