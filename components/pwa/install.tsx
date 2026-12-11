"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Check, Download, Ellipsis, Share, SquarePlus, WifiOff } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { CAMPUS_MODEL_URL } from "@/lib/campus-model";
import { cn } from "@/lib/utils";

/** The Android app (a signed wrapper around this site), downloaded straight from here. */
export const APK_URL = "/uit-virtual-campus.apk";
export const APK_SIZE = "1.1 MB";
const APK_NAME = "UIT Virtual Campus.apk";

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

function isAndroid() {
  return /Android/i.test(navigator.userAgent);
}

/**
 * Safari itself. Only Safari can add a page to the Home Screen reliably; Chrome, Firefox
 * and Edge on iPhone, and apps' built-in browsers (Facebook, Messenger, Instagram, Viber…),
 * either can't or hide it somewhere else.
 */
function isIosSafari() {
  const ua = navigator.userAgent;
  return (
    /Safari\//.test(ua) &&
    /Version\//.test(ua) &&
    !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|Viber|Zalo|Telegram/i.test(ua)
  );
}

/** Safari's version; Safari 26 (iOS 26) moved Share into the ••• menu. */
function safariVersion() {
  const m = /Version\/(\d+)/.exec(navigator.userAgent);
  return m ? Number(m[1]) : 0;
}

function isIpad() {
  const ua = navigator.userAgent;
  return /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/**
 * "android": download the APK, then show how to install it.
 * "ios": show how to add it to the Home Screen (or to open Safari first).
 * "prompt": the browser's own install prompt (Chrome or Edge on a computer).
 */
type InstallMode = "android" | "ios" | "prompt" | null;

function getMode(): InstallMode {
  if (isStandalone()) return null;
  if (isAndroid()) return "android";
  if (isIos()) return "ios";
  return deferred ? "prompt" : null;
}

function downloadApk() {
  const a = document.createElement("a");
  a.href = APK_URL;
  a.download = APK_NAME;
  document.body.append(a);
  a.click();
  a.remove();
}

const noSubscribe = () => () => {};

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
 * How this device can install the app (see InstallMode), the action for an
 * "Install" button, and the guide it opens (render `help` once, anywhere).
 */
export function useInstallApp() {
  const mode = useSyncExternalStore(subscribe, getMode, () => null);
  const [guide, setGuide] = useState<"android" | "ios" | null>(null);

  const install = async () => {
    if (mode === "android") {
      downloadApk();
      setGuide("android");
      return;
    }
    if (mode === "ios") {
      setGuide("ios");
      return;
    }
    if (!deferred) return;
    const event = deferred;
    await event.prompt();
    await event.userChoice;
    deferred = null; // A prompt event can be used only once.
    notify();
  };

  const close = () => setGuide(null);
  const help = (
    <>
      <AndroidInstallGuide open={guide === "android"} onClose={close} />
      <IosInstallGuide open={guide === "ios"} onClose={close} />
    </>
  );
  return { mode, install, help };
}

function AndroidInstallGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      sheet
      title="Install UIT Virtual Campus"
      onClose={onClose}
      footer={
        <>
          <a href={APK_URL} download={APK_NAME} className={buttonClasses({ variant: "secondary" })}>
            Download again
          </a>
          <Button onClick={onClose}>Done</Button>
        </>
      }
    >
      <p className="flex items-center gap-2 rounded-lg bg-success-bg px-3 py-2 text-small font-medium text-success">
        <Check size={16} className="shrink-0" aria-hidden />
        Your download has started ({APK_SIZE}).
      </p>
      <ol className="mt-4 flex flex-col gap-4 pb-2 text-body text-ink">
        <GuideStep n={1}>
          If Chrome warns about the file, tap <b className="font-semibold">Download anyway</b>. It&apos;s safe: it comes
          from this website.
          <Picture>
            <AndroidDialog
              title="File might be harmful"
              text={`Do you want to keep ${APK_NAME} anyway?`}
              actions={["Cancel", "Download anyway"]}
            />
          </Picture>
        </GuideStep>
        <GuideStep n={2}>
          Tap <b className="font-semibold">Open</b>. If your phone asks, tap <b className="font-semibold">Settings</b>, turn
          on <b className="font-semibold">Allow from this source</b>, then go back.
          <Picture>
            <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2.5 text-[13px] text-[#1f1f1f] shadow-sm">
              Allow from this source
              <span className={cn(HIGHLIGHT, "relative h-[18px] w-8 rounded-full bg-[#0b57d0]")}>
                <span className="absolute top-[3px] right-[3px] size-3 rounded-full bg-white" />
              </span>
            </div>
          </Picture>
        </GuideStep>
        <GuideStep n={3}>
          Tap <b className="font-semibold">Install</b>. If Play Protect warns you, tap{" "}
          <b className="font-semibold">More details</b>, then <b className="font-semibold">Install anyway</b>. The app
          appears with your other apps.
        </GuideStep>
      </ol>
    </Modal>
  );
}

function IosInstallGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const safari = useSyncExternalStore(noSubscribe, isIosSafari, () => true);
  const ipad = useSyncExternalStore(noSubscribe, isIpad, () => false);
  const newSafari = useSyncExternalStore(noSubscribe, () => safariVersion() >= 26, () => true);
  const [copied, setCopied] = useState(false);
  const device = ipad ? "iPad" : "iPhone";

  if (!safari) {
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(location.href);
        setCopied(true);
      } catch {
        // Some apps' browsers block the clipboard; the address is shown to type instead.
      }
    };
    return (
      <Modal
        open={open}
        sheet
        title="Open this page in Safari first"
        description={`You opened it inside another app. Only Safari can put the app on your ${device}'s Home Screen.`}
        onClose={() => {
          setCopied(false);
          onClose();
        }}
        footer={<Button onClick={copy}>{copied ? "Link copied" : "Copy link"}</Button>}
      >
        <ol className="flex flex-col gap-4 pb-2 text-body text-ink">
          <GuideStep n={1}>
            Tap <b className="font-semibold">Copy link</b> below.
          </GuideStep>
          <GuideStep n={2}>
            Open <b className="font-semibold">Safari</b> (the blue compass icon), tap the address bar and paste. Or type{" "}
            <b className="font-semibold">uit-virtualcampus.com</b>.
          </GuideStep>
          <GuideStep n={3}>In Safari, tap the same button again to see the steps.</GuideStep>
        </ol>
      </Modal>
    );
  }

  const steps: ReactNode[] = newSafari
    ? [
        <>
          Tap the <b className="font-semibold">•••</b> button at the {ipad ? "top" : "bottom"} right of the screen.
          <Picture>
            <SafariBar button="more" />
          </Picture>
        </>,
        <>
          Tap <b className="font-semibold">Share</b>.
        </>,
      ]
    : [
        <>
          Tap the <b className="font-semibold">Share</b> button (a square with an arrow) at the{" "}
          {ipad ? "top right" : "bottom"} of the screen.
          <Picture>
            <SafariBar button="share" />
          </Picture>
        </>,
      ];
  steps.push(
    <>
      Scroll down and tap <b className="font-semibold">Add to Home Screen</b>.
      <Picture>
        <div className="overflow-hidden rounded-xl bg-white text-[13px] text-[#1c1c1e] shadow-sm">
          <div className="flex items-center justify-between px-3 py-2">
            Add to Favourites <span aria-hidden>☆</span>
          </div>
          <div className="flex items-center justify-between rounded-xl px-3 py-2 outline-2 -outline-offset-2 outline-amber-500">
            Add to Home Screen <SquarePlus size={15} aria-hidden />
          </div>
        </div>
      </Picture>
    </>,
    <>
      Tap <b className="font-semibold">Add</b> at the top right. Done: look for the UIT icon on your Home Screen.
    </>,
  );

  return (
    <Modal
      open={open}
      sheet
      title={`Put the app on your ${device}`}
      description={`It takes ${steps.length} taps. Keep this page open in Safari.`}
      onClose={onClose}
      footer={<Button onClick={onClose}>Got it</Button>}
    >
      <ol className="flex flex-col gap-4 pb-2 text-body text-ink">
        {steps.map((step, i) => (
          <GuideStep key={i} n={i + 1}>
            {step}
          </GuideStep>
        ))}
      </ol>
    </Modal>
  );
}

/** The orange ring around the button to tap in the pictures. */
const HIGHLIGHT = "outline-2 outline-offset-2 outline-amber-500";

function GuideStep({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-500 text-small font-semibold text-white">
        {n}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </li>
  );
}

/** A small drawing of what the phone will show, beneath a step. */
function Picture({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden className="mt-2 rounded-xl bg-gray-100 p-2.5">
      {children}
    </div>
  );
}

function AndroidDialog({ title, text, actions }: { title: string; text: string; actions: [string, string] }) {
  return (
    <div className="rounded-2xl bg-white px-3.5 py-3 text-[12.5px] leading-snug text-[#1f1f1f] shadow-sm">
      <div className="mb-1 text-[13.5px] font-medium">{title}</div>
      {text}
      <div className="mt-2 flex justify-end gap-4 font-medium text-[#0b57d0]">
        <span>{actions[0]}</span>
        <span className={cn(HIGHLIGHT, "rounded-md px-1")}>{actions[1]}</span>
      </div>
    </div>
  );
}

function SafariBar({ button }: { button: "more" | "share" }) {
  return (
    <div className="flex items-center gap-2 rounded-full bg-white px-2 py-1.5 text-[12.5px] text-[#1c1c1e] shadow-sm">
      <span className="grid size-7 place-items-center">‹</span>
      <span className="flex-1 rounded-full bg-[#7676801f] py-1.5 text-center">uit-virtualcampus.com</span>
      {button === "more" ? (
        <span className={cn(HIGHLIGHT, "grid size-7 place-items-center rounded-full")}>
          <Ellipsis size={18} />
        </span>
      ) : (
        <span className={cn(HIGHLIGHT, "grid size-7 place-items-center rounded-full text-[#007aff]")}>
          <Share size={16} />
        </span>
      )}
    </div>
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
  const { mode, install, help } = useInstallApp();
  if (!mode) return null;
  return (
    <>
      <Button type="button" variant="ghost" fullWidth iconLeft={<Download size={16} />} onClick={install}>
        Install app
      </Button>
      {help}
    </>
  );
}
