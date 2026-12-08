import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/landing-page";
import { getRoomLabels } from "@/components/landing/room-labels";

export const metadata: Metadata = {
  title: "UIT Virtual Campus · Your campus, in your pocket",
};

// The public front page (and where the printed QR code points). Signed-in
// visitors are sent on to their dashboard; the installed app opens at /login.
// Room names for the 3D model's hover labels are fetched when the site is built.
export default async function Home() {
  return <LandingPage rooms={await getRoomLabels()} />;
}
