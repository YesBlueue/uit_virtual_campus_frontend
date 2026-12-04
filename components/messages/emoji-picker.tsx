"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Clock, GraduationCap, Heart, Search, Smile, ThumbsUp } from "lucide-react";
import { cn } from "@/lib/utils";

type EmojiEntry = {
  char: string;
  keywords: string;
};

type EmojiCategory = {
  id: string;
  label: string;
  icon: React.ReactNode;
  emojis: EmojiEntry[];
};

const RECENT_STORAGE_KEY = "uit.chat.recentEmojis";
const MAX_RECENT_EMOJIS = 16;

const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: "smileys",
    label: "Smileys",
    icon: <Smile size={15} />,
    emojis: [
      { char: "😀", keywords: "grinning happy smile" },
      { char: "😃", keywords: "smile happy" },
      { char: "😄", keywords: "laugh happy" },
      { char: "😁", keywords: "grin teeth" },
      { char: "😅", keywords: "sweat nervous laugh" },
      { char: "😂", keywords: "joy tears laugh lol" },
      { char: "🤣", keywords: "rofl laugh floor" },
      { char: "😊", keywords: "blush warm smile" },
      { char: "😇", keywords: "angel innocent" },
      { char: "🙂", keywords: "slight smile" },
      { char: "😉", keywords: "wink" },
      { char: "😌", keywords: "relieved calm" },
      { char: "😍", keywords: "heart eyes love" },
      { char: "🥰", keywords: "love hearts smiling" },
      { char: "😘", keywords: "kiss love" },
      { char: "😋", keywords: "yum delicious" },
      { char: "😜", keywords: "tongue wink silly" },
      { char: "🤪", keywords: "zany crazy" },
      { char: "😎", keywords: "cool sunglasses" },
      { char: "🤓", keywords: "nerd glasses study" },
      { char: "🧐", keywords: "monocle inspect" },
      { char: "🤔", keywords: "thinking hmm" },
      { char: "🤨", keywords: "raised eyebrow" },
      { char: "😐", keywords: "neutral" },
      { char: "😑", keywords: "expressionless" },
      { char: "🙄", keywords: "eye roll" },
      { char: "😏", keywords: "smirk" },
      { char: "😮", keywords: "surprised wow" },
      { char: "😲", keywords: "astonished shock" },
      { char: "😳", keywords: "flushed shy" },
      { char: "🥺", keywords: "pleading puppy eyes" },
      { char: "🥹", keywords: "holding back tears touched" },
      { char: "😢", keywords: "cry sad" },
      { char: "😭", keywords: "sob crying loud" },
      { char: "😤", keywords: "huff annoyed" },
      { char: "😠", keywords: "angry mad" },
      { char: "😴", keywords: "sleep tired zzz" },
      { char: "🥱", keywords: "yawn sleepy" },
      { char: "🤯", keywords: "mind blown" },
      { char: "🥳", keywords: "party celebrate" },
      { char: "🤗", keywords: "hug" },
      { char: "🤫", keywords: "shh quiet secret" },
      { char: "🤭", keywords: "oops giggle" },
      { char: "🫡", keywords: "salute yes sir" },
    ],
  },
  {
    id: "gestures",
    label: "Gestures",
    icon: <ThumbsUp size={15} />,
    emojis: [
      { char: "👍", keywords: "thumbs up ok yes like" },
      { char: "👎", keywords: "thumbs down no dislike" },
      { char: "👌", keywords: "ok perfect" },
      { char: "✌️", keywords: "peace victory" },
      { char: "🤞", keywords: "crossed fingers luck" },
      { char: "🫰", keywords: "finger heart" },
      { char: "🫶", keywords: "heart hands love" },
      { char: "👏", keywords: "clap applause congrats" },
      { char: "🙌", keywords: "raise hands hooray" },
      { char: "🤝", keywords: "handshake deal agree" },
      { char: "🙏", keywords: "please thanks pray" },
      { char: "👋", keywords: "wave hi hello bye" },
      { char: "💪", keywords: "muscle strong fighting" },
      { char: "✍️", keywords: "write note" },
      { char: "👀", keywords: "eyes look" },
      { char: "🙋", keywords: "raise hand question" },
    ],
  },
  {
    id: "hearts",
    label: "Hearts",
    icon: <Heart size={15} />,
    emojis: [
      { char: "❤️", keywords: "red heart love" },
      { char: "🧡", keywords: "orange heart" },
      { char: "💛", keywords: "yellow heart" },
      { char: "💚", keywords: "green heart" },
      { char: "🩵", keywords: "light blue heart" },
      { char: "💙", keywords: "blue heart" },
      { char: "💜", keywords: "purple heart" },
      { char: "🩷", keywords: "pink heart" },
      { char: "🤍", keywords: "white heart" },
      { char: "💔", keywords: "broken heart" },
      { char: "💖", keywords: "sparkling heart" },
      { char: "✨", keywords: "sparkles magic shine" },
      { char: "🔥", keywords: "fire lit awesome" },
      { char: "💯", keywords: "100 percent perfect" },
      { char: "⭐", keywords: "star favorite" },
      { char: "🎉", keywords: "party confetti celebrate" },
      { char: "🎊", keywords: "confetti ball" },
      { char: "✅", keywords: "check done yes" },
      { char: "❌", keywords: "cross no wrong" },
      { char: "❓", keywords: "question" },
      { char: "❗", keywords: "exclamation important" },
    ],
  },
  {
    id: "campus",
    label: "Campus & Life",
    icon: <GraduationCap size={15} />,
    emojis: [
      { char: "🎓", keywords: "graduation cap university degree" },
      { char: "📚", keywords: "books study library" },
      { char: "📖", keywords: "open book read" },
      { char: "📝", keywords: "memo exam note assignment" },
      { char: "💻", keywords: "laptop code computer cs" },
      { char: "🖥️", keywords: "desktop monitor lab" },
      { char: "⌨️", keywords: "keyboard" },
      { char: "📱", keywords: "phone mobile" },
      { char: "📅", keywords: "calendar schedule date" },
      { char: "⏰", keywords: "alarm clock time" },
      { char: "📍", keywords: "pin location map" },
      { char: "🏫", keywords: "school campus building" },
      { char: "☕", keywords: "coffee break" },
      { char: "🧋", keywords: "bubble tea boba" },
      { char: "🍜", keywords: "noodles lunch food" },
      { char: "🍕", keywords: "pizza food" },
      { char: "🎵", keywords: "music note" },
      { char: "📷", keywords: "camera photo club" },
      { char: "⚽", keywords: "football soccer sports" },
      { char: "🏆", keywords: "trophy win award" },
    ],
  },
];

const ALL_EMOJIS = EMOJI_CATEGORIES.flatMap((category) => category.emojis);

export function EmojiPicker({
  onSelect,
  onClose,
}: {
  onSelect: (emoji: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("smileys");
  const [recentEmojis, setRecentEmojis] = useState<string[]>(() => loadRecentEmojis());
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("[data-emoji-toggle]")) {
        return;
      }
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const handlePick = (emoji: string) => {
    const updated = [emoji, ...recentEmojis.filter((e) => e !== emoji)].slice(0, MAX_RECENT_EMOJIS);
    setRecentEmojis(updated);
    saveRecentEmojis(updated);
    onSelect(emoji);
  };

  const visibleEmojis = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      return ALL_EMOJIS.filter((item) => item.keywords.includes(q)).map((item) => item.char);
    }
    if (activeCategory === "recent") {
      return recentEmojis;
    }
    const found = EMOJI_CATEGORIES.find((c) => c.id === activeCategory) ?? EMOJI_CATEGORIES[0];
    return found.emojis.map((item) => item.char);
  }, [activeCategory, query, recentEmojis]);

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-label="Emoji picker"
      className="absolute bottom-full left-3 z-40 mb-2 w-[min(320px,calc(100vw-24px))] overflow-hidden rounded-2xl border border-(--border-default) bg-gray-0 shadow-lg md:left-4"
    >
      <div className="border-b border-(--border-default) p-2">
        <div className="flex items-center gap-2 rounded-control border border-(--border-default) bg-gray-50 px-2.5 py-1.5 focus-within:border-brand-500">
          <Search size={14} className="shrink-0 text-icon-muted" />
          <input
            type="text"
            aria-label="Search emojis"
            placeholder="Search emojis..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-transparent text-small text-heading outline-none! placeholder:text-muted focus:outline-none! focus-visible:outline-none!"
          />
        </div>
      </div>

      {!query.trim() && (
        <div className="flex items-center gap-1 border-b border-(--border-default) px-2 py-1.5">
          {recentEmojis.length > 0 && (
            <CategoryTab
              active={activeCategory === "recent"}
              label="Recent"
              onClick={() => setActiveCategory("recent")}
            >
              <Clock size={15} />
            </CategoryTab>
          )}
          {EMOJI_CATEGORIES.map((category) => (
            <CategoryTab
              key={category.id}
              active={activeCategory === category.id}
              label={category.label}
              onClick={() => setActiveCategory(category.id)}
            >
              {category.icon}
            </CategoryTab>
          ))}
        </div>
      )}

      <div className="grid h-52 grid-cols-7 content-start gap-1 overflow-y-auto p-2">
        {visibleEmojis.length === 0 ? (
          <div className="col-span-7 py-10 text-center text-small text-muted">
            No matching emojis
          </div>
        ) : (
          visibleEmojis.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => handlePick(emoji)}
              className="grid size-9 cursor-pointer place-items-center rounded-control text-[22px] leading-none transition-colors hover:bg-gray-100"
            >
              {emoji}
            </button>
          ))
        )}
      </div>
    </div>
  );
}

function CategoryTab({
  active,
  label,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={cn(
        "grid size-7 cursor-pointer place-items-center rounded-control transition-colors",
        active ? "bg-brand-50 text-brand-600" : "text-icon-muted hover:bg-gray-100 hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

function loadRecentEmojis(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function saveRecentEmojis(list: string[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors.
  }
}
