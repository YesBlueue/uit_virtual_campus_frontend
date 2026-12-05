import type { MetadataRoute } from "next";

// Makes the site installable as an app ("Add to Home Screen"). Icons are made
// from public/uit-vcs-logo.svg; the maskable one keeps the logo inside Android's
// crop circle. Screenshots (live site, guest mode) show in Chrome's install dialog.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "UIT Virtual Campus",
    short_name: "UIT Virtual Campus",
    description:
      "Campus map, timetables, room bookings, clubs and events for the University of Information Technology.",
    lang: "en",
    dir: "ltr",
    categories: ["education", "navigation", "productivity"],
    start_url: "/login",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    // Opening the app again (or a shortcut) reuses the open window instead of stacking a new one.
    launch_handler: { client_mode: ["navigate-existing", "auto"] },
    orientation: "any",
    background_color: "#ffffff",
    theme_color: "#017e8b",
    prefer_related_applications: false,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Long-press the app icon to jump straight to these.
    shortcuts: [
      {
        name: "Campus Map",
        short_name: "Map",
        description: "Explore the 3D campus and find rooms",
        url: "/student/map",
        icons: [{ src: "/icons/shortcut-map.png", sizes: "96x96", type: "image/png" }],
      },
      {
        name: "Timetable",
        description: "Your class schedule",
        url: "/student/timetable",
        icons: [{ src: "/icons/shortcut-timetable.png", sizes: "96x96", type: "image/png" }],
      },
      {
        name: "My Reservations",
        short_name: "Reservations",
        description: "Room bookings you've requested",
        url: "/student/reservations",
        icons: [{ src: "/icons/shortcut-reservations.png", sizes: "96x96", type: "image/png" }],
      },
    ],
    screenshots: [
      {
        src: "/screenshots/phone-map.webp",
        sizes: "1080x2340",
        type: "image/webp",
        form_factor: "narrow",
        label: "3D campus map with free rooms in each building",
      },
      {
        src: "/screenshots/phone-dashboard.webp",
        sizes: "1080x2340",
        type: "image/webp",
        form_factor: "narrow",
        label: "Dashboard with rooms, events and clubs at a glance",
      },
      {
        src: "/screenshots/phone-events.webp",
        sizes: "1080x2340",
        type: "image/webp",
        form_factor: "narrow",
        label: "Campus and club events",
      },
      {
        src: "/screenshots/phone-clubs.webp",
        sizes: "1080x2340",
        type: "image/webp",
        form_factor: "narrow",
        label: "Student clubs at UIT",
      },
      {
        src: "/screenshots/wide-map.webp",
        sizes: "1920x1080",
        type: "image/webp",
        form_factor: "wide",
        label: "3D campus map on desktop",
      },
    ],
  };
}
