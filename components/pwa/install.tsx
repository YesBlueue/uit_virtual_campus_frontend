"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Download, Share, SquarePlus, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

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

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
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

// Off in development: cached pages would hide code changes while editing.
const swEnabled = () => "serviceWorker" in navigator && process.env.NODE_ENV === "production";

/** Registers the service worker and listens for the install prompt. Render once, in the root layout. */
export function PwaSetup() {
  const pathname = usePathname();

  // Save the page being viewed (and, the first time, the app files it loaded
  // before the service worker existed) so it opens offline next time.
  useEffect(() => {
    if (!swEnabled()) return;
    let cancelled = false;
    navigator.serviceWorker.ready.then((reg) => {
      if (cancelled || !reg.active) return;
      const assets = performance
        .getEntriesByType("resource")
        .map((e) => e.name)
        .filter((u) => u.startsWith(`${location.origin}/_next/static/`));
      // Installed apps get the 3D map up front, so it works offline before the map was ever opened.
      reg.active.postMessage({ type: "warm", assets, pages: [pathname], model: isStandalone() });
    });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  useEffect(() => {
    if (swEnabled()) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
        // No offline support then; the app itself works the same.
      });
    }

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
