"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import Image from "next/image";
import type { HeroHover } from "./campus-3d";
import type { RoomLabels } from "./room-labels";
import { cn } from "@/lib/utils";

/** How far the hero's canvas reaches above the picture (a share of its height): room for lifted floors. */
const EXTRA_TOP = 0.35;

/** How long the hero waits on the live model before showing the finished picture instead. */
const INTRO_WAIT_MS = 3000;

/** Live 3D only on computers with a mouse; phones and tablets keep the pictures. */
function wantsLive() {
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches && window.innerWidth >= 768;
}

/**
 * A fresh canvas per mount: a canvas whose WebGL context was released can't get a working one
 * again (React mounts twice in development), and each live view releases its context when it goes.
 */
function newCanvas(parent: HTMLElement, className: string) {
  const canvas = document.createElement("canvas");
  canvas.className = className;
  parent.prepend(canvas);
  return canvas;
}

/** The model's shadow: a blurred dark copy of its picture. */
const SHADOW = "pointer-events-none absolute inset-x-0 top-[28px] h-auto w-full brightness-0 blur-[18px] transition-opacity";

const LABEL_ABOVE = "translate(-50%, calc(-100% - 12px))";
const LABEL_BELOW = "translate(-50%, 16px)";

/**
 * The hero model. Phones (and reduced motion) show the finished picture. On a
 * computer the picture starts with only the ground floors standing, the intro's
 * first frame; the live model takes over from it and the floors rise. If the model
 * isn't ready within INTRO_WAIT_MS, the finished picture fades in and the live model
 * later appears over it without the intro. Live, it's framed identically: hover a room for its number and name,
 * hover a building to lift its floors apart. `avoidRef` is the card above the
 * model: lifted floors stop below it, and a label that would run into it shows
 * under its room instead.
 */
export function LiveHero({ rooms, avoidRef }: { rooms: RoomLabels; avoidRef?: RefObject<HTMLElement | null> }) {
  const holderRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const [late, setLate] = useState(false); // gave up waiting: the finished picture shows
  const [hover, setHover] = useState<HeroHover>(null);

  useEffect(() => {
    const holder = holderRef.current;
    if (!holder || !wantsLive()) return;
    const canvas = newCanvas(holder, "size-full");
    let cancelled = false;
    let hero: Awaited<ReturnType<typeof import("./campus-3d").createHero>> | null = null;
    let observer: IntersectionObserver | null = null;
    let started = false;
    let gaveUp = false;
    const wait = window.setTimeout(() => {
      if (started) return;
      gaveUp = true;
      setLate(true);
    }, INTRO_WAIT_MS);
    import("./campus-3d")
      .then(({ createHero }) => createHero(canvas, {
          rooms,
          extraTop: EXTRA_TOP,
          intro: () => {
            started = true;
            return !gaveUp; // the finished picture is showing: rising floors would undo it
          },
          onHover: setHover,
          avoid: () => avoidRef?.current?.getBoundingClientRect() ?? null,
        }),)
      .then((created) => {
        if (cancelled) return created.dispose();
        hero = created;
        setLive(true);
        observer = new IntersectionObserver(([entry]) => created.setRunning(entry.isIntersecting));
        observer.observe(canvas);
      })
      .catch(() => setLate(true)); // no WebGL, or the model didn't load: the finished picture
    return () => {
      cancelled = true;
      window.clearTimeout(wait);
      observer?.disconnect();
      hero?.dispose();
      canvas.remove();
    };
  }, [avoidRef, rooms]);

  // Above the room, unless that would put the label under the card.
  useLayoutEffect(() => {
    const label = labelRef.current;
    if (!label) return;
    label.style.transform = LABEL_ABOVE;
    const card = avoidRef?.current?.getBoundingClientRect();
    const box = label.getBoundingClientRect();
    if (card && box.top < card.bottom + 4 && box.right > card.left && box.left < card.right) label.style.transform = LABEL_BELOW;
  }, [avoidRef, hover]);

  const room = hover ? rooms[hover.id] : null;
  const named = room && room.name && room.name !== `Room ${room.number}`;

  return (
    <div className="relative">
      {/* The model's shadow: a blurred dark copy of the picture, drawn once. (A CSS drop-shadow
          on the live canvas would be re-blurred every frame.) */}
      <Image
        src="/landing/campus-hero.webp"
        alt=""
        aria-hidden
        width={1600}
        height={727}
        sizes="(max-width: 768px) 100vw, 1000px"
        className={cn(SHADOW, "opacity-30 duration-[1800ms]", !live && !late && "live-intro:opacity-0")}
      />
      {/* While only the ground stands, its shadow; it gives way as the floors rise. */}
      <Image
        src="/landing/campus-ground.webp"
        alt=""
        aria-hidden
        width={1600}
        height={727}
        loading="eager"
        sizes="1000px"
        className={cn(SHADOW, "hidden duration-[1800ms] live-intro:block", live || late ? "opacity-0" : "opacity-30")}
      />
      <Image
        src="/landing/campus-hero.webp"
        alt="3D model of the UIT campus"
        width={1600}
        height={727}
        priority
        sizes="(max-width: 768px) 100vw, 1000px"
        className={cn(
          "relative h-auto w-full transition-opacity duration-700",
          live && "md:opacity-0 md:delay-700",
          !live && !late && "live-intro:opacity-0",
        )}
      />
      {/* The intro's first frame, until the live model takes over (computers only). */}
      <Image
        src="/landing/campus-ground.webp"
        alt=""
        aria-hidden
        width={1600}
        height={727}
        loading="eager" // not preloaded: phones never show it
        sizes="1000px"
        className={cn(
          "pointer-events-none absolute inset-0 hidden h-auto w-full transition-opacity duration-700 live-intro:block",
          (live || late) && "opacity-0 delay-700", // once what replaces it has faded in
        )}
      />
      <div
        ref={holderRef}
        className={cn("absolute inset-x-0 bottom-0 transition-opacity duration-700 max-md:hidden", !live && "pointer-events-none opacity-0")}
        style={{ height: `${(1 + EXTRA_TOP) * 100}%` }}
      >
        {hover && room && (
          <div
            ref={labelRef}
            className="pointer-events-none absolute rounded-control border border-(--border-default) bg-gray-0 px-2.5 py-1 text-small whitespace-nowrap text-ink shadow-sm"
            style={{ left: hover.x, top: hover.y }}
          >
            {named ? (
              <>
                <b className="font-semibold text-heading">{room.number}</b> · {room.name}
              </>
            ) : (
              <>
                Room <b className="font-semibold text-heading">{room.number}</b>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Step 2 of How it works. On a computer, once it scrolls into view, the picture
 * becomes a small live map that flies to `roomId`, highlights it, and flies back.
 */
export function LiveStepMap({ roomId, label }: { roomId: string; label: React.ReactNode }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const pinRef = useRef<HTMLSpanElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || !wantsLive() || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = newCanvas(box, "absolute inset-0 size-full opacity-0 transition-opacity duration-500");
    let cancelled = false;
    let demo: Awaited<ReturnType<typeof import("./campus-3d").createStepDemo>> | null = null;
    const start = () =>
      import("./campus-3d")
        .then(({ createStepDemo }) =>
          createStepDemo(canvas, {
            roomId,
            onPin: (pin) => {
              const el = pinRef.current;
              if (!el) return;
              el.style.opacity = pin ? "1" : "0";
              if (pin) el.style.transform = `translate(${pin.x}px, ${pin.y}px) translate(-50%, calc(-100% - 8px))`;
            },
          }),
        )
        .then((created) => {
          if (cancelled) return created.dispose();
          demo = created;
          canvas.style.opacity = "1";
          setLive(true);
        })
        .catch(() => {});
    // Start when it first comes into view; pause whenever it's out of view.
    let started = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !started) {
          started = true;
          void start();
        }
        demo?.setRunning(entry.isIntersecting);
      },
      { rootMargin: "200px" },
    );
    observer.observe(box);
    return () => {
      cancelled = true;
      observer.disconnect();
      demo?.dispose();
      canvas.remove();
    };
  }, [roomId]);

  const pinClass =
    "absolute rounded-[10px] bg-gray-0 px-2.5 py-1.5 text-[12.5px] whitespace-nowrap shadow-[0_6px_16px_-6px_rgba(0,0,0,0.35)]";

  return (
    <div ref={boxRef} className="relative h-full w-full overflow-hidden rounded-[10px] bg-gray-50">
      <Image
        src="/landing/campus-step.webp"
        alt=""
        fill
        sizes="360px"
        className={cn("object-cover transition-opacity duration-500", live && "opacity-0")}
      />
      {live ? (
        <span ref={pinRef} className={cn(pinClass, "top-0 left-0 opacity-0 transition-opacity duration-300")}>
          {label}
        </span>
      ) : (
        <span className={cn(pinClass, "top-[22%] left-1/2 -translate-x-1/2")}>{label}</span>
      )}
    </div>
  );
}
