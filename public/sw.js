// UIT Virtual Campus service worker.
//
// Offline support covers the app itself and the 3D campus map, nothing more:
//   - App code (/_next/static): hashed file names never change, so cache-first.
//   - Pages: network-first. The last copy of each page is the offline fallback.
//   - The 3D model (/campus*.glb, see lib/campus-model.ts): served from the
//     cache; a cheap HEAD request checks for a changed file in the background.
//     A new model gets a new file name, which is never in the cache, so it is
//     downloaded at once and the old model is dropped.
//   - Icons, logo, fonts: stale-while-revalidate.
// API data, Supabase (auth, storage) and RSC navigation payloads are never
// cached: bookings, timetables and messages must always be live.
const VERSION = "v2";
const STATIC_CACHE = `uitvc-static-${VERSION}`;
const PAGES_CACHE = `uitvc-pages-${VERSION}`;
const MODEL_CACHE = "uitvc-model"; // Not versioned: a new SW must not throw away 5.8 MB.
const CURRENT = [STATIC_CACHE, PAGES_CACHE, MODEL_CACHE];

const OFFLINE_URL = "/offline.html";
// Any model file name: /campus.glb, /campus-v2.glb, …
const MODEL_PATH = /^\/campus(-[\w-]+)?\.glb$/;
const PRECACHE = [OFFLINE_URL, "/icons/icon-192.png"];
// Old builds' chunks pile up after every deploy; keep the newest ones only.
const MAX_STATIC_ENTRIES = 400;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(STATIC_CACHE).then((cache) => cache.addAll(PRECACHE)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !CURRENT.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // backend, fonts CDN, etc.
  if (url.pathname.startsWith("/supabase/") || url.pathname.startsWith("/api/")) return;
  if (url.pathname.endsWith(".apk")) return; // the Android app download: straight from the network, never cached

  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request));
  } else if (MODEL_PATH.test(url.pathname)) {
    event.respondWith(cachedModel(event, url.pathname));
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request));
  } else if (/\.(png|svg|ico|webp|jpg|woff2?|webmanifest)$/.test(url.pathname) || url.pathname === "/manifest.webmanifest") {
    event.respondWith(staleWhileRevalidate(request, event));
  }
});

// The page asks for files it loaded before this worker took control (the very
// first visit), for the page it is on, and, once installed, for the 3D model.
self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "warm") return;
  event.waitUntil(warm(data));
});

// `model` is the model's path (e.g. "/campus-v2.glb"), or false.
async function warm({ assets = [], pages = [], model = false }) {
  const statics = await caches.open(STATIC_CACHE);
  await Promise.all(
    assets
      .filter((u) => new URL(u, self.location.origin).pathname.startsWith("/_next/static/"))
      .map(async (u) => {
        if (!(await statics.match(u))) await statics.add(u).catch(() => {});
      }),
  );
  const pagesCache = await caches.open(PAGES_CACHE);
  await Promise.all(
    pages.map(async (path) => {
      try {
        const res = await fetch(path, { credentials: "same-origin" });
        if (isCacheablePage(res)) await pagesCache.put(pageKey(path), res);
      } catch {
        // Offline; nothing to refresh.
      }
    }),
  );
  if (typeof model === "string" && MODEL_PATH.test(model)) {
    const modelCache = await caches.open(MODEL_CACHE);
    if (!(await modelCache.match(model))) {
      try {
        const res = await fetch(model);
        if (res.ok && res.status === 200) await saveModel(modelCache, model, res);
      } catch {
        // Offline; try again on a later visit.
      }
    }
  }
  await trimStatic();
}

async function networkFirstPage(request) {
  const cache = await caches.open(PAGES_CACHE);
  const key = pageKey(request.url);
  try {
    const res = await fetch(request);
    if (isCacheablePage(res)) cache.put(key, res.clone());
    return res;
  } catch {
    return (await cache.match(key)) || (await caches.match(OFFLINE_URL));
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

async function staleWhileRevalidate(request, event) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request);
  const update = fetch(request)
    .then((res) => {
      if (res.ok) cache.put(request, res.clone());
      return res;
    })
    .catch(() => hit);
  if (hit) {
    event.waitUntil(update);
    return hit;
  }
  return update;
}

async function cachedModel(event, path) {
  const cache = await caches.open(MODEL_CACHE);
  const hit = await cache.match(path);
  if (!hit) {
    const res = await fetch(event.request);
    if (res.ok && res.status === 200) event.waitUntil(saveModel(cache, path, res.clone()));
    return res;
  }
  // Serve the saved model now; replace it in the background if the server has a newer one.
  event.waitUntil(
    (async () => {
      try {
        const head = await fetch(path, { method: "HEAD", cache: "no-store" });
        const now = head.headers.get("etag") || head.headers.get("last-modified");
        const saved = hit.headers.get("etag") || hit.headers.get("last-modified");
        if (head.ok && now && now !== saved) {
          const fresh = await fetch(path, { cache: "no-store" });
          if (fresh.ok) await cache.put(path, fresh);
        }
      } catch {
        // Offline; keep the saved model.
      }
    })(),
  );
  return hit;
}

// Keeps only one model: saving a new file name drops the old one (5+ MB each).
async function saveModel(cache, path, res) {
  await cache.put(path, res);
  const keys = await cache.keys();
  await Promise.all(keys.filter((k) => new URL(k.url).pathname !== path).map((k) => cache.delete(k)));
}

// Pages are keyed by path only: /login?next=... is the same page as /login.
function pageKey(input) {
  const url = new URL(input, self.location.origin);
  return url.origin + url.pathname;
}

function isCacheablePage(res) {
  return res.ok && res.type === "basic" && (res.headers.get("content-type") || "").includes("text/html");
}

async function trimStatic() {
  const cache = await caches.open(STATIC_CACHE);
  const keys = await cache.keys();
  const excess = keys.length - MAX_STATIC_ENTRIES;
  // Cache keys come back in insertion order, so the oldest go first.
  for (let i = 0; i < excess; i++) {
    if (!PRECACHE.includes(new URL(keys[i].url).pathname)) await cache.delete(keys[i]);
  }
}
