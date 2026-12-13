"use client";

import { useSyncExternalStore } from "react";

function greetingFor(now: Date) {
  const hour = now.getHours();
  if (hour < 5 || hour >= 21) return "Good night";
  const day = now.getDay(); // 0 = Sunday, 6 = Saturday
  if (day === 0 || day === 6) return "Happy weekend";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

// Never fires; the snapshot below only ever changes once, at hydration.
const noSubscribe = () => () => {};

/**
 * False on the server, true once hydrated.
 *
 * The dashboard is prerendered at build time, so the server's clock and
 * timezone are not the student's — the time has to be read in the browser.
 * useSyncExternalStore is the API for exactly that: it takes a separate server
 * snapshot, so there is no hydration mismatch and no setState in an effect.
 */
function useHydrated() {
  return useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
}

export function Greeting({ name }: { name: string }) {
  const hydrated = useHydrated();

  return (
    <>
      {hydrated ? greetingFor(new Date()) : "Hello"},{" "}
      {/* One unit: when the line runs out, the whole name moves down instead of
          splitting ("Happy weekend, Thaw Thaw / Tun"). A name wider than the
          screen still wraps inside the block, so nothing is cut off. */}
      <span className="inline-block">{name}</span>
    </>
  );
}
