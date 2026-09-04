import type { Metadata } from "next";
import { Noto_Sans_Myanmar, Outfit } from "next/font/google";
import { AuthProvider } from "@/components/auth/auth-provider";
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

export const metadata: Metadata = {
  title: "Virtual Campus System",
  description:
    "Centralized campus platform for the University of Information Technology — campus map, timetables, room reservations, clubs and events.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} ${notoMyanmar.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
