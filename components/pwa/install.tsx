"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Download, Share, SquarePlus, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { CAMPUS_MODEL_URL } from "@/lib/campus-model";

/** Chrome/Edge/Samsung Internet only; not in the DOM typings. */
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

// The browser fires beforeinstallprompt once, early, on whatever page is open.
// It is caught here at module level (PwaSetup runs in the root layout) so a
// button that mounts later, on another page, can still use it.
let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Running as the installed app (Home Screen app, or the Android app), not in a browser tab. */
export function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: minimal-ui)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos() {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac, but a Mac has no touch screen.
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

type InstallMode = "prompt" | "ios" | null;

function getMode(): InstallMode {
  if (isStandalone()) return null;
  if (deferred) return "prompt";
  return isIos() ? "ios" : null;
}

// The installed app always opens at the manifest's start_url, so that page must
// be saved even when the app moves on from it before the service worker is ready.
const START_PAGE = "/login";
const visitedPages = new Set<string>([START_PAGE]);
// Pages already handed to the current service worker; each is fetched once per session.
const sentPages = new Set<string>();

function warmServiceWorker() {
  const worker = navigator.serviceWorker.controller ?? null;
  navigator.serviceWorker.getRegistration().then((reg) => {
    const target = worker ?? reg?.active;
    if (!target) return;
    const loaded = performance.getEntriesByType("resource").map((e) => e.name);
    const assets = loaded.filter((u) => u.startsWith(`${location.origin}/_next/static/`));
    // Save the 3D model if this page already loaded it (maybe before the worker
    // could), and up front in installed apps, so the map works offline even
    // before it was ever opened.
    const model = isStandalone() || loaded.includes(`${location.origin}${CAMPUS_MODEL_URL}`);
    const pages = [...visitedPages].filter((p) => !sentPages.has(p));
    pages.forEach((p) => sentPages.add(p));
    target.postMessage({ type: "warm", assets, pages, model: model ? CAMPUS_MODEL_URL : false });
  });
}

// Off in development: cached pages would hide code changes while editing.
const swEnabled = () => "serviceWorker" in navigator && process.env.NODE_ENV === "production";

/** Hands pages to the service worker and listens for the install prompt. Render once, in the root layout. */
export function PwaSetup() {
  const pathname = usePathname();

  // iPhones ignore the viewport's userScalable for pinches, so cancel their
  // pinch-zoom gesture directly (see `viewport` in app/layout.tsx). The 3D
  // map's pinch uses pointer events, which this leaves alone.
  useEffect(() => {
    const block = (e: globalThis.Event) => e.preventDefault();
    document.addEventListener("gesturestart", block, { passive: false });
    return () => document.removeEventListener("gesturestart", block);
  }, []);

  // Save the pages viewed (and the app files loaded) so they open offline next time.
  useEffect(() => {
    if (!swEnabled()) return;
    visitedPages.add(pathname);
    let cancelled = false;
    navigator.serviceWorker.ready.then(() => {
      if (!cancelled) warmServiceWorker();
    });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  // A newer service worker just took over (after a deploy). Files and pages
  // loaded under the old one were never saved by this one, so hand them over.
  useEffect(() => {
    if (!swEnabled()) return;
    const onChange = () => {
      sentPages.clear();
      warmServiceWorker();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onChange);
    return () => navigator.serviceWorker.removeEventListener("controllerchange", onChange);
  }, []);

  // The worker is registered by a script in app/layout.tsx.
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault(); // Keep the event for our own button instead of the browser's mini-bar.
      deferred = e as BeforeInstallPromptEvent;
      notify();
    };
    const onInstalled = () => {
      deferred = null;
      notify();
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  return null;
}

/**
 * How this device can install the app: "prompt" (Android/desktop Chrome),
 * "ios" (Safari, by hand from the Share menu), or null (already installed,
 * or a browser that can't).
 */
export function useInstallApp() {
  const mode = useSyncExternalStore(subscribe, getMode, () => null);
  const [iosHelpOpen, setIosHelpOpen] = useState(false);

  const install = async () => {
    if (mode === "ios") {
      setIosHelpOpen(true);
      return;
    }
    if (!deferred) return;
    const event = deferred;
    await event.prompt();
    await event.userChoice;
    deferred = null; // A prompt event can be used only once.
    notify();
  };

  const iosHelp = <IosInstallHelp open={iosHelpOpen} onClose={() => setIosHelpOpen(false)} />;
  return { mode, install, iosHelp };
}

function IosInstallHelp({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      title="Install on iPhone or iPad"
      description="Add UIT Virtual Campus to your Home Screen to open it like an app."
      onClose={onClose}
      footer={<Button onClick={onClose}>Got it</Button>}
    >
      <ol className="flex flex-col gap-3 px-6 pb-2 text-body text-ink">
        <li className="flex items-center gap-3">
          <StepNumber n={1} />
          <span>
            In Safari, tap <Share size={16} className="inline align-text-bottom text-brand-500" aria-label="Share" />{" "}
            <span className="font-medium">Share</span> in the toolbar.
          </span>
        </li>
        <li className="flex items-center gap-3">
          <StepNumber n={2} />
          <span>
            Scroll down and tap{" "}
            <SquarePlus size={16} className="inline align-text-bottom text-brand-500" aria-hidden />{" "}
            <span className="font-medium">Add to Home Screen</span>.
          </span>
        </li>
        <li className="flex items-center gap-3">
          <StepNumber n={3} />
          <span>
            Tap <span className="font-medium">Add</span>. The app appears on your Home Screen.
          </span>
        </li>
      </ol>
    </Modal>
  );
}

function StepNumber({ n }: { n: number }) {
  return (
    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-small font-medium text-brand-600">
      {n}
    </span>
  );
}

const subscribeOnline = (l: () => void) => {
  window.addEventListener("online", l);
  window.addEventListener("offline", l);
  return () => {
    window.removeEventListener("online", l);
    window.removeEventListener("offline", l);
  };
};

/** A small notice while the device has no connection. Render once, in the root layout. */
export function OfflineBanner() {
  const offline = useSyncExternalStore(subscribeOnline, () => !navigator.onLine, () => false);
  if (!offline) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[60] mx-auto flex w-fit max-w-[calc(100vw-32px)] items-center gap-2 rounded-full bg-brand-900 px-4 py-2 text-small text-gray-0 shadow-md"
    >
      <WifiOff size={14} className="shrink-0" />
      You&apos;re offline. The campus map still works; everything else loads when you reconnect.
    </div>
  );
}

/** Full-width button for the sign-in page; renders nothing where the app can't be installed. */
export function InstallAppButton() {
  const { mode, install, iosHelp } = useInstallApp();
  if (!mode) return null;
  return (
    <>
      <Button type="button" variant="ghost" fullWidth iconLeft={<Download size={16} />} onClick={install}>
        Install app
      </Button>
      {iosHelp}
    </>
  );
}
