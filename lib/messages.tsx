"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@/components/auth/auth-provider";
import {
  createOrGetConversation,
  deleteChatMessage,
  editChatMessage,
  forwardChatMessage,
  getConversationMessages,
  getConversations,
  getOrCreateSavedConversation,
  markConversationRead,
  sendChatMessage,
  sendTypingIndicator,
} from "@/lib/api/messages";
import { useNotifications } from "@/lib/notifications";
import type {
  ChatMessage,
  ConversationSummary,
  MessageDeletedEvent,
  MessageReadEvent,
  MessageTypingEvent,
  ReplyPreview,
} from "@/lib/types/messages";

const PAGE_SIZE = 40;
const TYPING_THROTTLE_MS = 3_000;
const TYPING_EXPIRE_MS = 4_000;

type ThreadMessagesState = {
  items: ChatMessage[];
  loading: boolean;
  loadingOlder: boolean;
  hasMore: boolean;
  nextBeforeId: number | null;
  loaded: boolean;
};

type MessagesContextValue = ReturnType<typeof useMessagesState>;

const MessagesContext = createContext<MessagesContextValue | null>(null);

export function MessagesProvider({ children }: { children: ReactNode }) {
  const value = useMessagesState();
  return <MessagesContext.Provider value={value}>{children}</MessagesContext.Provider>;
}

export function useMessages() {
  const value = useContext(MessagesContext);
  if (!value) {
    throw new Error("useMessages must be used within MessagesProvider");
  }
  return value;
}

function useMessagesState() {
  const { isAuthenticated, user } = useAuth();
  const { subscribeStreamEvent, subscribeStreamReconnect } = useNotifications();
  const currentUserId = user?.userId ?? null;

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [threads, setThreads] = useState<Record<number, ThreadMessagesState>>({});
  const [typingByConversation, setTypingByConversation] = useState<Record<number, boolean>>({});
  const [activeConversationId, setActiveConversationIdState] = useState<number | null>(null);

  const activeConversationIdRef = useRef<number | null>(null);
  const typingExpireTimersRef = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const typingThrottleRef = useRef(new Map<number, number>());
  const conversationsRef = useRef<ConversationSummary[]>([]);
  const threadsRef = useRef<Record<number, ThreadMessagesState>>({});

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  useEffect(() => {
    threadsRef.current = threads;
  }, [threads]);

  const clearTypingIndicator = useCallback((conversationId: number) => {
    const existing = typingExpireTimersRef.current.get(conversationId);
    if (existing) {
      clearTimeout(existing);
      typingExpireTimersRef.current.delete(conversationId);
    }
    setTypingByConversation((prev) => {
      if (!prev[conversationId]) return prev;
      const next = { ...prev };
      delete next[conversationId];
      return next;
    });
  }, []);

  const refreshConversations = useCallback(async () => {
    if (!isAuthenticated || !currentUserId) return;
    try {
      const list = await getConversations();
      setConversations(sortConversations(list));
    } catch {
      // Keep last known conversation list if a background refresh fails.
    }
  }, [currentUserId, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !currentUserId) {
      Promise.resolve().then(() => {
        setConversations([]);
        setThreads({});
        setTypingByConversation({});
        setActiveConversationIdState(null);
        activeConversationIdRef.current = null;
      });
      return;
    }

    let mounted = true;
    Promise.resolve().then(() => {
      if (mounted) setLoadingConversations(true);
    });

    getConversations()
      .then((list) => {
        if (!mounted) return;
        setConversations(sortConversations(list));
      })
      .catch(() => {
        if (!mounted) return;
        setConversations([]);
      })
      .finally(() => {
        if (mounted) setLoadingConversations(false);
      });

    return () => {
      mounted = false;
    };
  }, [currentUserId, isAuthenticated]);

  const markRead = useCallback(async (conversationId: number) => {
    setConversations((prev) =>
      prev.map((c) => (c.conversationId === conversationId ? { ...c, unreadCount: 0 } : c)),
    );
    try {
      await markConversationRead(conversationId);
    } catch {
      // Non-fatal: unread count will resync on next fetch.
    }
  }, []);

  const loadConversation = useCallback(
    async (conversationId: number, { force = false }: { force?: boolean } = {}) => {
      setThreads((prev) => {
        const existing = prev[conversationId];
        if (existing?.loading || (existing?.loaded && !force)) {
          return prev;
        }
        return {
          ...prev,
          [conversationId]: {
            items: existing?.items ?? [],
            loading: true,
            loadingOlder: false,
            hasMore: existing?.hasMore ?? false,
            nextBeforeId: existing?.nextBeforeId ?? null,
            loaded: existing?.loaded ?? false,
          },
        };
      });

      try {
        const page = await getConversationMessages(conversationId, { limit: PAGE_SIZE });
        setThreads((prev) => {
          const existing = prev[conversationId];
          const pendingLocal = (existing?.items ?? []).filter((m) => m.pending || m.failed);
          const merged = mergeMessages(page.messages, pendingLocal);
          return {
            ...prev,
            [conversationId]: {
              items: merged,
              loading: false,
              loadingOlder: false,
              hasMore: page.hasMore,
              nextBeforeId: page.nextBeforeId,
              loaded: true,
            },
          };
        });
      } catch {
        setThreads((prev) => {
          const existing = prev[conversationId];
          if (!existing) return prev;
          return {
            ...prev,
            [conversationId]: { ...existing, loading: false },
          };
        });
      }
    },
    [],
  );

  const setActiveConversationId = useCallback(
    (conversationId: number | null) => {
      activeConversationIdRef.current = conversationId;
      setActiveConversationIdState(conversationId);
      if (conversationId === null) return;

      void loadConversation(conversationId);
      const currentConv = conversationsRef.current.find((c) => c.conversationId === conversationId);
      if (currentConv && currentConv.unreadCount > 0) {
        void markRead(conversationId);
      }
    },
    [loadConversation, markRead],
  );

  const loadOlderMessages = useCallback(async (conversationId: number) => {
    let cursor: number | null = null;
    let canLoad = false;

    setThreads((prev) => {
      const existing = prev[conversationId];
      if (!existing || !existing.hasMore || existing.loadingOlder || existing.nextBeforeId === null) {
        return prev;
      }
      cursor = existing.nextBeforeId;
      canLoad = true;
      return {
        ...prev,
        [conversationId]: { ...existing, loadingOlder: true },
      };
    });

    if (!canLoad || cursor === null) return;

    try {
      const page = await getConversationMessages(conversationId, {
        beforeId: cursor,
        limit: PAGE_SIZE,
      });
      setThreads((prev) => {
        const existing = prev[conversationId];
        if (!existing) return prev;
        return {
          ...prev,
          [conversationId]: {
            ...existing,
            items: mergeMessages(page.messages, existing.items),
            loadingOlder: false,
            hasMore: page.hasMore,
            nextBeforeId: page.nextBeforeId,
            loaded: true,
          },
        };
      });
    } catch {
      setThreads((prev) => {
        const existing = prev[conversationId];
        if (!existing) return prev;
        return {
          ...prev,
          [conversationId]: { ...existing, loadingOlder: false },
        };
      });
    }
  }, []);

  const sendMessage = useCallback(
    async (conversationId: number, rawBody: string, replyTo?: ReplyPreview | null) => {
      if (!currentUserId) return;
      const body = rawBody.trim();
      if (!body) return;

      typingThrottleRef.current.delete(conversationId);
      const clientKey = `pending-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const optimistic: ChatMessage = {
        messageId: -Date.now(),
        conversationId,
        senderId: currentUserId,
        body,
        replyTo: replyTo ?? null,
        forwardedFromName: null,
        createdAt: new Date().toISOString(),
        editedAt: null,
        pending: true,
        clientKey,
      };

      setThreads((prev) => {
        const existing = prev[conversationId] ?? {
          items: [],
          loading: false,
          loadingOlder: false,
          hasMore: false,
          nextBeforeId: null,
          loaded: true,
        };
        return {
          ...prev,
          [conversationId]: {
            ...existing,
            items: [...existing.items, optimistic],
          },
        };
      });

      setConversations((prev) =>
        sortConversations(
          prev.map((c) =>
            c.conversationId === conversationId
              ? {
                  ...c,
                  lastMessagePreview: buildPreview(body),
                  lastMessageAt: optimistic.createdAt,
                  lastSenderId: currentUserId,
                }
              : c,
          ),
        ),
      );

      try {
        const saved = await sendChatMessage(conversationId, body, replyTo?.messageId);
        setThreads((prev) => {
          const existing = prev[conversationId];
          if (!existing) return prev;
          const withoutOptimistic = existing.items.filter((m) => m.clientKey !== clientKey);
          return {
            ...prev,
            [conversationId]: {
              ...existing,
              items: upsertMessage(withoutOptimistic, saved),
            },
          };
        });
        setConversations((prev) =>
          sortConversations(
            prev.map((c) =>
              c.conversationId === conversationId
                ? {
                    ...c,
                    lastMessagePreview: buildPreview(saved.body),
                    lastMessageAt: saved.createdAt,
                    lastSenderId: saved.senderId,
                  }
                : c,
            ),
          ),
        );
      } catch (error) {
        setThreads((prev) => {
          const existing = prev[conversationId];
          if (!existing) return prev;
          return {
            ...prev,
            [conversationId]: {
              ...existing,
              items: existing.items.map((m) =>
                m.clientKey === clientKey ? { ...m, pending: false, failed: true } : m,
              ),
            },
          };
        });
        throw error;
      }
    },
    [currentUserId],
  );

  const editMessage = useCallback(
    async (conversationId: number, messageId: number, rawBody: string) => {
      const body = rawBody.trim();
      if (!body) return;
      const updated = await editChatMessage(conversationId, messageId, body);
      setThreads((prev) => {
        const existing = prev[conversationId];
        if (!existing) return prev;
        return {
          ...prev,
          [conversationId]: {
            ...existing,
            items: applyEditedMessage(existing.items, updated),
          },
        };
      });
      const currentItems = threadsRef.current[conversationId]?.items ?? [];
      const latestConfirmed = [...currentItems].reverse().find((m) => !m.pending && !m.failed);
      if (!latestConfirmed || latestConfirmed.messageId === updated.messageId) {
        setConversations((prev) =>
          prev.map((c) =>
            c.conversationId === conversationId
              ? { ...c, lastMessagePreview: buildPreview(updated.body) }
              : c,
          ),
        );
      }
    },
    [],
  );

  const deleteMessage = useCallback(async (conversationId: number, messageId: number) => {
    await deleteChatMessage(conversationId, messageId);
    setThreads((prev) => {
      const existing = prev[conversationId];
      if (!existing) return prev;
      return {
        ...prev,
        [conversationId]: {
          ...existing,
          items: applyDeletedMessage(existing.items, messageId),
        },
      };
    });
    const remaining = (threadsRef.current[conversationId]?.items ?? []).filter(
      (m) => m.messageId !== messageId && !m.pending && !m.failed,
    );
    const newLatest = remaining[remaining.length - 1] ?? null;
    setConversations((prev) =>
      sortConversations(
        prev.map((c) => {
          if (c.conversationId !== conversationId) return c;
          return {
            ...c,
            lastMessagePreview: newLatest ? buildPreview(newLatest.body) : null,
            lastMessageAt: newLatest ? newLatest.createdAt : null,
            lastSenderId: newLatest ? newLatest.senderId : null,
          };
        }),
      ),
    );
  }, []);

  const openSavedMessages = useCallback(async (): Promise<ConversationSummary> => {
    const existing = conversationsRef.current.find((c) => c.type === "SAVED");
    if (existing) return existing;
    const saved = await getOrCreateSavedConversation();
    setConversations((prev) => {
      if (prev.some((c) => c.conversationId === saved.conversationId)) {
        return prev;
      }
      return sortConversations([saved, ...prev]);
    });
    return saved;
  }, []);

  const forwardMessage = useCallback(
    async (payload: {
      sourceConversationId: number;
      sourceMessageId: number;
      targetConversationIds?: number[];
      targetRecipientUserIds?: string[];
    }): Promise<ChatMessage[]> => {
      const created = await forwardChatMessage(payload);
      if (created.length === 0) return created;

      setThreads((prev) => {
        let next = prev;
        for (const msg of created) {
          const existing = next[msg.conversationId];
          if (!existing) continue;
          if (next === prev) next = { ...prev };
          next[msg.conversationId] = {
            ...existing,
            items: upsertMessage(existing.items, msg),
          };
        }
        return next;
      });

      const knownIds = new Set(conversationsRef.current.map((c) => c.conversationId));
      const needsRefresh = created.some((m) => !knownIds.has(m.conversationId));
      if (needsRefresh) {
        void refreshConversations();
      } else {
        const latestByConv = new Map<number, ChatMessage>();
        created.forEach((m) => latestByConv.set(m.conversationId, m));
        setConversations((prev) =>
          sortConversations(
            prev.map((c) => {
              const msg = latestByConv.get(c.conversationId);
              if (!msg) return c;
              return {
                ...c,
                lastMessagePreview: buildPreview(msg.body),
                lastMessageAt: msg.createdAt,
                lastSenderId: msg.senderId,
              };
            }),
          ),
        );
      }

      return created;
    },
    [refreshConversations],
  );

  const saveMessageToSaved = useCallback(
    async (sourceConversationId: number, sourceMessageId: number): Promise<ConversationSummary> => {
      const savedConv = await openSavedMessages();
      await forwardMessage({
        sourceConversationId,
        sourceMessageId,
        targetConversationIds: [savedConv.conversationId],
      });
      return savedConv;
    },
    [forwardMessage, openSavedMessages],
  );

  const sendTyping = useCallback((conversationId: number) => {
    const conv = conversationsRef.current.find((c) => c.conversationId === conversationId);
    if (conv?.type === "SAVED") return;
    const now = Date.now();
    const lastSent = typingThrottleRef.current.get(conversationId) ?? 0;
    if (now - lastSent < TYPING_THROTTLE_MS) return;
    typingThrottleRef.current.set(conversationId, now);
    void sendTypingIndicator(conversationId).catch(() => {});
  }, []);

  const startConversation = useCallback(async (recipientUserId: string): Promise<ConversationSummary> => {
    const summary = await createOrGetConversation(recipientUserId);
    setConversations((prev) => {
      const exists = prev.some((c) => c.conversationId === summary.conversationId);
      if (exists) {
        return prev.map((c) => (c.conversationId === summary.conversationId ? summary : c));
      }
      return sortConversations([summary, ...prev]);
    });
    return summary;
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !currentUserId) return;

    const unsubMessage = subscribeStreamEvent("chat_message", (raw) => {
      try {
        const msg = JSON.parse(raw) as ChatMessage;
        clearTypingIndicator(msg.conversationId);

        setThreads((prev) => {
          const existing = prev[msg.conversationId];
          if (!existing) return prev;

          let baseItems = existing.items;
          if (msg.senderId === currentUserId) {
            const pendingIdx = baseItems.findIndex((m) => m.pending && m.body === msg.body);
            if (pendingIdx !== -1) {
              baseItems = baseItems.filter((_, idx) => idx !== pendingIdx);
            }
          }

          return {
            ...prev,
            [msg.conversationId]: {
              ...existing,
              items: upsertMessage(baseItems, msg),
            },
          };
        });

        const isActive = activeConversationIdRef.current === msg.conversationId;
        const isIncoming = msg.senderId !== currentUserId;
        const knownConv = conversationsRef.current.some((c) => c.conversationId === msg.conversationId);

        if (!knownConv) {
          void refreshConversations();
        } else {
          setConversations((prev) =>
            sortConversations(
              prev.map((c) => {
                if (c.conversationId !== msg.conversationId) return c;
                return {
                  ...c,
                  lastMessagePreview: buildPreview(msg.body),
                  lastMessageAt: msg.createdAt,
                  lastSenderId: msg.senderId,
                  unreadCount: isIncoming && !isActive ? c.unreadCount + 1 : 0,
                };
              }),
            ),
          );
        }

        if (isIncoming && isActive) {
          void markRead(msg.conversationId);
        }
      } catch {
        // Ignore malformed SSE payload.
      }
    });

    const unsubEdited = subscribeStreamEvent("chat_message_edited", (raw) => {
      try {
        const updated = JSON.parse(raw) as ChatMessage;
        setThreads((prev) => {
          const existing = prev[updated.conversationId];
          if (!existing) return prev;
          return {
            ...prev,
            [updated.conversationId]: {
              ...existing,
              items: applyEditedMessage(existing.items, updated),
            },
          };
        });

        const items = threadsRef.current[updated.conversationId]?.items ?? [];
        const latestConfirmed = [...items].reverse().find((m) => !m.pending && !m.failed);
        if (!latestConfirmed || latestConfirmed.messageId === updated.messageId) {
          setConversations((prev) =>
            prev.map((c) =>
              c.conversationId === updated.conversationId
                ? { ...c, lastMessagePreview: buildPreview(updated.body) }
                : c,
            ),
          );
        }
      } catch {
        // Ignore malformed SSE payload.
      }
    });

    const unsubDeleted = subscribeStreamEvent("chat_message_deleted", (raw) => {
      try {
        const event = JSON.parse(raw) as MessageDeletedEvent;
        setThreads((prev) => {
          const existing = prev[event.conversationId];
          if (!existing) return prev;
          return {
            ...prev,
            [event.conversationId]: {
              ...existing,
              items: applyDeletedMessage(existing.items, event.messageId),
            },
          };
        });

        setConversations((prev) =>
          sortConversations(
            prev.map((c) => {
              if (c.conversationId !== event.conversationId) return c;
              return {
                ...c,
                lastMessagePreview: event.lastMessagePreview,
                lastMessageAt: event.lastMessageAt,
                lastSenderId: event.lastSenderId,
              };
            }),
          ),
        );

        if (event.deletedBy !== currentUserId) {
          const conv = conversationsRef.current.find((c) => c.conversationId === event.conversationId);
          if (conv && conv.unreadCount > 0) {
            void refreshConversations();
          }
        }
      } catch {
        // Ignore malformed SSE payload.
      }
    });

    const unsubRead = subscribeStreamEvent("chat_read", (raw) => {
      try {
        const event = JSON.parse(raw) as MessageReadEvent;
        if (event.readerId === currentUserId) return;
        setConversations((prev) =>
          prev.map((c) => {
            if (c.conversationId !== event.conversationId) return c;
            const prevMax = c.peerLastReadMessageId ?? 0;
            return {
              ...c,
              peerLastReadMessageId: Math.max(prevMax, event.lastReadMessageId),
            };
          }),
        );
      } catch {
        // Ignore malformed SSE payload.
      }
    });

    const unsubTyping = subscribeStreamEvent("chat_typing", (raw) => {
      try {
        const event = JSON.parse(raw) as MessageTypingEvent;
        if (event.senderId === currentUserId) return;
        setTypingByConversation((prev) =>
          prev[event.conversationId] ? prev : { ...prev, [event.conversationId]: true },
        );
        const existingTimer = typingExpireTimersRef.current.get(event.conversationId);
        if (existingTimer) clearTimeout(existingTimer);
        const timer = setTimeout(() => {
          typingExpireTimersRef.current.delete(event.conversationId);
          setTypingByConversation((prev) => {
            if (!prev[event.conversationId]) return prev;
            const next = { ...prev };
            delete next[event.conversationId];
            return next;
          });
        }, TYPING_EXPIRE_MS);
        typingExpireTimersRef.current.set(event.conversationId, timer);
      } catch {
        // Ignore malformed SSE payload.
      }
    });

    const unsubReconnect = subscribeStreamReconnect(() => {
      void refreshConversations();
      const activeId = activeConversationIdRef.current;
      if (activeId !== null) {
        void loadConversation(activeId, { force: true });
      }
    });

    return () => {
      unsubMessage();
      unsubEdited();
      unsubDeleted();
      unsubRead();
      unsubTyping();
      unsubReconnect();
    };
  }, [
    clearTypingIndicator,
    currentUserId,
    isAuthenticated,
    loadConversation,
    markRead,
    refreshConversations,
    subscribeStreamEvent,
    subscribeStreamReconnect,
  ]);

  useEffect(() => {
    const timers = typingExpireTimersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const totalUnreadCount = useMemo(
    () => conversations.reduce((sum, conv) => sum + conv.unreadCount, 0),
    [conversations],
  );

  return useMemo(
    () => ({
      conversations,
      loadingConversations,
      totalUnreadCount,
      threads,
      typingByConversation,
      activeConversationId,
      setActiveConversationId,
      loadOlderMessages,
      sendMessage,
      editMessage,
      deleteMessage,
      openSavedMessages,
      forwardMessage,
      saveMessageToSaved,
      sendTyping,
      startConversation,
      refreshConversations,
    }),
    [
      activeConversationId,
      conversations,
      deleteMessage,
      editMessage,
      forwardMessage,
      loadOlderMessages,
      loadingConversations,
      openSavedMessages,
      refreshConversations,
      saveMessageToSaved,
      sendMessage,
      sendTyping,
      setActiveConversationId,
      startConversation,
      threads,
      totalUnreadCount,
      typingByConversation,
    ],
  );
}

function sortConversations(list: ConversationSummary[]): ConversationSummary[] {
  return [...list].sort((a, b) => {
    if (a.type !== b.type) return a.type === "SAVED" ? -1 : 1;
    const tA = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
    const tB = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
    return tB - tA || b.conversationId - a.conversationId;
  });
}

function upsertMessage(items: ChatMessage[], incoming: ChatMessage): ChatMessage[] {
  if (items.some((item) => item.messageId === incoming.messageId)) {
    return items.map((item) => (item.messageId === incoming.messageId ? incoming : item));
  }
  return [...items, incoming].sort((a, b) => {
    if (a.pending !== b.pending) return a.pending ? 1 : -1;
    return a.messageId - b.messageId;
  });
}

function applyEditedMessage(items: ChatMessage[], updated: ChatMessage): ChatMessage[] {
  return items.map((item) => {
    if (item.messageId === updated.messageId) {
      return updated;
    }
    if (item.replyTo && item.replyTo.messageId === updated.messageId) {
      return {
        ...item,
        replyTo: {
          ...item.replyTo,
          bodyPreview: buildPreview(updated.body),
        },
      };
    }
    return item;
  });
}

function applyDeletedMessage(items: ChatMessage[], deletedMessageId: number): ChatMessage[] {
  return items
    .filter((item) => item.messageId !== deletedMessageId)
    .map((item) =>
      item.replyTo && item.replyTo.messageId === deletedMessageId
        ? { ...item, replyTo: null }
        : item,
    );
}

function mergeMessages(olderOrFresh: ChatMessage[], existing: ChatMessage[]): ChatMessage[] {
  const byId = new Map<number, ChatMessage>();
  const pendingOrFailed: ChatMessage[] = [];

  for (const item of [...olderOrFresh, ...existing]) {
    if (item.pending || item.failed) {
      pendingOrFailed.push(item);
      continue;
    }
    byId.set(item.messageId, item);
  }

  const confirmed = [...byId.values()].sort((a, b) => a.messageId - b.messageId);
  return [...confirmed, ...pendingOrFailed];
}

function buildPreview(body: string): string {
  const singleLine = body.replace(/\s+/g, " ").trim();
  const chars = Array.from(singleLine);
  return chars.length <= 160 ? singleLine : `${chars.slice(0, 159).join("")}…`;
}
