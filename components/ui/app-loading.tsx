"use client";

import { useEffect, useState } from "react";

/**
 * Full-screen loading state: pulsing logo + indeterminate bar. After a few
 * seconds it explains that the free-tier backend may be waking up, so a cold
 * start reads as "working" instead of "broken".
 */
export function AppLoading({ label = "Connecting to campus…" }: { label?: string }) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div role="status" aria-live="polite" className="grid min-h-screen place-items-center bg-gray-50 p-6">
      <div className="flex flex-col items-center gap-4 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/uit-vcs-logo.svg"
          alt=""
          width={56}
          height={56}
          className="loading-anim size-14"
          style={{ animation: "logo-pulse 1.6s ease-in-out infinite" }}
        />
        <div className="relative h-1 w-40 overflow-hidden rounded-full bg-brand-100">
          <div
            className="loading-anim absolute top-0 h-full w-2/5 rounded-full bg-brand-500"
            style={{ animation: "loading-bar 1.2s ease-in-out infinite" }}
          />
        </div>
        <p className="text-body text-muted">{label}</p>
        <p
          className={`max-w-xs text-small text-muted transition-opacity sm:max-w-none sm:whitespace-nowrap duration-500 ${slow ? "opacity-100" : "opacity-0"}`}
        >
          The server is waking up. This can take up to a minute.
        </p>
      </div>
    </div>
  );
}
