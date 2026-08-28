"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { ConversationList, MessageBubble } from "@/components/messages/conversation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { messageLog, threads, type Message } from "@/lib/data";

export default function MessagesPage() {
  const [active, setActive] = useState("t1");
  const [log, setLog] = useState<Record<string, Message[]>>(messageLog);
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
          <span className="text-small text-muted">· verified student</span>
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
