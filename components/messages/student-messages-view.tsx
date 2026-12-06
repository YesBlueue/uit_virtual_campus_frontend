"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  Check,
  CheckCheck,
  Copy,
  Forward,
  MessageSquarePlus,
  Pencil,
  Reply,
  Search,
  Send,
  Smile,
  Trash2,
  X,
} from "lucide-react";
import { EmojiPicker } from "./emoji-picker";
import { useAuth } from "@/components/auth/auth-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { formatAcademicGroup } from "@/lib/academic-groups";
import { ApiError } from "@/lib/api/client";
import { searchMessageContacts } from "@/lib/api/messages";
import { mediaUrl } from "@/lib/media";
import { useMessages } from "@/lib/messages";
import { OPEN_CHAT_PARAM } from "@/lib/messages-link";
import { formatNotificationTime } from "@/lib/notifications";
import type {
  ChatMessage,
  ConversationSummary,
  MessageContact,
  ReplyPreview,
} from "@/lib/types/messages";
import { cn } from "@/lib/utils";

const MAX_MESSAGE_LENGTH = 2000;
const MAX_FORWARD_TARGETS = 5;

export function StudentMessagesView() {
  const { user } = useAuth();
  const currentUserId = user?.userId ?? null;
  const {
    conversations,
    loadingConversations,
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
  } = useMessages();

  const [threadFilter, setThreadFilter] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [replyingTo, setReplyingTo] = useState<ReplyPreview | null>(null);
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [deletingMessage, setDeletingMessage] = useState<ChatMessage | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    message: ChatMessage;
    x?: number;
    y?: number;
  } | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<number | null>(null);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);

  // New chat modal state
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [contactQuery, setContactQuery] = useState("");
  const [contacts, setContacts] = useState<MessageContact[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [startingUserId, setStartingUserId] = useState<string | null>(null);

  // Forward modal state
  const [forwardingMessage, setForwardingMessage] = useState<ChatMessage | null>(null);
  const [forwardQuery, setForwardQuery] = useState("");
  const [forwardContacts, setForwardContacts] = useState<MessageContact[]>([]);
  const [loadingForwardContacts, setLoadingForwardContacts] = useState(false);
  const [selectedForwardConvIds, setSelectedForwardConvIds] = useState<number[]>([]);
  const [selectedForwardUserIds, setSelectedForwardUserIds] = useState<string[]>([]);
  const [forwardError, setForwardError] = useState<string | null>(null);
  const [forwarding, setForwarding] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const composerWrapperRef = useRef<HTMLDivElement>(null);
  const prevScrollHeightRef = useRef<number | null>(null);
  const lastConvRef = useRef<number | null>(null);
  const lastCountRef = useRef<number>(0);

  // Auto-select first conversation on desktop when none is selected yet.
  useEffect(() => {
    if (activeConversationId !== null || conversations.length === 0) return;
    if (typeof window !== "undefined" && window.innerWidth >= 768) {
      setActiveConversationId(conversations[0].conversationId);
    }
  }, [activeConversationId, conversations, setActiveConversationId]);

  useEffect(() => {
    return () => {
      setActiveConversationId(null);
    };
  }, [setActiveConversationId]);

  // Arrived with ?chat=ID (e.g. "Message" on a club page): open that chat.
  // After the two effects above, so it wins over the auto-select and survives
  // their reset when React re-runs effects (the ref keeps the id; the URL
  // param is gone by then).
  const requestedChat = useRef<number | null>(null);
  useEffect(() => {
    if (requestedChat.current === null) {
      requestedChat.current = Number(new URLSearchParams(window.location.search).get(OPEN_CHAT_PARAM)) || 0;
      if (requestedChat.current) window.history.replaceState(null, "", window.location.pathname);
    }
    if (requestedChat.current) setActiveConversationId(requestedChat.current);
  }, [setActiveConversationId]);

  useEffect(() => {
    if (!statusNotice) return;
    const timer = setTimeout(() => setStatusNotice(null), 2600);
    return () => clearTimeout(timer);
  }, [statusNotice]);

  useEffect(() => {
    if (highlightedMessageId === null) return;
    const timer = setTimeout(() => setHighlightedMessageId(null), 1600);
    return () => clearTimeout(timer);
  }, [highlightedMessageId]);

  useEffect(() => {
    if (!contextMenu) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setContextMenu(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [contextMenu]);

  const savedConversation = useMemo(
    () => conversations.find((c) => c.type === "SAVED") ?? null,
    [conversations],
  );

  const activeConversation = useMemo(
    () => conversations.find((c) => c.conversationId === activeConversationId) ?? null,
    [activeConversationId, conversations],
  );

  const activeThread = activeConversationId !== null ? threads[activeConversationId] : undefined;
  const activeMessages = useMemo(() => activeThread?.items ?? [], [activeThread?.items]);
  const isPeerTyping =
    activeConversationId !== null &&
    activeConversation?.type !== "SAVED" &&
    Boolean(typingByConversation[activeConversationId]);

  const directConversations = useMemo(
    () => conversations.filter((c) => c.type !== "SAVED"),
    [conversations],
  );

  const filteredDirectConversations = useMemo(() => {
    const q = threadFilter.trim().toLowerCase();
    if (!q) return directConversations;
    return directConversations.filter((conv) => {
      const name = conv.peer?.fullName?.toLowerCase() ?? "";
      const num = conv.peer?.studentNumber?.toLowerCase() ?? "";
      return name.includes(q) || num.includes(q);
    });
  }, [directConversations, threadFilter]);

  const showSavedRowInSidebar = useMemo(() => {
    const q = threadFilter.trim().toLowerCase();
    return !q || "saved messages".includes(q);
  }, [threadFilter]);

  // Preserve scroll position when prepending older messages; scroll to bottom on new messages/switch.
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    if (prevScrollHeightRef.current !== null) {
      const delta = container.scrollHeight - prevScrollHeightRef.current;
      container.scrollTop = delta;
      prevScrollHeightRef.current = null;
      lastCountRef.current = activeMessages.length;
      return;
    }

    const switchedConversation = lastConvRef.current !== activeConversationId;
    const messageAppended = activeMessages.length > lastCountRef.current;
    const distanceFromBottom = container.scrollHeight - container.scrollTop - container.clientHeight;

    if (switchedConversation || (messageAppended && distanceFromBottom < 180)) {
      container.scrollTop = container.scrollHeight;
    }

    lastConvRef.current = activeConversationId;
    lastCountRef.current = activeMessages.length;
  }, [activeConversationId, activeMessages.length]);

  // Debounced contact search for "New message" modal.
  useEffect(() => {
    if (!newChatOpen) return;
    let active = true;
    const timer = setTimeout(() => {
      setLoadingContacts(true);
      setContactError(null);
      searchMessageContacts(contactQuery)
        .then((list) => {
          if (active) setContacts(list);
        })
        .catch((err) => {
          if (active) {
            setContactError(err instanceof ApiError ? err.message : "Could not load students.");
            setContacts([]);
          }
        })
        .finally(() => {
          if (active) setLoadingContacts(false);
        });
    }, 220);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [contactQuery, newChatOpen]);

  // Debounced contact search for "Forward" modal.
  useEffect(() => {
    if (!forwardingMessage) return;
    let active = true;
    const timer = setTimeout(() => {
      setLoadingForwardContacts(true);
      searchMessageContacts(forwardQuery)
        .then((list) => {
          if (active) setForwardContacts(list);
        })
        .catch(() => {
          if (active) setForwardContacts([]);
        })
        .finally(() => {
          if (active) setLoadingForwardContacts(false);
        });
    }, 220);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [forwardQuery, forwardingMessage]);

  const selectConversation = (conversationId: number | null) => {
    setReplyingTo(null);
    setEditingMessage(null);
    setContextMenu(null);
    setEmojiPickerOpen(false);
    setSendError(null);
    setDraft("");
    setActiveConversationId(conversationId);
  };

  const handleOpenSavedMessages = async () => {
    try {
      const saved = await openSavedMessages();
      selectConversation(saved.conversationId);
    } catch (err) {
      setSendError(err instanceof ApiError ? err.message : "Could not open Saved Messages.");
    }
  };

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (sendError) setSendError(null);
    if (!editingMessage && activeConversationId !== null && value.trim().length > 0) {
      sendTyping(activeConversationId);
    }
  };

  const handleInsertEmoji = (emoji: string) => {
    const input = composerWrapperRef.current?.querySelector("input");
    const start = input?.selectionStart ?? draft.length;
    const end = input?.selectionEnd ?? draft.length;
    const nextValue = `${draft.slice(0, start)}${emoji}${draft.slice(end)}`;
    if (nextValue.length > MAX_MESSAGE_LENGTH) return;
    setDraft(nextValue);
    if (sendError) setSendError(null);
    if (!editingMessage && activeConversationId !== null && nextValue.trim().length > 0) {
      sendTyping(activeConversationId);
    }
    requestAnimationFrame(() => {
      const el = composerWrapperRef.current?.querySelector("input");
      if (!el) return;
      el.focus();
      const cursor = start + emoji.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleStartReply = (message: ChatMessage) => {
    if (message.pending || message.failed) return;
    setEditingMessage(null);
    setContextMenu(null);
    setReplyingTo({
      messageId: message.messageId,
      senderId: message.senderId,
      senderName: resolveSenderLabel(message.senderId, activeConversation, currentUserId, user?.fullName),
      bodyPreview: buildSnippet(message.body),
    });
    composerWrapperRef.current?.querySelector("input")?.focus();
  };

  const handleStartEdit = (message: ChatMessage) => {
    if (message.pending || message.failed || message.senderId !== currentUserId) return;
    setReplyingTo(null);
    setContextMenu(null);
    setEditingMessage(message);
    setDraft(message.body);
    setSendError(null);
    composerWrapperRef.current?.querySelector("input")?.focus();
  };

  const handleCopyMessage = async (message: ChatMessage) => {
    setContextMenu(null);
    const copied = await copyTextToClipboard(message.body);
    if (copied) {
      setStatusNotice("Message copied");
    } else {
      setSendError("Could not copy message to clipboard.");
    }
  };

  const handleCancelComposerMode = () => {
    if (editingMessage) {
      setEditingMessage(null);
      setDraft("");
    }
    if (replyingTo) {
      setReplyingTo(null);
    }
    setSendError(null);
  };

  const handleSaveToSaved = async (message: ChatMessage) => {
    if (activeConversationId === null || message.pending || message.failed) return;
    setContextMenu(null);
    try {
      await saveMessageToSaved(activeConversationId, message.messageId);
      setStatusNotice("Saved to Saved Messages");
    } catch (err) {
      setSendError(err instanceof ApiError ? err.message : "Could not save message.");
    }
  };

  const handleOpenForward = (message: ChatMessage) => {
    if (message.pending || message.failed) return;
    setContextMenu(null);
    setForwardingMessage(message);
    setForwardQuery("");
    setSelectedForwardConvIds([]);
    setSelectedForwardUserIds([]);
    setForwardError(null);
  };

  const handleOpenDelete = (message: ChatMessage) => {
    if (message.pending || message.failed || message.senderId !== currentUserId) return;
    setContextMenu(null);
    setDeleteError(null);
    setDeletingMessage(message);
  };

  const handleConfirmDelete = async () => {
    if (!deletingMessage || activeConversationId === null || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    const targetId = deletingMessage.messageId;
    try {
      await deleteMessage(activeConversationId, targetId);
      if (editingMessage?.messageId === targetId) {
        setEditingMessage(null);
        setDraft("");
      }
      if (replyingTo?.messageId === targetId) {
        setReplyingTo(null);
      }
      setDeletingMessage(null);
      setStatusNotice("Message deleted");
    } catch (err) {
      setDeleteError(err instanceof ApiError ? err.message : "Failed to delete message.");
    } finally {
      setDeleting(false);
    }
  };

  const handleSendOrSaveEdit = async () => {
    if (activeConversationId === null || sending) return;
    const trimmed = draft.trim();
    if (!trimmed || trimmed.length > MAX_MESSAGE_LENGTH) return;

    setSendError(null);
    setSending(true);

    if (editingMessage) {
      const targetMessage = editingMessage;
      try {
        await editMessage(activeConversationId, targetMessage.messageId, trimmed);
        setEditingMessage(null);
        setDraft("");
      } catch (err) {
        setSendError(err instanceof ApiError ? err.message : "Failed to update message.");
      } finally {
        setSending(false);
      }
      return;
    }

    const currentReply = replyingTo;
    setDraft("");
    setReplyingTo(null);
    try {
      await sendMessage(activeConversationId, trimmed, currentReply);
      requestAnimationFrame(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
      });
    } catch (err) {
      setSendError(err instanceof ApiError ? err.message : "Failed to send message.");
    } finally {
      setSending(false);
    }
  };

  const handleJumpToMessage = (messageId: number) => {
    const container = scrollRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(`[data-message-id="${messageId}"]`);
    if (!target) {
      setStatusNotice("Original message isn't loaded yet — load older messages to view it.");
      return;
    }
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedMessageId(messageId);
  };

  const handleLoadOlder = async () => {
    if (activeConversationId === null || !scrollRef.current) return;
    prevScrollHeightRef.current = scrollRef.current.scrollHeight;
    await loadOlderMessages(activeConversationId);
  };

  const handleStartChat = async (contact: MessageContact) => {
    if (startingUserId) return;
    setStartingUserId(contact.userId);
    setContactError(null);
    try {
      const conv = await startConversation(contact.userId);
      setNewChatOpen(false);
      setContactQuery("");
      selectConversation(conv.conversationId);
    } catch (err) {
      setContactError(err instanceof ApiError ? err.message : "Could not start conversation.");
    } finally {
      setStartingUserId(null);
    }
  };

  const totalForwardSelected = selectedForwardConvIds.length + selectedForwardUserIds.length;

  const toggleForwardConversation = (conversationId: number) => {
    setForwardError(null);
    setSelectedForwardConvIds((prev) => {
      if (prev.includes(conversationId)) {
        return prev.filter((id) => id !== conversationId);
      }
      if (prev.length + selectedForwardUserIds.length >= MAX_FORWARD_TARGETS) {
        setForwardError(`You can forward to at most ${MAX_FORWARD_TARGETS} chats at once.`);
        return prev;
      }
      return [...prev, conversationId];
    });
  };

  const toggleForwardUser = (userId: string) => {
    setForwardError(null);
    setSelectedForwardUserIds((prev) => {
      if (prev.includes(userId)) {
        return prev.filter((id) => id !== userId);
      }
      if (selectedForwardConvIds.length + prev.length >= MAX_FORWARD_TARGETS) {
        setForwardError(`You can forward to at most ${MAX_FORWARD_TARGETS} chats at once.`);
        return prev;
      }
      return [...prev, userId];
    });
  };

  const handleConfirmForward = async () => {
    if (!forwardingMessage || activeConversationId === null || forwarding || totalForwardSelected === 0) {
      return;
    }
    setForwarding(true);
    setForwardError(null);
    try {
      await forwardMessage({
        sourceConversationId: activeConversationId,
        sourceMessageId: forwardingMessage.messageId,
        targetConversationIds: selectedForwardConvIds,
        targetRecipientUserIds: selectedForwardUserIds,
      });
      setForwardingMessage(null);
      setStatusNotice(
        totalForwardSelected === 1 ? "Message forwarded" : `Forwarded to ${totalForwardSelected} chats`,
      );
    } catch (err) {
      setForwardError(err instanceof ApiError ? err.message : "Failed to forward message.");
    } finally {
      setForwarding(false);
    }
  };

  const forwardModalConversations = useMemo(() => {
    const q = forwardQuery.trim().toLowerCase();
    return conversations.filter((conv) => {
      if (!q) return true;
      if (conv.type === "SAVED") return "saved messages".includes(q);
      const name = conv.peer?.fullName?.toLowerCase() ?? "";
      const num = conv.peer?.studentNumber?.toLowerCase() ?? "";
      return name.includes(q) || num.includes(q);
    });
  }, [conversations, forwardQuery]);

  const existingPeerUserIds = useMemo(() => {
    const ids = new Set<string>();
    for (const conv of conversations) {
      if (conv.peer) ids.add(conv.peer.userId);
    }
    return ids;
  }, [conversations]);

  const extraForwardContacts = useMemo(
    () => forwardContacts.filter((c) => !existingPeerUserIds.has(c.userId)),
    [existingPeerUserIds, forwardContacts],
  );

  return (
    <div className="flex h-full border-t border-(--border-default) bg-gray-0">
      {/* Left pane: conversations */}
      <aside
        className={cn(
          "w-full shrink-0 flex-col border-r border-(--border-default) bg-gray-0 md:flex md:w-[320px]",
          activeConversation ? "hidden" : "flex",
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-(--border-default) px-4 py-3">
          <h1 className="text-h3 font-semibold text-heading">Messages</h1>
          <Button
            size="sm"
            variant="secondary"
            iconLeft={<MessageSquarePlus size={15} />}
            onClick={() => setNewChatOpen(true)}
          >
            New chat
          </Button>
        </div>

        <div className="border-b border-(--border-default) p-3">
          <Input
            aria-label="Filter conversations"
            placeholder="Filter chats..."
            value={threadFilter}
            onChange={(e) => setThreadFilter(e.target.value)}
            icon={<Search size={15} />}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {showSavedRowInSidebar && (
            <SavedMessagesRow
              conversation={savedConversation}
              active={
                savedConversation !== null &&
                savedConversation.conversationId === activeConversationId
              }
              onSelect={() => void handleOpenSavedMessages()}
            />
          )}

          {loadingConversations ? (
            <div className="p-4 text-small text-muted">Loading conversations…</div>
          ) : filteredDirectConversations.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-5 py-8 text-center">
              <p className="text-body text-muted">
                {directConversations.length === 0
                  ? "No student chats yet. Start a 1-on-1 chat with a classmate."
                  : "No conversations match that filter."}
              </p>
              {directConversations.length === 0 && (
                <Button size="sm" onClick={() => setNewChatOpen(true)}>
                  Start a chat
                </Button>
              )}
            </div>
          ) : (
            filteredDirectConversations.map((conv) => (
              <ConversationRow
                key={conv.conversationId}
                conversation={conv}
                currentUserId={currentUserId}
                active={conv.conversationId === activeConversationId}
                isTyping={Boolean(typingByConversation[conv.conversationId])}
                onSelect={() => selectConversation(conv.conversationId)}
              />
            ))
          )}
        </div>
      </aside>

      {/* Right pane: active thread */}
      <section
        className={cn(
          "min-w-0 flex-1 flex-col bg-gray-0 md:flex",
          activeConversation ? "flex" : "hidden",
        )}
      >
        {!activeConversation ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-h3 font-semibold text-heading">Student Messages</p>
            <p className="max-w-sm text-body text-muted">
              Select a conversation on the left, open Saved Messages, or start a new chat with any
              UIT student.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                variant="secondary"
                iconLeft={<Bookmark size={16} />}
                onClick={() => void handleOpenSavedMessages()}
              >
                Saved Messages
              </Button>
              <Button
                iconLeft={<MessageSquarePlus size={16} />}
                onClick={() => setNewChatOpen(true)}
              >
                New chat
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* Fixed-height header so typing status never shifts message layout */}
            <div className="flex h-16 shrink-0 items-center gap-3 border-b border-(--border-default) px-4 md:px-6">
              <button
                type="button"
                aria-label="Back to conversations"
                onClick={() => selectConversation(null)}
                className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-control text-ink hover:bg-gray-50 md:hidden"
              >
                <ArrowLeft size={18} />
              </button>
              {activeConversation.type === "SAVED" ? (
                <SavedAvatar />
              ) : (
                <ContactAvatar contact={activeConversation.peer} />
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate text-body font-semibold text-heading">
                  {getConversationTitle(activeConversation)}
                </div>
                <div
                  className={cn(
                    "truncate text-small",
                    isPeerTyping ? "font-medium text-brand-600" : "text-muted",
                  )}
                >
                  {activeConversation.type === "SAVED"
                    ? "Your personal notes & saved messages"
                    : isPeerTyping
                      ? "Typing…"
                      : formatPeerSubtitle(activeConversation.peer)}
                </div>
              </div>
            </div>

            <div
              ref={scrollRef}
              className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto bg-gray-50/40 p-3 md:gap-3 md:bg-gray-0 md:p-6"
            >
              {activeThread?.hasMore && (
                <div className="flex justify-center pb-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={activeThread.loadingOlder}
                    onClick={handleLoadOlder}
                  >
                    {activeThread.loadingOlder ? "Loading older…" : "Load older messages"}
                  </Button>
                </div>
              )}

              {activeThread?.loading && activeMessages.length === 0 ? (
                <div className="m-auto text-body text-muted">Loading messages…</div>
              ) : activeMessages.length === 0 ? (
                <div className="m-auto max-w-sm text-center text-body text-muted">
                  {activeConversation.type === "SAVED"
                    ? "Write a personal note or save messages from any chat to keep them here."
                    : `Say hello to ${activeConversation.peer?.fullName ?? "your classmate"}!`}
                </div>
              ) : (
                activeMessages.map((msg) => (
                  <LiveMessageBubble
                    key={msg.clientKey ?? msg.messageId}
                    message={msg}
                    own={msg.senderId === currentUserId}
                    isSavedThread={activeConversation.type === "SAVED"}
                    highlighted={highlightedMessageId === msg.messageId}
                    seen={
                      activeConversation.type !== "SAVED" &&
                      activeConversation.peerLastReadMessageId !== null &&
                      activeConversation.peerLastReadMessageId >= msg.messageId
                    }
                    onOpenMenu={(coords) => setContextMenu({ message: msg, ...coords })}
                    onReply={() => handleStartReply(msg)}
                    onCopy={() => void handleCopyMessage(msg)}
                    onEdit={() => handleStartEdit(msg)}
                    onDelete={() => handleOpenDelete(msg)}
                    onSave={() => void handleSaveToSaved(msg)}
                    onForward={() => handleOpenForward(msg)}
                    onClickQuote={(targetId) => handleJumpToMessage(targetId)}
                  />
                ))
              )}
            </div>

            {statusNotice && (
              <div className="px-4 pt-2">
                <Alert tone="success">{statusNotice}</Alert>
              </div>
            )}

            {sendError && (
              <div className="px-4 pt-2">
                <Alert tone="error">{sendError}</Alert>
              </div>
            )}

            {(replyingTo || editingMessage) && (
              <div className="flex items-center gap-3 border-t border-(--border-default) bg-gray-50 px-4 py-2">
                <div className="h-8 w-0.5 shrink-0 rounded-full bg-brand-500" />
                {editingMessage ? (
                  <Pencil size={15} className="shrink-0 text-brand-600" />
                ) : (
                  <Reply size={15} className="shrink-0 text-brand-600" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-small font-semibold text-brand-700">
                    {editingMessage ? "Editing message" : `Replying to ${replyingTo?.senderName}`}
                  </div>
                  <div className="truncate text-small text-muted">
                    {editingMessage ? editingMessage.body : replyingTo?.bodyPreview}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Cancel"
                  onClick={handleCancelComposerMode}
                  className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-control text-icon-muted hover:bg-gray-100 hover:text-ink"
                >
                  <X size={15} />
                </button>
              </div>
            )}

            <div
              ref={composerWrapperRef}
              className="relative flex shrink-0 items-center gap-2 border-t border-(--border-default) bg-gray-0 px-3 py-2.5 md:p-4"
            >
              {emojiPickerOpen && (
                <EmojiPicker
                  onSelect={handleInsertEmoji}
                  onClose={() => setEmojiPickerOpen(false)}
                />
              )}
              <div className="flex h-10 min-w-0 flex-1 items-center gap-1 rounded-full border border-(--border-default) bg-gray-0 px-2 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20 md:h-9 md:rounded-control">
                <button
                  type="button"
                  data-emoji-toggle
                  aria-label="Choose emoji"
                  title="Emoji"
                  onClick={() => setEmojiPickerOpen((open) => !open)}
                  className={cn(
                    "grid size-7 shrink-0 cursor-pointer place-items-center rounded-full transition-colors",
                    emojiPickerOpen
                      ? "bg-brand-50 text-brand-600"
                      : "text-icon-muted hover:bg-gray-100 hover:text-ink",
                  )}
                >
                  <Smile size={18} />
                </button>
                <input
                  type="text"
                  placeholder={
                    editingMessage
                      ? "Edit your message"
                      : activeConversation.type === "SAVED"
                        ? "Write a note to yourself..."
                        : "Message"
                  }
                  value={draft}
                  maxLength={MAX_MESSAGE_LENGTH}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape" && (editingMessage || replyingTo)) {
                      e.preventDefault();
                      handleCancelComposerMode();
                      return;
                    }
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      setEmojiPickerOpen(false);
                      void handleSendOrSaveEdit();
                    }
                  }}
                  className="h-full min-w-0 flex-1 bg-transparent pr-2 text-body text-heading outline-none! placeholder:text-muted focus:outline-none! focus-visible:outline-none!"
                />
              </div>
              <button
                type="button"
                aria-label={editingMessage ? "Save edit" : "Send message"}
                disabled={!draft.trim() || sending || draft.trim().length > MAX_MESSAGE_LENGTH}
                onClick={() => {
                  setEmojiPickerOpen(false);
                  void handleSendOrSaveEdit();
                }}
                className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-brand-500 text-white hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50 md:hidden"
              >
                {editingMessage ? <Check size={18} /> : <Send size={18} />}
              </button>
              <div className="hidden shrink-0 md:block">
                <Button
                  iconLeft={editingMessage ? <Check size={16} /> : <Send size={16} />}
                  disabled={!draft.trim() || sending || draft.trim().length > MAX_MESSAGE_LENGTH}
                  onClick={() => {
                    setEmojiPickerOpen(false);
                    void handleSendOrSaveEdit();
                  }}
                >
                  {editingMessage ? "Save" : "Send"}
                </Button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* New message modal */}
      <Modal
        open={newChatOpen}
        title="New message"
        description="Find a UIT student by name or student number."
        onClose={() => {
          setNewChatOpen(false);
          setContactQuery("");
          setContactError(null);
        }}
      >
        <div className="flex flex-col gap-3 pb-6">
          <Input
            aria-label="Search students"
            placeholder="Search by name or TNT-..."
            value={contactQuery}
            onChange={(e) => setContactQuery(e.target.value)}
            icon={<Search size={15} />}
          />

          {contactError && <Alert tone="error">{contactError}</Alert>}

          <div className="max-h-72 divide-y divide-(--border-default) overflow-y-auto rounded-card border border-(--border-default)">
            {loadingContacts ? (
              <div className="p-4 text-center text-small text-muted">Searching students…</div>
            ) : contacts.length === 0 ? (
              <div className="p-4 text-center text-small text-muted">No matching students found.</div>
            ) : (
              contacts.map((contact) => (
                <button
                  key={contact.userId}
                  type="button"
                  disabled={startingUserId === contact.userId}
                  onClick={() => void handleStartChat(contact)}
                  className="flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left hover:bg-gray-50 disabled:opacity-60"
                >
                  <ContactAvatar contact={contact} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-body font-medium text-heading">
                      {contact.fullName ?? contact.studentNumber ?? "UIT Student"}
                    </div>
                    <div className="truncate text-small text-muted">
                      {formatPeerSubtitle(contact)}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </Modal>

      {/* Forward message modal */}
      <Modal
        open={forwardingMessage !== null}
        title="Forward message"
        description={`Choose up to ${MAX_FORWARD_TARGETS} chats or students (${totalForwardSelected}/${MAX_FORWARD_TARGETS} selected).`}
        onClose={() => {
          setForwardingMessage(null);
          setForwardQuery("");
          setForwardError(null);
        }}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setForwardingMessage(null);
                setForwardQuery("");
                setForwardError(null);
              }}
            >
              Cancel
            </Button>
            <Button
              iconLeft={<Forward size={15} />}
              disabled={totalForwardSelected === 0 || forwarding}
              onClick={() => void handleConfirmForward()}
            >
              {forwarding ? "Forwarding…" : "Forward"}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3 pb-2">
          {forwardingMessage && (
            <div className="rounded-card border border-(--border-default) bg-gray-50 px-3 py-2 text-small text-ink">
              <span className="font-medium text-muted">Message: </span>
              <span className="line-clamp-2">{forwardingMessage.body}</span>
            </div>
          )}

          <Input
            aria-label="Search chats or students to forward to"
            placeholder="Search chats or students..."
            value={forwardQuery}
            onChange={(e) => setForwardQuery(e.target.value)}
            icon={<Search size={15} />}
          />

          {forwardError && <Alert tone="error">{forwardError}</Alert>}

          <div className="max-h-64 divide-y divide-(--border-default) overflow-y-auto rounded-card border border-(--border-default)">
            {!savedConversation && (!forwardQuery.trim() || "saved messages".includes(forwardQuery.trim().toLowerCase())) && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    const saved = await openSavedMessages();
                    toggleForwardConversation(saved.conversationId);
                  } catch {
                    setForwardError("Could not initialize Saved Messages.");
                  }
                }}
                className="flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left hover:bg-gray-50"
              >
                <SavedAvatar size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-body font-medium text-heading">Saved Messages</div>
                  <div className="truncate text-small text-muted">Save for yourself</div>
                </div>
              </button>
            )}

            {forwardModalConversations.map((conv) => {
              const selected = selectedForwardConvIds.includes(conv.conversationId);
              return (
                <button
                  key={`conv-${conv.conversationId}`}
                  type="button"
                  onClick={() => toggleForwardConversation(conv.conversationId)}
                  className={cn(
                    "flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left",
                    selected ? "bg-brand-50" : "hover:bg-gray-50",
                  )}
                >
                  {conv.type === "SAVED" ? (
                    <SavedAvatar size="sm" />
                  ) : (
                    <ContactAvatar contact={conv.peer} />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-body font-medium text-heading">
                      {getConversationTitle(conv)}
                    </div>
                    <div className="truncate text-small text-muted">
                      {conv.type === "SAVED"
                        ? "Personal notes & saved messages"
                        : formatPeerSubtitle(conv.peer)}
                    </div>
                  </div>
                  <SelectionCheck selected={selected} />
                </button>
              );
            })}

            {loadingForwardContacts ? (
              <div className="p-3 text-center text-small text-muted">Searching students…</div>
            ) : (
              extraForwardContacts.map((contact) => {
                const selected = selectedForwardUserIds.includes(contact.userId);
                return (
                  <button
                    key={`user-${contact.userId}`}
                    type="button"
                    onClick={() => toggleForwardUser(contact.userId)}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left",
                      selected ? "bg-brand-50" : "hover:bg-gray-50",
                    )}
                  >
                    <ContactAvatar contact={contact} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-body font-medium text-heading">
                        {contact.fullName ?? contact.studentNumber ?? "UIT Student"}
                      </div>
                      <div className="truncate text-small text-muted">
                        {formatPeerSubtitle(contact)}
                      </div>
                    </div>
                    <SelectionCheck selected={selected} />
                  </button>
                );
              })
            )}

            {forwardModalConversations.length === 0 &&
              extraForwardContacts.length === 0 &&
              !loadingForwardContacts && (
                <div className="p-4 text-center text-small text-muted">No matching chats or students.</div>
              )}
          </div>
        </div>
      </Modal>

      {/* Delete message confirmation modal */}
      <Modal
        open={deletingMessage !== null}
        title="Delete message?"
        description="This removes the message for everyone in this chat."
        onClose={() => {
          if (deleting) return;
          setDeletingMessage(null);
          setDeleteError(null);
        }}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={deleting}
              onClick={() => {
                setDeletingMessage(null);
                setDeleteError(null);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              iconLeft={<Trash2 size={15} />}
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              {deleting ? "Deleting…" : "Delete"}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3 pb-2">
          {deletingMessage && (
            <div className="rounded-card border border-(--border-default) bg-gray-50 px-3 py-2 text-small text-ink">
              <span className="line-clamp-3">{deletingMessage.body}</span>
            </div>
          )}
          {deleteError && <Alert tone="error">{deleteError}</Alert>}
        </div>
      </Modal>

      {/* Telegram-style message context menu (phone tap & desktop right-click) */}
      {contextMenu && (
        <TelegramMessageMenu
          message={contextMenu.message}
          own={contextMenu.message.senderId === currentUserId}
          isSavedThread={activeConversation?.type === "SAVED"}
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={() => setContextMenu(null)}
          onReply={() => handleStartReply(contextMenu.message)}
          onCopy={() => void handleCopyMessage(contextMenu.message)}
          onEdit={() => handleStartEdit(contextMenu.message)}
          onSave={() => void handleSaveToSaved(contextMenu.message)}
          onForward={() => handleOpenForward(contextMenu.message)}
          onDelete={() => handleOpenDelete(contextMenu.message)}
        />
      )}
    </div>
  );
}

function SavedMessagesRow({
  conversation,
  active,
  onSelect,
}: {
  conversation: ConversationSummary | null;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex w-full cursor-pointer items-center gap-3 border-b border-(--border-default) px-4 py-3 text-left transition-colors",
        active ? "bg-brand-50" : "hover:bg-gray-50",
      )}
    >
      <SavedAvatar />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-body font-medium text-heading">Saved Messages</span>
          {conversation?.lastMessageAt && (
            <span className="shrink-0 text-small text-muted">
              {formatNotificationTime(conversation.lastMessageAt)}
            </span>
          )}
        </div>
        <div className="mt-0.5 truncate text-small text-muted">
          {conversation?.lastMessagePreview ?? "Save messages or write notes"}
        </div>
      </div>
    </button>
  );
}

function ConversationRow({
  conversation,
  currentUserId,
  active,
  isTyping,
  onSelect,
}: {
  conversation: ConversationSummary;
  currentUserId: string | null;
  active: boolean;
  isTyping: boolean;
  onSelect: () => void;
}) {
  const { peer, lastMessageAt, lastMessagePreview, lastSenderId, unreadCount } = conversation;
  const previewText = isTyping
    ? "Typing…"
    : lastMessagePreview
      ? lastSenderId === currentUserId
        ? `You: ${lastMessagePreview}`
        : lastMessagePreview
      : "No messages yet";

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex w-full cursor-pointer items-center gap-3 border-b border-(--border-default) px-4 py-3 text-left transition-colors",
        active ? "bg-brand-50" : "hover:bg-gray-50",
      )}
    >
      <ContactAvatar contact={peer} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-body font-medium text-heading">
            {getConversationTitle(conversation)}
          </span>
          {lastMessageAt && (
            <span className="shrink-0 text-small text-muted">
              {formatNotificationTime(lastMessageAt)}
            </span>
          )}
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <span
            className={cn(
              "truncate text-small",
              isTyping
                ? "font-medium text-brand-600"
                : unreadCount > 0
                  ? "font-medium text-heading"
                  : "text-muted",
            )}
          >
            {previewText}
          </span>
          {unreadCount > 0 && (
            <span className="grid min-w-5 shrink-0 place-items-center rounded-full bg-brand-500 px-1.5 text-[11px] leading-5 font-medium text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

function LiveMessageBubble({
  message,
  own,
  isSavedThread,
  highlighted,
  seen,
  onOpenMenu,
  onReply,
  onCopy,
  onEdit,
  onDelete,
  onSave,
  onForward,
  onClickQuote,
}: {
  message: ChatMessage;
  own: boolean;
  isSavedThread: boolean;
  highlighted: boolean;
  seen: boolean;
  onOpenMenu: (coords?: { x: number; y: number }) => void;
  onReply: () => void;
  onCopy: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onSave: () => void;
  onForward: () => void;
  onClickQuote: (targetMessageId: number) => void;
}) {
  const canAct = !message.pending && !message.failed;
  const timeText = message.pending
    ? "Sending…"
    : message.failed
      ? "Failed"
      : formatClockTime(message.createdAt);

  const actionsBar = canAct ? (
    <div
      className={cn(
        "hidden shrink-0 items-center gap-0.5 rounded-full border border-(--border-default) bg-gray-0 px-1 py-0.5 shadow-xs transition-opacity md:flex",
        "pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100",
      )}
    >
      <ActionIconButton label="Reply" onClick={onReply}>
        <Reply size={14} />
      </ActionIconButton>
      <ActionIconButton label="Copy" onClick={onCopy}>
        <Copy size={14} />
      </ActionIconButton>
      {own && (
        <ActionIconButton label="Edit" onClick={onEdit}>
          <Pencil size={14} />
        </ActionIconButton>
      )}
      {own && (
        <ActionIconButton label="Delete" onClick={onDelete}>
          <Trash2 size={14} />
        </ActionIconButton>
      )}
      {!isSavedThread && (
        <ActionIconButton label="Save to Saved Messages" onClick={onSave}>
          <Bookmark size={14} />
        </ActionIconButton>
      )}
      <ActionIconButton label="Forward" onClick={onForward}>
        <Forward size={14} />
      </ActionIconButton>
    </div>
  ) : null;

  return (
    <div
      data-message-id={message.messageId}
      className={cn(
        "group flex flex-col gap-1 rounded-2xl transition-shadow",
        own ? "items-end" : "items-start",
        highlighted && "ring-2 ring-brand-400 ring-offset-2",
      )}
    >
      <div className={cn("flex max-w-full items-center gap-1.5", own ? "flex-row" : "flex-row-reverse")}>
        {actionsBar}
        <div
          onClick={() => {
            if (!canAct) return;
            if (typeof window !== "undefined" && window.innerWidth < 768) {
              onOpenMenu();
            }
          }}
          onContextMenu={(e) => {
            if (!canAct) return;
            e.preventDefault();
            onOpenMenu({ x: e.clientX, y: e.clientY });
          }}
          className={cn(
            "max-w-[82vw] cursor-pointer rounded-2xl px-3.5 py-2 text-body whitespace-pre-wrap break-words shadow-xs md:max-w-[520px] md:cursor-default",
            own
              ? "rounded-br-xs bg-brand-500 text-white"
              : "rounded-bl-xs border border-(--border-default) bg-gray-0 text-ink md:bg-gray-50",
            message.pending && "opacity-75",
          )}
        >
          {message.forwardedFromName && (
            <div
              className={cn(
                "mb-1 flex items-center gap-1 text-[12px] font-medium",
                own ? "text-white/85" : "text-brand-600",
              )}
            >
              <Forward size={12} />
              <span>Forwarded from {message.forwardedFromName}</span>
            </div>
          )}

          {message.replyTo && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClickQuote(message.replyTo!.messageId);
              }}
              className={cn(
                "mb-1.5 flex w-full cursor-pointer flex-col rounded-control border-l-2 px-2.5 py-1 text-left text-[12px]",
                own
                  ? "border-white/80 bg-white/15 text-white hover:bg-white/20"
                  : "border-brand-500 bg-gray-100 text-ink hover:bg-gray-200/70",
              )}
            >
              <span className="truncate font-semibold">{message.replyTo.senderName}</span>
              <span className={cn("line-clamp-2", own ? "text-white/90" : "text-muted")}>
                {message.replyTo.bodyPreview}
              </span>
            </button>
          )}

          <span className={isShortEmojiOnly(message.body) ? "text-[28px] leading-snug" : undefined}>
            {message.body}
          </span>

          <div
            className={cn(
              "mt-1 flex items-center justify-end gap-1 text-[11px] leading-none select-none",
              message.failed
                ? own
                  ? "text-white/95 underline"
                  : "text-error"
                : own
                  ? "text-white/80"
                  : "text-muted",
            )}
          >
            {message.editedAt && <span>edited</span>}
            <span>{timeText}</span>
            {own && !message.pending && !message.failed && !isSavedThread && (
              seen ? <CheckCheck size={14} className="shrink-0" /> : <Check size={13} className="shrink-0" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function TelegramMessageMenu({
  message,
  own,
  isSavedThread,
  x,
  y,
  onClose,
  onReply,
  onCopy,
  onEdit,
  onSave,
  onForward,
  onDelete,
}: {
  message: ChatMessage;
  own: boolean;
  isSavedThread: boolean;
  x?: number;
  y?: number;
  onClose: () => void;
  onReply: () => void;
  onCopy: () => void;
  onEdit: () => void;
  onSave: () => void;
  onForward: () => void;
  onDelete: () => void;
}) {
  const positioned = x !== undefined && y !== undefined && typeof window !== "undefined";
  const left = positioned ? Math.max(12, Math.min(x, window.innerWidth - 248)) : undefined;
  const top = positioned ? Math.max(12, Math.min(y, window.innerHeight - 310)) : undefined;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Message actions"
      onClick={onClose}
      className={cn(
        "fixed inset-0 z-50",
        positioned
          ? "bg-transparent"
          : "flex flex-col items-center justify-center gap-3 bg-gray-900/35 p-4 backdrop-blur-[2px]",
      )}
    >
      {!positioned && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "w-full max-w-sm rounded-2xl px-4 py-2.5 text-body shadow-md",
            own
              ? "bg-brand-500 text-white"
              : "border border-(--border-default) bg-gray-0 text-ink",
          )}
        >
          <div className="line-clamp-4 whitespace-pre-wrap break-words">{message.body}</div>
        </div>
      )}

      <div
        onClick={(e) => e.stopPropagation()}
        style={positioned ? { position: "fixed", left, top } : undefined}
        className="w-60 overflow-hidden rounded-2xl border border-(--border-default) bg-gray-0 py-1.5 shadow-lg"
      >
        <MenuActionRow icon={<Reply size={17} />} label="Reply" onClick={onReply} />
        <MenuActionRow icon={<Copy size={17} />} label="Copy" onClick={onCopy} />
        {own && <MenuActionRow icon={<Pencil size={17} />} label="Edit" onClick={onEdit} />}
        {!isSavedThread && (
          <MenuActionRow icon={<Bookmark size={17} />} label="Save" onClick={onSave} />
        )}
        <MenuActionRow icon={<Forward size={17} />} label="Forward" onClick={onForward} />
        {own && (
          <MenuActionRow
            icon={<Trash2 size={17} />}
            label="Delete"
            destructive
            onClick={onDelete}
          />
        )}
      </div>
    </div>
  );
}

function MenuActionRow({
  icon,
  label,
  destructive,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  destructive?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left text-body transition-colors hover:bg-gray-50",
        destructive ? "text-error" : "text-heading",
      )}
    >
      <span className={destructive ? "text-error" : "text-icon-muted"}>{icon}</span>
      <span>{label}</span>
    </button>
  );
}

function ActionIconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="grid size-7 cursor-pointer place-items-center rounded-full text-icon-muted hover:bg-gray-100 hover:text-ink"
    >
      {children}
    </button>
  );
}

function SelectionCheck({ selected }: { selected: boolean }) {
  return (
    <span
      className={cn(
        "grid size-5 shrink-0 place-items-center rounded-full border",
        selected
          ? "border-brand-500 bg-brand-500 text-white"
          : "border-(--border-default) bg-gray-0",
      )}
    >
      {selected && <Check size={12} />}
    </span>
  );
}

function SavedAvatar({ size = "md" }: { size?: "sm" | "md" }) {
  return (
    <div
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-brand-500 text-white",
        size === "sm" ? "size-8" : "size-9",
      )}
    >
      <Bookmark size={size === "sm" ? 15 : 17} />
    </div>
  );
}

function ContactAvatar({ contact }: { contact: MessageContact | null }) {
  const imageSrc = mediaUrl(contact?.profileImage);
  if (imageSrc) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={imageSrc}
        alt={contact?.fullName ?? "Student avatar"}
        className="size-9 shrink-0 rounded-full object-cover"
      />
    );
  }
  const initials =
    (contact?.fullName ?? contact?.studentNumber ?? "U")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "U";

  return (
    <div className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-100 text-small font-semibold text-brand-700">
      {initials}
    </div>
  );
}

function getConversationTitle(conversation: ConversationSummary): string {
  if (conversation.type === "SAVED") return "Saved Messages";
  return conversation.peer?.fullName ?? conversation.peer?.studentNumber ?? "UIT Student";
}

function formatPeerSubtitle(contact: MessageContact | null): string {
  if (!contact) return "UIT Student";
  const parts = [
    contact.studentNumber,
    contact.academicGroup ? formatAcademicGroup(contact.academicGroup) : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : "UIT Student";
}

function resolveSenderLabel(
  senderId: string,
  conversation: ConversationSummary | null,
  currentUserId: string | null,
  currentUserName: string | null | undefined,
): string {
  if (senderId === currentUserId) {
    return currentUserName?.trim() || "You";
  }
  return conversation?.peer?.fullName ?? conversation?.peer?.studentNumber ?? "UIT Student";
}

function buildSnippet(body: string): string {
  const singleLine = body.replace(/\s+/g, " ").trim();
  const chars = Array.from(singleLine);
  return chars.length <= 120 ? singleLine : `${chars.slice(0, 119).join("")}…`;
}

function isShortEmojiOnly(body: string): boolean {
  const trimmed = body.trim();
  if (!trimmed || trimmed.length > 24) return false;
  // Match 1 to 3 emoji clusters (including skin tones, variation selectors, ZWJ sequences) with no letters/digits.
  const withoutSpaces = trimmed.replace(/\s+/g, "");
  if (!withoutSpaces) return false;
  const emojiCluster = /^(?:\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*){1,3}$/u;
  return emojiCluster.test(withoutSpaces);
}

function formatClockTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below for restricted contexts.
    }
  }
  if (typeof document === "undefined") return false;
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}
