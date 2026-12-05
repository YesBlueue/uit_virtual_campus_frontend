import type { MetadataRoute } from "next";

// Makes the site installable as an app ("Add to Home Screen"). Icons are made
// from app/icon.svg; the maskable one keeps the logo inside Android's crop circle.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "UIT Virtual Campus",
    short_name: "UIT Virtual Campus",
    description:
      "Campus map, timetables, room bookings, clubs and events for the University of Information Technology.",
    start_url: "/login",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#ffffff",
    theme_color: "#017e8b",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
