"use client";

import { apiFetch } from "@/lib/api/client";
import type {
  ConversationSummary,
  ChatMessage,
  MessageContact,
  MessagePage,
} from "@/lib/types/messages";

export function searchMessageContacts(query?: string): Promise<MessageContact[]> {
  const params = new URLSearchParams();
  if (query && query.trim()) {
    params.set("query", query.trim());
  }
  const suffix = params.toString();
  return apiFetch<MessageContact[]>(`/api/messages/contacts${suffix ? `?${suffix}` : ""}`, {
    method: "GET",
  });
}

export function getConversations(): Promise<ConversationSummary[]> {
  return apiFetch<ConversationSummary[]>("/api/messages/conversations", { method: "GET" });
}

export function getOrCreateSavedConversation(): Promise<ConversationSummary> {
  return apiFetch<ConversationSummary>("/api/messages/saved", { method: "POST" });
}

export function createOrGetConversation(recipientUserId: string): Promise<ConversationSummary> {
  return apiFetch<ConversationSummary>("/api/messages/conversations", {
    method: "POST",
    body: { recipientUserId },
  });
}

export function getConversationMessages(
  conversationId: number,
  options: { beforeId?: number; limit?: number } = {},
): Promise<MessagePage> {
  const params = new URLSearchParams();
  if (options.beforeId !== undefined) {
    params.set("beforeId", String(options.beforeId));
  }
  if (options.limit !== undefined) {
    params.set("limit", String(options.limit));
  }
  const suffix = params.toString();
  return apiFetch<MessagePage>(
    `/api/messages/conversations/${conversationId}/messages${suffix ? `?${suffix}` : ""}`,
    { method: "GET" },
  );
}

export function sendChatMessage(
  conversationId: number,
  body: string,
  replyToMessageId?: number | null,
): Promise<ChatMessage> {
  return apiFetch<ChatMessage>(`/api/messages/conversations/${conversationId}/messages`, {
    method: "POST",
    body: replyToMessageId ? { body, replyToMessageId } : { body },
  });
}

export function editChatMessage(
  conversationId: number,
  messageId: number,
  body: string,
): Promise<ChatMessage> {
  return apiFetch<ChatMessage>(
    `/api/messages/conversations/${conversationId}/messages/${messageId}`,
    {
      method: "PATCH",
      body: { body },
    },
  );
}

export function deleteChatMessage(conversationId: number, messageId: number): Promise<void> {
  return apiFetch<void>(
    `/api/messages/conversations/${conversationId}/messages/${messageId}`,
    {
      method: "DELETE",
    },
  );
}

export function forwardChatMessage(payload: {
  sourceConversationId: number;
  sourceMessageId: number;
  targetConversationIds?: number[];
  targetRecipientUserIds?: string[];
}): Promise<ChatMessage[]> {
  return apiFetch<ChatMessage[]>("/api/messages/forward", {
    method: "POST",
    body: payload,
  });
}

export function markConversationRead(conversationId: number): Promise<void> {
  return apiFetch<void>(`/api/messages/conversations/${conversationId}/read`, {
    method: "PATCH",
  });
}

export function sendTypingIndicator(conversationId: number): Promise<void> {
  return apiFetch<void>(`/api/messages/conversations/${conversationId}/typing`, {
    method: "POST",
  });
}

export function getUnreadMessageCount(): Promise<{ count: number }> {
  return apiFetch<{ count: number }>("/api/messages/unread-count", { method: "GET" });
}
