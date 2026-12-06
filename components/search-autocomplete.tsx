"use client";

import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { getRooms, searchRooms } from "@/lib/api/campus";
import type { Room } from "@/lib/types/campus";
import { roomDisplayName } from "@/lib/types/campus";

export function SearchAutocomplete({
  onSelect,
  placeholder = "Search rooms by name or number",
  highlightedRoomIds,
}: {
  onSelect?: (room: Room) => void;
  placeholder?: string;
  /**
   * Same filter CampusScene tints green — whatever it is (room type,
   * currently reservable/occupied, ...), the caller already resolved it to a
   * set of room ids, so this stays a plain id filter with no backend support,
   * applied client-side over whatever the query already returned.
   */
  highlightedRoomIds?: Set<number>;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<Room[]>([]);
  // The query `results` answer; differs from `q` while a new search is pending.
  const [resultsFor, setResultsFor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const shown = highlightedRoomIds ? results.filter((r) => highlightedRoomIds.has(r.roomId)) : results;

  // Enter pressed before that query's results arrived: pick the top match
  // when they do. `latest` gives the async callback the current props.
  const enterFor = useRef<string | null>(null);

  function pick(room: Room) {
    enterFor.current = null;
    onSelect?.(room);
    setQ("");
    setOpen(false);
  }
  const latest = useRef({ pick, highlightedRoomIds });
  useEffect(() => {
    latest.current = { pick, highlightedRoomIds };
  });

  useEffect(() => {
    let cancelled = false;
    const query = q.trim();

    const timer = window.setTimeout(
      () => {
        setLoading(true);
        setError(null);
        const request = query ? searchRooms(query) : getRooms();

        request
          .then((rooms) => {
            if (!cancelled) {
              setResults(rooms);
              setResultsFor(query);
              if (query && enterFor.current === query) {
                const { pick, highlightedRoomIds } = latest.current;
                const top = rooms.find((r) => !highlightedRoomIds || highlightedRoomIds.has(r.roomId));
                if (top) pick(top);
                enterFor.current = null;
              }
            }
          })
          .catch(() => {
            if (!cancelled) {
              setResults([]);
              setError("Room search is unavailable.");
            }
          })
          .finally(() => {
            if (!cancelled) setLoading(false);
          });
      },
      query ? 250 : 0,
    );

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [q]);

  return (
    <div className="relative w-full">
      <Input
        icon={<Search size={16} />}
        placeholder={placeholder}
        value={q}
        onChange={(e) => {
          enterFor.current = null;
          setQ(e.target.value);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        // Enter picks the top match (now, or once the results for what was typed arrive).
        onKeyDown={(e) => {
          const query = q.trim();
          if (e.key !== "Enter" || !query) return;
          e.preventDefault();
          if (query === resultsFor && !loading) {
            if (shown[0]) {
              pick(shown[0]);
              e.currentTarget.blur();
            }
          } else {
            enterFor.current = query;
          }
        }}
      />
      {open && (
        <ul
          // Keeps focus in the input, so dragging the list's scrollbar does not close it.
          onMouseDown={(e) => e.preventDefault()}
          className="absolute top-11 right-0 left-0 z-50 max-h-[min(24rem,60vh)] overflow-y-auto overscroll-contain rounded-card border border-(--border-default) bg-gray-0 py-1 shadow-sm"
        >
          {loading && <li className="px-3 py-2 text-small text-muted">Loading rooms...</li>}
          {!loading && error && <li className="px-3 py-2 text-small text-error">{error}</li>}
          {!loading && !error && shown.length === 0 && (
            <li className="px-3 py-2 text-small text-muted">No rooms found</li>
          )}
          {!loading &&
            !error &&
            shown.map((r) => (
              <li key={r.roomId}>
                <button
                  type="button"
                  onClick={() => pick(r)}
                  className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left hover:bg-gray-50"
                >
                  <span className="size-1.5 shrink-0 rounded-full bg-brand-500" />
                  <span className="text-body text-heading">{roomDisplayName(r)}</span>
                  <span className="text-small text-muted">- {r.roomNumber}</span>
                  <span className="ml-auto text-small text-muted">{r.buildingName}</span>
                </button>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
