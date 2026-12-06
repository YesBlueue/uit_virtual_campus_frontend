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

function formatToday(d: Date) {
  // Built by part rather than one toLocaleDateString call so the output keeps
  // the "Tuesday, 2 September" shape regardless of the browser's locale.
  const weekday = d.toLocaleDateString("en-GB", { weekday: "long" });
  const month = d.toLocaleDateString("en-GB", { month: "long" });
  return `${weekday}, ${d.getDate()} ${month}`;
}

// Never fires; the snapshot below only ever changes once, at hydration.
const noSubscribe = () => () => {};

/**
 * False on the server, true once hydrated.
 *
 * The dashboard is prerendered at build time, so the server's clock and
 * timezone are not the student's — the date has to be read in the browser.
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
      {hydrated ? greetingFor(new Date()) : "Hello"}, {name}
    </>
  );
}

export function TodayDate({ suffix }: { suffix: string }) {
  const hydrated = useHydrated();

  return <>{hydrated ? `${formatToday(new Date())} • ${suffix}` : suffix}</>;
}
