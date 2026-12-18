/*
  guaita.MDeditor — service worker (offline cache)
  Copyright (C) 2026 SBS BiM Consulting, Jordi Subirós
  SPDX-License-Identifier: AGPL-3.0-only

  Strategy: precache the app shell on install; afterwards answer from the cache
  and refresh it from the network in the background (stale-while-revalidate).
  Bump VERSION on every release so old caches are removed.
*/
var VERSION = '2.5.0';
var CACHE = 'guaitaMDeditor-v' + VERSION;
var APP_CA = './guaitaMDeditor_v2.5.0.html';
var APP_EN = './guaitaMDeditor_v2.5.0_en.html';
var CORE = [
  './', './index.html', './ca/', './en/',
  APP_CA, APP_EN,
  './manifest.webmanifest', './manifest.en.webmanifest',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png',
  './icons/icon-maskable-512.png', './icons/apple-touch-icon.png',
  './favicon.ico', './icons/favicon-16.png', './icons/favicon-32.png', './icons/icon-mono-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf('guaitaMDeditor-') === 0 && k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(function (cache) {
      return cache.match(req, { ignoreSearch: true }).then(function (hit) {
        var net = fetch(req).then(function (res) {
          if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
          return res;
        }).catch(function () { return null; });
        if (hit) { e.waitUntil(net); return hit; }
        return net.then(function (res) {
          if (res) return res;
          if (req.mode === 'navigate') {
            var lang = (self.navigator && self.navigator.language || '').toLowerCase();
            return cache.match(lang.indexOf('ca') === 0 ? APP_CA : APP_EN);
          }
          return Response.error();
        });
      });
    })
  );
});
