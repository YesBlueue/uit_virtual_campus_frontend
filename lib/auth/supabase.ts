"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_PROXY_PATH } from "@/lib/media";

let browserClient: SupabaseClient | null = null;

function requiredPublicEnv(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

/**
 * Sign-in and token requests give up after 30 s, so a connection that silently
 * stalls (patchy mobile data) shows an error instead of a spinner that never ends.
 * Storage uploads are left alone: big photos can legitimately take longer.
 */
const fetchWithAuthTimeout: typeof fetch = (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!url.includes("/auth/v1/") || init?.signal) return fetch(input, init);
  return fetch(input, { ...init, signal: AbortSignal.timeout(30_000) });
};

function authStorageKey(): string {
  const supabaseUrl = requiredPublicEnv("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
  return `sb-${new URL(supabaseUrl).hostname.split(".")[0]}-auth-token`;
}

/** True when this device has a saved sign-in (it may still need renewing). */
export function hasSavedSession(): boolean {
  try {
    return !!localStorage.getItem(authStorageKey());
  } catch {
    return false;
  }
}

export function getSupabaseClient(): SupabaseClient {
  if (browserClient) return browserClient;

  const supabaseUrl = requiredPublicEnv("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
  // Talk to Supabase through this site's /supabase proxy (next.config.ts): some
  // mobile networks block supabase.co, but they can always reach this site.
  const proxiedUrl =
    typeof window === "undefined" ? supabaseUrl : `${window.location.origin}${SUPABASE_PROXY_PATH}`;

  browserClient = createClient(
    proxiedUrl,
    requiredPublicEnv(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    ),
    {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
        // Same key as before the proxy (it's normally derived from the URL), so
        // people who are already signed in stay signed in.
        storageKey: authStorageKey(),
      },
      global: { fetch: fetchWithAuthTimeout },
    },
  );

  return browserClient;
}
