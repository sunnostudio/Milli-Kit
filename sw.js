// Milli Kit — 最小Service Worker（PWAインストール条件＋App Shellキャッシュ）
// 段階拡張前提：プリキャッシュ一覧とバージョンのみ管理。外部オリジンには触らない。
"use strict";

const CACHE = "milli-kit-v19";
const PRECACHE = [
  "/",
  "/profile/",
  "/profile/profile.css",
  "/profile/profile.js",
  "/profile/templates.js",
  "/kit.css",
  "/kit.js",
  "/data/i18n.js",
  "/data/members.js",
  "/images/rogo/milliprof-maker-rogo.svg",
  "/manifest.webmanifest",
  "/sw-register.js",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return; // 外部は触らない

  // ナビゲーション：network-first＋キャッシュ fallback
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      }).catch(() => caches.match(req).then((m) => m || caches.match("/")))
    );
    return;
  }
  // 静的：cache-first＋取得時キャッシュ
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    }))
  );
});
