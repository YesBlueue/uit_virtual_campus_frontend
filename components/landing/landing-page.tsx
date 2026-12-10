"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  Database,
  DoorOpen,
  Globe,
  MapPin,
  MessageCircle,
  Monitor,
  PartyPopper,
  Search,
  Server,
  Smartphone,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { isStandalone, useInstallApp } from "@/components/pwa/install";
import { Logo } from "@/components/shell/logo";
import { Button, buttonClasses } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { LiveHero, LiveStepMap } from "@/components/landing/live-campus";
import type { RoomLabels } from "@/components/landing/room-labels";
import { getPostLoginPath } from "@/lib/auth/routing";
import { hasSavedSession } from "@/lib/auth/supabase";
import { cn } from "@/lib/utils";

type Device = "android" | "iphone" | "web";

const noSubscribe = () => () => {};

function detectDevice(): Device {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return "android";
  // iPadOS reports itself as a Mac, but a Mac has no touch screen.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iphone";
  return "web";
}

function AndroidIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M17.5 15.3a1 1 0 110-2 1 1 0 010 2m-11 0a1 1 0 110-2 1 1 0 010 2m11.4-6l2-3.4a.4.4 0 00-.7-.4l-2 3.5A12.4 12.4 0 0012 7.9c-1.9 0-3.6.4-5.2 1.1l-2-3.5a.4.4 0 10-.7.4l2 3.4C2.6 11.2.3 14.6 0 18.6h24c-.3-4-2.6-7.4-6.1-9.3" />
    </svg>
  );
}

const WAYS: { id: Device; name: string; action: string; icon: (cls: string) => ReactNode }[] = [
  { id: "android", name: "Android", action: "Install the app", icon: (c) => <AndroidIcon className={c} /> },
  { id: "iphone", name: "iPhone", action: "Add to Home Screen", icon: (c) => <Smartphone className={c} aria-hidden /> },
  { id: "web", name: "Browser", action: "Open it now →", icon: (c) => <Globe className={c} aria-hidden /> },
];

const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: MapPin, title: "Interactive 3D Map", text: "Find any room in 3D by name or number, then fly straight to it on the map." },
  { icon: DoorOpen, title: "Live Room Availability", text: "Rooms free right now, worked out from timetables and approved bookings." },
  { icon: CalendarDays, title: "Class Timetables", text: "See your own weekly timetable, or look up the timetable of any class." },
  { icon: CalendarCheck, title: "Room Booking", text: "Request a room online and get notified as soon as it is approved." },
  { icon: Users, title: "Student Clubs", text: "Browse club profiles, photo galleries and contacts, and join a club." },
  { icon: PartyPopper, title: "Campus Events", text: "University and club events in one list, with the time and the place." },
  { icon: MessageCircle, title: "Messages & Alerts", text: "Chat with other students, and get alerts for your bookings and events." },
  { icon: Smartphone, title: "Works on Any Phone", text: "Install it straight from the browser, with no app store download needed." },
];

/** The poster's numbers. The room count comes from the room labels; the rest are as of December 2026. */
const COUNTS = [
  { value: "725", label: "timetable entries" },
  { value: "107", label: "subjects" },
  { value: "7", label: "student clubs" },
];

/** Numbers band count-up: each number counts from 0, one after another, when the band scrolls into view. */
const COUNT_MS = 2000;
const COUNT_STAGGER_MS = 250;

/**
 * Counts the band's numbers up once, the first time the band is mostly on screen. The real
 * numbers are in the page (for search engines, screen readers and slow scripts); the visible
 * copies are reset to 0 only once this runs, and skipped entirely when motion is reduced.
 */
function useCountUp() {
  const ref = useRef<HTMLDListElement>(null);
  useEffect(() => {
    const band = ref.current;
    if (!band || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Write to React's own text nodes so it never loses track of them.
    const nums = [...band.querySelectorAll<HTMLElement>("[data-count]")].map((el) => ({
      node: el.firstChild as Text,
      to: Number(el.dataset.count),
    }));
    nums.forEach(({ node }) => (node.nodeValue = "0"));
    let raf = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          let running = false;
          nums.forEach(({ node, to }, i) => {
            const t = Math.min(1, Math.max(0, (now - start - i * COUNT_STAGGER_MS) / COUNT_MS));
            if (t < 1) running = true;
            node.nodeValue = String(Math.round(to * (1 - (1 - t) ** 3)));
          });
          if (running) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.6 },
    );
    io.observe(band);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      nums.forEach(({ node, to }) => (node.nodeValue = String(to)));
    };
  }, []);
  return ref;
}

const STACK: { icon: LucideIcon; title: string; lines: string[]; host: string }[] = [
  { icon: Monitor, title: "Web App", lines: ["Next.js · React", "Three.js 3D"], host: "on Vercel" },
  { icon: Server, title: "REST API", lines: ["Spring Boot", "Java 21"], host: "on Render" },
  { icon: Database, title: "Data & Sign-in", lines: ["PostgreSQL", "Supabase Auth"], host: "on Supabase" },
];

const TEAM = [
  { name: "Thaw Thaw Tun", initials: "TT", role: "Knowledge Engineering" },
  { name: "Kaung Set Thar", initials: "KS", role: "Software Engineering" },
];

const WRAP = "mx-auto w-[min(1160px,100%-40px)]";
const H2 = "text-center text-[30px] leading-tight font-semibold tracking-[-0.01em] text-balance text-heading max-md:text-[28px]";
const SUB = "mx-auto mt-1.5 max-w-[680px] text-center text-[16px] text-balance text-secondary max-md:mt-2 max-md:text-[15.5px]";

/** The room the "See it on the map" step flies to. */
const STEP_ROOM = { id: "room_325", number: "325" };

/**
 * The public front page at "/". In a browser everyone sees it, signed in or not.
 * Inside the installed app, signed-in people skip it and go to their dashboard.
 */
export function LandingPage({ rooms }: { rooms: RoomLabels }) {
  const router = useRouter();
  const { user, loading, isAuthenticated, enterGuestMode } = useAuth();
  const { mode: installMode, install, iosHelp } = useInstallApp();
  const countRef = useCountUp();
  const device = useSyncExternalStore(noSubscribe, detectDevice, () => "web" as Device);
  // A saved session means this person has signed in here before: /login shows
  // "Signing you in…" while the backend wakes, then sends them on.
  const savedSession = useSyncExternalStore(noSubscribe, hasSavedSession, () => false);
  const inApp = useSyncExternalStore(noSubscribe, isStandalone, () => false);
  const signedIn = savedSession || (isAuthenticated && !!user);
  const [help, setHelp] = useState<"android" | "android-qr" | "iphone-qr" | null>(null);
  const dockRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!inApp) return;
    if (savedSession) router.replace("/login");
    else if (!loading && isAuthenticated && user) router.replace(getPostLoginPath(user));
  }, [inApp, isAuthenticated, loading, router, savedSession, user]);

  const choose = (way: Device) => {
    if (way === "web") {
      if (signedIn) {
        router.push("/login"); // signed in: on to their dashboard
        return;
      }
      enterGuestMode();
      router.push("/student/map");
    } else if (way !== device) {
      // On a computer (or the other kind of phone): open the site on the right phone first.
      setHelp(way === "android" ? "android-qr" : "iphone-qr");
    } else if (way === "android" && installMode !== "prompt") {
      setHelp("android"); // Chrome hasn't offered its install prompt (yet): show the menu steps.
    } else {
      void install(); // Android: Chrome's install prompt. iPhone: the Add to Home Screen steps.
    }
  };

  if (inApp && savedSession) return null;

  return (
    <div className="min-h-screen bg-gray-0">
      <nav className="mx-auto flex h-16 w-[min(1160px,100%-40px)] items-center justify-between gap-2.5">
        <Logo
          subtitle
          size={34}
          className="min-w-0 max-[375px]:gap-2 max-[375px]:[&_.font-semibold]:text-[15px]"
          subtitleClassName="max-[375px]:hidden"
        />
        {/* /login sends signed-in people straight on to their dashboard. */}
        <Link href="/login" className={cn(buttonClasses({ variant: "secondary", size: "lg" }), "shrink-0 max-[375px]:px-3")}>
          {signedIn ? "Open dashboard" : "Sign in"}
        </Link>
      </nav>

      <header
        className="relative overflow-x-clip pt-3.5 pb-7 max-md:pt-5 max-md:pb-8"
        style={{ background: "linear-gradient(#fff, var(--color-brand-50) 55%, var(--color-brand-50) 75%, #fff)" }}
      >
        {/* The dots fade out towards the bottom, so the hero runs into the white section below. */}
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background: "radial-gradient(circle at 1px 1px, var(--color-brand-200) 1px, transparent 1.5px) 0 0 / 22px 22px",
            maskImage: "linear-gradient(#000 60%, transparent)",
          }}
        />
        {/* Keeps the dots out from behind the headline. */}
        <div
          aria-hidden
          className="absolute inset-0"
          style={{ background: "radial-gradient(60% 45% at 50% 18%, #fff 35%, transparent 75%)" }}
        />
        <div className="relative mx-auto flex w-[min(1160px,100%-40px)] flex-col items-center text-center">
          {/* Text and dock sit above the live model's canvas, which reaches up behind them. */}
          <h1 className="relative z-10 text-[clamp(34px,4.6vw,58px)] leading-[1.04] font-semibold tracking-[-0.03em] text-balance text-heading">
            Your campus, <span className="text-brand-500">in your pocket</span>
          </h1>
          <p className="relative z-10 mt-2.5 text-[18px] leading-7 text-balance text-secondary max-md:text-[16.5px] md:whitespace-nowrap">
            Find any room on a 3D map, see what&apos;s free, and check your classes.
          </p>

          <div
            ref={dockRef}
            className={cn(
              "relative z-10 mt-5 flex w-max max-w-full items-stretch gap-1 rounded-[18px] border border-(--border-default) bg-gray-0 p-[7px] text-left",
              "shadow-[0_24px_60px_-24px_rgba(0,47,53,0.45)]",
              // On phones the list sits on the model's front edge.
              "max-md:order-4 max-md:-mt-4 max-md:w-full max-md:flex-col",
            )}
          >
            <div className="mr-0.5 flex flex-col justify-center border-r border-gray-100 pr-4 pl-3 max-md:border-0 max-md:px-3 max-md:pt-1.5 max-md:pb-2">
              <span className="text-[15px] leading-5 font-semibold text-heading">Open Virtual Campus</span>
              <span className="text-[12.5px] text-muted">Pick how you&apos;d like it</span>
            </div>
            {WAYS.map((way) => {
              const mine = way.id === device;
              return (
                <button
                  key={way.id}
                  type="button"
                  onClick={() => choose(way.id)}
                  className={cn(
                    "flex cursor-pointer items-center gap-2.5 rounded-xl py-[9px] pr-4 pl-3 text-left",
                    mine ? "bg-brand-500 text-white hover:bg-brand-600" : "text-heading hover:bg-gray-50",
                  )}
                >
                  {way.icon(cn("size-5 shrink-0", mine ? "text-white" : "text-brand-600"))}
                  <span className="flex flex-col leading-tight">
                    <span className="text-[15px] font-semibold">{way.name}</span>
                    <span className={cn("text-[12.5px]", mine ? "text-brand-100" : "text-muted")}>{way.action}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Sized by the window's height too, so the whole model shows on a laptop's first screen. */}
          <div className="mt-[18px] w-[min(1000px,100%,calc((100svh_-_312px)*2.2))] min-w-[520px] max-md:order-3 max-md:-mx-5 max-md:w-[calc(100%+40px)] max-md:min-w-0">
            <LiveHero rooms={rooms} avoidRef={dockRef} />
          </div>
        </div>
      </header>

      <section className="py-[72px] max-md:py-14">
        <div className={WRAP}>
          <h2 className={H2}>Everything for campus life</h2>
          <p className={SUB}>
            A web app that brings the whole UIT campus to your phone. Explore every building in 3D, find any room, see
            what&apos;s free right now, and keep up with classes, clubs and events, all in one place.
          </p>
          <ul className="mt-10 grid grid-cols-2 gap-x-14 gap-y-[26px] max-md:mt-7 max-md:grid-cols-1 max-md:gap-y-[18px]">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3.5">
                <span className="grid size-[42px] shrink-0 place-items-center rounded-full bg-brand-50 max-md:size-10">
                  <Icon size={22} strokeWidth={1.8} className="text-brand-600" aria-hidden />
                </span>
                <span>
                  <h3 className="text-[18px] leading-snug font-semibold text-heading max-md:text-[17px]">{title}</h3>
                  <p className="mt-0.5 text-[15px] leading-[1.45] text-secondary max-md:text-[14.5px]">{text}</p>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-t border-gray-100 bg-gray-50 py-[72px] max-md:py-14">
        <div className={WRAP}>
          <h2 className={H2}>How it works</h2>
          <p className="mt-1.5 text-center text-[16px] text-secondary">
            From &ldquo;where is it?&rdquo; to a booked room in under a minute.
          </p>
          <div className="mt-9 grid grid-cols-3 gap-5 max-md:mt-7 max-md:grid-cols-1 max-md:gap-3">
            <Step n={1} title="Search" text={`Type a room's name or number, like “${STEP_ROOM.number}”.`}>
              <div className="w-full max-w-[280px] rounded-[10px] border border-(--border-default) bg-gray-0 text-left shadow-[0_8px_20px_-10px_rgba(0,0,0,0.2)]">
                <div className="flex items-center gap-2 border-b border-gray-100 px-3 py-2.5 text-heading">
                  <Search size={15} className="text-icon-muted" aria-hidden />
                  {STEP_ROOM.number}
                  <span className="h-4 w-px animate-pulse bg-brand-500" />
                </div>
                <div className="flex justify-between px-3 py-2 text-[13px]">
                  <span className="font-medium text-heading">Room {STEP_ROOM.number}</span>
                  <span className="text-success">Free now</span>
                </div>
              </div>
            </Step>
            <Step n={2} title="See it on the map" text="The 3D map flies to the room and shows if it's free right now." flush>
              <LiveStepMap
                roomId={STEP_ROOM.id}
                label={
                  <>
                    <b className="font-semibold text-heading">Room {STEP_ROOM.number}</b> · <span className="text-success">Free now</span>
                  </>
                }
              />
            </Step>
            <Step n={3} title="Book it" text="Sign in with your UIT email to reserve it for a study group.">
              <div className="w-full max-w-[280px] rounded-[10px] border border-(--border-default) bg-gray-0 p-3 text-[13px] max-md:px-3 max-md:py-2 shadow-[0_8px_20px_-10px_rgba(0,0,0,0.2)]">
                <div className="flex justify-between py-1 max-md:py-0.5">
                  <span>Room 421</span>
                  <span className="font-medium text-heading">2:00 – 3:00 PM</span>
                </div>
                <div className="flex justify-between py-1 max-md:py-0.5">
                  <span>Study group</span>
                  <span className="font-medium text-heading">6 people</span>
                </div>
                <div className="mt-2 rounded-lg bg-success-bg py-1.5 max-md:mt-1.5 max-md:py-1 text-center font-medium text-success">Booking approved</div>
              </div>
            </Step>
          </div>
        </div>
      </section>

      <div className="bg-brand-600 py-11 text-white">
        <dl ref={countRef} className={cn(WRAP, "grid grid-cols-4 max-md:grid-cols-2 max-md:gap-y-6")}>
          {[{ value: String(Object.keys(rooms).length), label: "rooms in 3D" }, ...COUNTS].map(({ value, label }, i) => (
            <div
              key={label}
              className={cn("flex flex-col-reverse px-3 text-center", i > 0 && "border-l border-white/20", i === 2 && "max-md:border-0")}
            >
              <dt className="mt-2 text-[15px] text-brand-100">{label}</dt>
              <dd className="text-[44px] leading-none font-semibold tracking-[-0.02em] tabular-nums max-md:text-[36px]">
                <span className="sr-only">{value}</span>
                <span aria-hidden data-count={value}>{value}</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <section className="py-[72px] max-md:py-14">
        <div className={WRAP}>
          <h2 className={H2}>How it&apos;s built</h2>
          <div className="mt-9 flex items-center gap-3 max-md:hidden">
            {STACK.map(({ icon: Icon, title, lines, host }, i) => (
              <div key={title} className="contents">
                {i > 0 && <ChevronRight size={20} className="shrink-0 text-brand-500" aria-hidden />}
                <div className="flex-1 rounded-2xl border border-(--border-default) bg-gray-0 p-[18px] text-center">
                  <Icon size={26} strokeWidth={1.8} className="mx-auto mb-1.5 text-brand-600" aria-hidden />
                  <span className="block text-[18px] font-semibold text-heading">{title}</span>
                  {lines.map((line) => (
                    <span key={line} className="block text-[14.5px] leading-snug text-secondary">{line}</span>
                  ))}
                  <span className="mt-1 block text-[14px] font-semibold text-brand-600">{host}</span>
                </div>
              </div>
            ))}
          </div>
          {/* Phones: one card, the three parts as rows joined by a line. */}
          <ol className="mt-7 rounded-2xl border border-(--border-default) bg-gray-0 px-4 py-1.5 md:hidden">
            {STACK.map(({ icon: Icon, title, lines, host }, i) => (
              <li key={title} className={cn("relative flex gap-3.5 py-3", i > 0 && "border-t border-gray-100")}>
                {i < STACK.length - 1 && <span aria-hidden className="absolute top-[52px] -bottom-3 left-5 w-px bg-brand-200" />}
                <span className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50">
                  <Icon size={22} strokeWidth={1.8} className="text-brand-600" aria-hidden />
                </span>
                <span className="flex flex-col">
                  <span className="text-[16px] font-semibold text-heading">{title}</span>
                  <span className="text-[14px] text-secondary">{lines.join(" · ")}</span>
                  <span className="text-[13.5px] font-semibold text-brand-600">{host}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-t border-gray-100 py-[72px] max-md:py-14">
        <div className={WRAP}>
          <span className="mb-2 block text-center text-[13px] font-semibold tracking-[0.08em] text-brand-600 uppercase">About</span>
          <h2 className={H2}>Built by UIT students</h2>
          <p className={SUB}>A final-year project at the University of Information Technology.</p>
          <div className="mt-7 flex justify-center gap-12 max-md:grid max-md:grid-cols-2 max-md:gap-2.5">
            {TEAM.map((person) => (
              <div
                key={person.name}
                className="flex items-center gap-3 max-md:flex-col max-md:gap-2 max-md:rounded-[14px] max-md:border max-md:border-(--border-default) max-md:px-2 max-md:py-3.5 max-md:text-center"
              >
                <span className="grid size-11 place-items-center rounded-full bg-brand-500 font-semibold text-white">{person.initials}</span>
                <span className="flex flex-col">
                  <span className="font-semibold text-heading">{person.name}</span>
                  <span className="text-[14px] text-muted max-md:text-[13px]">{person.role}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-gray-100 py-7 text-small text-muted max-md:pt-5 max-md:pb-7">
        <div className="mx-auto flex w-[min(1160px,100%-40px)] flex-wrap items-center justify-between gap-3 max-md:flex-col max-md:items-start">
          <span>
            © {new Date().getFullYear()} UIT Virtual Campus<span className="max-md:hidden"> · </span>
            <br className="md:hidden" />
            University of Information Technology
          </span>
          <span className="flex gap-4 max-md:gap-2">
            {[
              { href: "/login", label: "Sign in" },
              { href: "/signup", label: "Sign up" },
            ].map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className="hover:text-brand-500 max-md:grid max-md:min-h-11 max-md:place-items-center max-md:rounded-control max-md:border max-md:border-(--border-default) max-md:px-3.5 max-md:font-medium max-md:text-ink"
              >
                {label}
              </Link>
            ))}
          </span>
        </div>
      </footer>

      {iosHelp}
      <Modal
        open={help === "android"}
        title="Install on Android"
        description="Add UIT Virtual Campus to your Home Screen to open it like an app."
        onClose={() => setHelp(null)}
        footer={<Button onClick={() => setHelp(null)}>Got it</Button>}
      >
        <ol className="flex flex-col gap-3 px-6 pb-2 text-body text-ink">
          <HelpStep n={1}>In Chrome, tap the <span className="font-medium">⋮</span> menu at the top right.</HelpStep>
          <HelpStep n={2}>
            Tap <span className="font-medium">Add to Home screen</span> (or <span className="font-medium">Install app</span>).
          </HelpStep>
          <HelpStep n={3}>Tap <span className="font-medium">Install</span>. The app appears on your Home Screen.</HelpStep>
        </ol>
      </Modal>
      <Modal
        open={help === "android-qr" || help === "iphone-qr"}
        title={help === "iphone-qr" ? "Get it on your iPhone" : "Get it on your Android phone"}
        description="Scan this with your phone's camera to open Virtual Campus there."
        onClose={() => setHelp(null)}
        footer={<Button onClick={() => setHelp(null)}>Done</Button>}
      >
        <div className="flex items-center gap-5 px-6 pb-2 max-sm:flex-col max-sm:text-center">
          {/* unoptimized: a plain SVG, already crisp at any size. */}
          <Image
            src="/landing/qr-home.svg"
            alt="QR code for uit-virtualcampus.com"
            width={148}
            height={148}
            unoptimized
            className="shrink-0 rounded-lg border border-(--border-default) p-1.5"
          />
          <p className="text-body text-ink">
            {help === "iphone-qr" ? (
              <>Open the link in <span className="font-medium">Safari</span>, tap Share, then <span className="font-medium">Add to Home Screen</span>.</>
            ) : (
              <>Open the link in <span className="font-medium">Chrome</span>, then tap <span className="font-medium">Android · Install the app</span>.</>
            )}
          </p>
        </div>
      </Modal>
    </div>
  );
}

function Step({ n, title, text, flush, children }: { n: number; title: string; text: string; flush?: boolean; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-(--border-default) bg-gray-0">
      <div
        className={cn(
          "grid h-40 place-items-center border-b border-gray-100 bg-gray-50 max-md:h-[118px]",
          flush ? "p-3.5 max-md:p-2.5" : "p-5 max-md:px-4 max-md:py-3 md:max-lg:p-3",
        )}
      >
        {children}
      </div>
      <div className="px-5 pt-[18px] pb-[22px] max-md:px-4 max-md:pt-3 max-md:pb-3.5">
        <div className="max-md:flex max-md:items-center max-md:gap-2.5">
          <span className="inline-grid size-[26px] shrink-0 place-items-center rounded-full bg-brand-500 text-[13px] font-semibold text-white max-md:size-6 max-md:text-[12.5px]">
            {n}
          </span>
          <h3 className="mt-2 text-[19px] leading-snug font-semibold text-heading max-md:mt-0 max-md:text-[17px]">{title}</h3>
        </div>
        <p className="mt-1 text-[14.5px] text-secondary max-md:text-[14px]">{text}</p>
      </div>
    </div>
  );
}

function HelpStep({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-small font-medium text-brand-600">
        {n}
      </span>
      <span>{children}</span>
    </li>
  );
}
