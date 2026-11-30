/**
 * Supabase is reached through this site at /supabase (see next.config.ts), so
 * phones on networks that block supabase.co still work. Stored image links keep
 * the real Supabase address; these helpers convert between the two forms.
 */
export const SUPABASE_PROXY_PATH = "/supabase";

const supabaseOrigin = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");

/** An image link to show in the page: Supabase links are served through the proxy. */
export function mediaUrl<T extends string | null | undefined>(url: T): T {
  if (!url || !supabaseOrigin || !url.startsWith(`${supabaseOrigin}/`)) return url;
  return `${SUPABASE_PROXY_PATH}${url.slice(supabaseOrigin.length)}` as T;
}

/** A link to save in the database: proxied links go back to the real Supabase address. */
export function canonicalSupabaseUrl(url: string): string {
  const proxied = typeof window === "undefined" ? null : `${window.location.origin}${SUPABASE_PROXY_PATH}`;
  return proxied && url.startsWith(`${proxied}/`) ? `${supabaseOrigin}${url.slice(proxied.length)}` : url;
}
