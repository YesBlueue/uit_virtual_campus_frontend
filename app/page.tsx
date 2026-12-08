import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/landing-page";

export const metadata: Metadata = {
  title: "UIT Virtual Campus · Your campus, in your pocket",
};

// The public front page (and where the printed QR code points). Signed-in
// visitors are sent on to their dashboard; the installed app opens at /login.
export default function Home() {
  return <LandingPage />;
}
