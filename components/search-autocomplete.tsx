"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { Room } from "@/lib/data";

const STATUS_DOT: Record<Room["status"], string> = {
  available: "bg-success",
  occupied: "bg-error",
  reserved: "bg-warning",
};

export function SearchAutocomplete({
  results,
  onSelect,
  placeholder = "Search rooms by name or number",
}: {
  results: Room[];
  onSelect?: (room: Room) => void;
  placeholder?: string;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);

  // Matches the proposal's requirement: search by name (K-Lab) or number (422).
  const matches = q
    ? results.filter((r) => `${r.name} ${r.code}`.toLowerCase().includes(q.toLowerCase()))
    : results;

  return (
    <div className="relative w-full">
      <Input
        icon={<Search size={16} />}
        placeholder={placeholder}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
      />
      {open && matches.length > 0 && (
        <ul className="absolute top-11 right-0 left-0 z-50 overflow-hidden rounded-card border border-(--border-default) bg-gray-0 py-1 shadow-sm">
          {matches.map((r) => (
            <li key={r.code}>
              <button
                type="button"
                onClick={() => {
                  onSelect?.(r);
                  setQ("");
                  setOpen(false);
                }}
                className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left hover:bg-gray-50"
              >
                <span className={`size-1.5 shrink-0 rounded-full ${STATUS_DOT[r.status]}`} />
                <span className="text-body text-heading">{r.name}</span>
                <span className="text-small text-muted">· {r.code}</span>
                <span className="ml-auto text-small text-muted">{r.building}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
