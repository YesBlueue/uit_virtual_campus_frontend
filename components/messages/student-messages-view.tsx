"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, MessageSquarePlus, Search, Send } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { formatAcademicGroup } from "@/lib/academic-groups";
import { searchMessageContacts } from "@/lib/api/messages";
import { ApiError } from "@/lib/api/client";
import { mediaUrl } from "@/lib/media";
import { useMessages } from "@/lib/messages";
import { formatNotificationTime } from "@/lib/notifications";
import type { ChatMessage, ConversationSummary, MessageContact } from "@/lib/types/messages";
import { cn } from "@/lib/utils";

const MAX_MESSAGE_LENGTH = 2000;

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
    sendTyping,
    startConversation,
  } = useMessages();

  const [threadFilter, setThreadFilter] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [contactQuery, setContactQuery] = useState("");
  const [contacts, setContacts] = useState<MessageContact[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [startingUserId, setStartingUserId] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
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

  const activeConversation = useMemo(
    () => conversations.find((c) => c.conversationId === activeConversationId) ?? null,
    [activeConversationId, conversations],
  );

  const activeThread = activeConversationId !== null ? threads[activeConversationId] : undefined;
  const activeMessages = useMemo(() => activeThread?.items ?? [], [activeThread?.items]);
  const isPeerTyping = activeConversationId !== null ? Boolean(typingByConversation[activeConversationId]) : false;

  const filteredConversations = useMemo(() => {
    const q = threadFilter.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((conv) => {
      const name = conv.peer.fullName?.toLowerCase() ?? "";
      const num = conv.peer.studentNumber?.toLowerCase() ?? "";
      return name.includes(q) || num.includes(q);
    });
  }, [conversations, threadFilter]);

  const latestOutgoingMessageId = useMemo(() => {
    if (!currentUserId) return null;
    for (let i = activeMessages.length - 1; i >= 0; i--) {
      const m = activeMessages[i];
      if (m.senderId === currentUserId && !m.pending && !m.failed) {
        return m.messageId;
      }
    }
    return null;
  }, [activeMessages, currentUserId]);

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

  // Debounced contact search when modal is open.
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

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (sendError) setSendError(null);
    if (activeConversationId !== null && value.trim().length > 0) {
      sendTyping(activeConversationId);
    }
  };

  const handleSend = async () => {
    if (activeConversationId === null || sending) return;
    const trimmed = draft.trim();
    if (!trimmed || trimmed.length > MAX_MESSAGE_LENGTH) return;

    setDraft("");
    setSendError(null);
    setSending(true);
    try {
      await sendMessage(activeConversationId, trimmed);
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
      setActiveConversationId(conv.conversationId);
    } catch (err) {
      setContactError(err instanceof ApiError ? err.message : "Could not start conversation.");
    } finally {
      setStartingUserId(null);
    }
  };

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
          {loadingConversations ? (
            <div className="p-4 text-small text-muted">Loading conversations…</div>
          ) : filteredConversations.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-5 py-10 text-center">
              <p className="text-body text-muted">
                {conversations.length === 0
                  ? "No messages yet. Start a 1-on-1 chat with a classmate."
                  : "No conversations match that filter."}
              </p>
              {conversations.length === 0 && (
                <Button size="sm" onClick={() => setNewChatOpen(true)}>
                  Start a chat
                </Button>
              )}
            </div>
          ) : (
            filteredConversations.map((conv) => (
              <ConversationRow
                key={conv.conversationId}
                conversation={conv}
                currentUserId={currentUserId}
                active={conv.conversationId === activeConversationId}
                isTyping={Boolean(typingByConversation[conv.conversationId])}
                onSelect={() => setActiveConversationId(conv.conversationId)}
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
              Select a conversation on the left or start a new chat with any UIT student.
            </p>
            <Button
              variant="secondary"
              iconLeft={<MessageSquarePlus size={16} />}
              onClick={() => setNewChatOpen(true)}
            >
              New chat
            </Button>
          </div>
        ) : (
          <>
            {/* Fixed-height header so typing status never shifts message layout */}
            <div className="flex h-16 shrink-0 items-center gap-3 border-b border-(--border-default) px-4 md:px-6">
              <button
                type="button"
                aria-label="Back to conversations"
                onClick={() => setActiveConversationId(null)}
                className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-control text-ink hover:bg-gray-50 md:hidden"
              >
                <ArrowLeft size={18} />
              </button>
              <ContactAvatar contact={activeConversation.peer} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-body font-semibold text-heading">
                  {activeConversation.peer.fullName ?? activeConversation.peer.studentNumber ?? "UIT Student"}
                </div>
                <div
                  className={cn(
                    "truncate text-small",
                    isPeerTyping ? "font-medium text-brand-600" : "text-muted",
                  )}
                >
                  {isPeerTyping ? "Typing…" : formatPeerSubtitle(activeConversation.peer)}
                </div>
              </div>
            </div>

            <div ref={scrollRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 md:p-6">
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
                <div className="m-auto text-center text-body text-muted">
                  Say hello to {activeConversation.peer.fullName ?? "your classmate"}!
                </div>
              ) : (
                activeMessages.map((msg) => (
                  <LiveMessageBubble
                    key={msg.clientKey ?? msg.messageId}
                    message={msg}
                    own={msg.senderId === currentUserId}
                    seen={
                      msg.messageId === latestOutgoingMessageId &&
                      activeConversation.peerLastReadMessageId !== null &&
                      activeConversation.peerLastReadMessageId >= msg.messageId
                    }
                  />
                ))
              )}
            </div>

            {sendError && (
              <div className="px-4 pt-2">
                <Alert tone="error">{sendError}</Alert>
              </div>
            )}

            <div className="flex shrink-0 items-center gap-2 border-t border-(--border-default) p-4">
              <Input
                placeholder="Write a message"
                value={draft}
                maxLength={MAX_MESSAGE_LENGTH}
                onChange={(e) => handleDraftChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
              />
              <Button
                iconLeft={<Send size={16} />}
                disabled={!draft.trim() || sending || draft.trim().length > MAX_MESSAGE_LENGTH}
                onClick={() => void handleSend()}
              >
                Send
              </Button>
            </div>
          </>
        )}
      </section>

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
    </div>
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
            {peer.fullName ?? peer.studentNumber ?? "UIT Student"}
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
  seen,
}: {
  message: ChatMessage;
  own: boolean;
  seen: boolean;
}) {
  const timeText = message.pending
    ? "Sending…"
    : message.failed
      ? "Failed to send"
      : formatClockTime(message.createdAt);

  return (
    <div className={cn("flex flex-col gap-1", own ? "items-end" : "items-start")}>
      <div
        className={cn(
          "max-w-[78%] rounded-card px-3.5 py-2 text-body whitespace-pre-wrap break-words md:max-w-[68%]",
          own
            ? "bg-brand-500 text-white"
            : "border border-(--border-default) bg-gray-50 text-ink",
          message.pending && "opacity-75",
        )}
      >
        {message.body}
      </div>
      <div className="flex items-center gap-1.5 text-small text-muted">
        <span className={message.failed ? "text-error" : undefined}>{timeText}</span>
        {own && seen && <span>· Seen</span>}
      </div>
    </div>
  );
}

function ContactAvatar({ contact }: { contact: MessageContact }) {
  const imageSrc = mediaUrl(contact.profileImage);
  if (imageSrc) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={imageSrc}
        alt={contact.fullName ?? "Student avatar"}
        className="size-9 shrink-0 rounded-full object-cover"
      />
    );
  }
  const initials =
    (contact.fullName ?? contact.studentNumber ?? "U")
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

function formatPeerSubtitle(contact: MessageContact): string {
  const parts = [
    contact.studentNumber,
    contact.academicGroup ? formatAcademicGroup(contact.academicGroup) : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : "UIT Student";
}

function formatClockTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
