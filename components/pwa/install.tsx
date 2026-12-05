"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share, SquarePlus } from "lucide-react";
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

/** Registers the service worker and listens for the install prompt. Render once, in the root layout. */
export function PwaSetup() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
        // No offline page then; the app itself works the same.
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
