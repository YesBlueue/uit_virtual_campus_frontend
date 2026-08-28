"use client";

import type { Message, Thread } from "@/lib/data";
import { cn } from "@/lib/utils";

export function ConversationList({
  threads,
  activeId,
  onSelect,
}: {
  threads: Thread[];
  activeId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <aside className="flex w-[300px] shrink-0 flex-col border-r border-(--border-default) bg-gray-0">
      {threads.map((t) => {
        const active = t.id === activeId;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onSelect(t.id)}
            className={cn(
              "flex cursor-pointer flex-col gap-0.5 border-b border-(--border-default) px-4 py-3 text-left",
              active ? "bg-brand-50" : "hover:bg-gray-50",
            )}
          >
            <span className="flex items-baseline justify-between gap-2">
              <span className="text-body font-medium text-heading">{t.name}</span>
              <span className="shrink-0 text-small text-muted">{t.time}</span>
            </span>
            <span className="truncate text-small text-muted">{t.preview}</span>
          </button>
        );
      })}
    </aside>
  );
}

export function MessageBubble({ own, author, time, text }: Message) {
  return (
    <div className={cn("flex flex-col gap-1", own ? "items-end" : "items-start")}>
      {author && !own && <span className="text-small text-muted">{author}</span>}
      <div
        className={cn(
          "max-w-[70%] rounded-card px-3 py-2 text-body",
          own
            ? "bg-brand-500 text-white"
            : "border border-(--border-default) bg-gray-50 text-ink",
        )}
      >
        {text}
      </div>
      <span className="text-small text-muted">{time}</span>
    </div>
  );
}
