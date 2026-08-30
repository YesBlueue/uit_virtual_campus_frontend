"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { ConversationList, MessageBubble } from "./conversation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Message, Thread } from "@/lib/data";

/**
 * Two-pane inbox shared by the student and admin consoles — same layout and
 * behaviour, different threads.
 */
export function ThreadView({
  threads,
  initialLog,
  contactLabel,
}: {
  threads: Thread[];
  initialLog: Record<string, Message[]>;
  /** Shown beside the thread name, e.g. "verified student". */
  contactLabel: string;
}) {
  const [active, setActive] = useState(threads[0].id);
  const [log, setLog] = useState<Record<string, Message[]>>(initialLog);
  const [draft, setDraft] = useState("");

  const thread = threads.find((t) => t.id === active)!;

  const send = () => {
    if (!draft.trim()) return;
    setLog({ ...log, [active]: [...log[active], { own: true, time: "now", text: draft }] });
    setDraft("");
  };

  return (
    <div className="flex h-full border-t border-(--border-default)">
      <ConversationList threads={threads} activeId={active} onSelect={setActive} />

      <div className="flex min-w-0 flex-1 flex-col bg-gray-0">
        <div className="flex h-14 shrink-0 items-center gap-2 border-b border-(--border-default) px-6">
          <span className="text-h3 font-semibold text-heading">{thread.name}</span>
          <span className="text-small text-muted">· {contactLabel}</span>
        </div>

        <div className="flex flex-1 flex-col justify-end gap-4 overflow-auto p-6">
          {log[active].map((m, i) => (
            <MessageBubble key={i} {...m} />
          ))}
        </div>

        <div className="flex shrink-0 gap-2 border-t border-(--border-default) p-4">
          <Input
            placeholder="Write a message"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
          />
          <Button iconLeft={<Send size={16} />} onClick={send}>
            Send
          </Button>
        </div>
      </div>
    </div>
  );
}
