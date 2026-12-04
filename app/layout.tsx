import type { Metadata } from "next";
import { Noto_Sans_Myanmar, Outfit } from "next/font/google";
import { AuthProvider } from "@/components/auth/auth-provider";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

// Outfit carries no Myanmar glyphs. Without an explicit fallback, Burmese content
// (club names, for one) renders in whatever font the device happens to ship.
const notoMyanmar = Noto_Sans_Myanmar({
  variable: "--font-noto-myanmar",
  subsets: ["myanmar"],
  weight: ["400", "500"],
});

const title = "UIT Virtual Campus";
const description =
  "Campus map, timetables, room bookings, clubs and events for the University of Information Technology.";

// The share-preview image is app/opengraph-image.png, added to every page by Next.
// No og:url on purpose: links shared from either domain should keep their own address.
export const metadata: Metadata = {
  metadataBase: new URL("https://uit-virtualcampus.site"),
  title: "Virtual Campus System",
  description,
  openGraph: { type: "website", siteName: title, title, description },
  twitter: { card: "summary_large_image", title, description },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} ${notoMyanmar.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <AuthProvider>{children}</AuthProvider>
        <Analytics />
      </body>
    </html>
  );
}
