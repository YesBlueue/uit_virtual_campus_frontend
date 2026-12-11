import { after, NextResponse, type NextRequest } from "next/server";

/**
 * uit-virtualcampus.com/h: the QR code on the printed handout. Counts the scan (the
 * time only, in Supabase's handout_scans table) and opens the home page straight away.
 * Count them in Supabase with: select count(*) from handout_scans;
 */
export const dynamic = "force-dynamic";

const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

// Link previews (chat apps unfurling the address) and search engines aren't people scanning.
const BOT = /bot|crawl|spider|preview|facebookexternalhit|slackbot|whatsapp|telegram|discord|skype/i;

export function GET(request: NextRequest) {
  const userAgent = request.headers.get("user-agent") ?? "";
  if (supabaseUrl && supabaseKey && !BOT.test(userAgent)) {
    // After the redirect is sent, so a slow database never delays opening the site.
    after(async () => {
      try {
        await fetch(`${supabaseUrl}/rest/v1/handout_scans`, {
          method: "POST",
          headers: {
            apikey: supabaseKey,
            Authorization: `Bearer ${supabaseKey}`,
            "Content-Type": "application/json",
            Prefer: "return=minimal",
          },
          body: JSON.stringify({ scanned_at: new Date().toISOString() }),
        });
      } catch {
        // A missed count is fine; the visitor still gets the site.
      }
    });
  }
  return NextResponse.redirect(new URL("/", request.url), 307);
}
