import type { Metadata, Viewport } from "next";
import { Noto_Sans_Myanmar, Outfit } from "next/font/google";
import { AuthProvider } from "@/components/auth/auth-provider";
import { OfflineBanner, PwaSetup } from "@/components/pwa/install";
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
  metadataBase: new URL("https://uit-virtualcampus.com"),
  title: "UIT Virtual Campus",
  description,
  openGraph: { type: "website", siteName: title, title, description },
  twitter: { card: "summary_large_image", title, description },
  // Installed from Safari's "Add to Home Screen": open full-screen, labelled "UIT Virtual Campus".
  // The icon is app/apple-icon.png; the Android/desktop install details are in app/manifest.ts.
  appleWebApp: { capable: true, title, statusBarStyle: "default" },
};

// The page itself never zooms: it's built as an app, and a pinch on the 3D map
// that slips off the canvas shouldn't zoom the whole interface. Pinch still
// zooms the map. iPhones need one more step, in PwaSetup. maximumScale also stops iPhones zooming in on a focused
// text box (they do for text under 16px).
export const viewport: Viewport = {
  themeColor: "#017e8b",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

// Registered from a plain script in the page rather than the app bundle, so it starts
// right away and tools like PWABuilder can see it. Production only: in development
// cached pages would hide code changes. The worker itself is public/sw.js.
const registerServiceWorker = `if ("serviceWorker" in navigator) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(function () {});
  });
}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} ${notoMyanmar.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <PwaSetup />
        <AuthProvider>{children}</AuthProvider>
        <OfflineBanner />
        {process.env.NODE_ENV === "production" && (
          <script id="register-sw" dangerouslySetInnerHTML={{ __html: registerServiceWorker }} />
        )}
      </body>
    </html>
  );
}
