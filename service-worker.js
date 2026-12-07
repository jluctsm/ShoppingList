const CACHE = 'shoppinglist-shell-v3';
const FILES = ['./', './index.html', './Android/', './Android/index.html', './Android/manifest.webmanifest', './iPhone/', './iPhone/index.html', './iPhone/manifest.webmanifest', './style.css', './app.js', './manifest.webmanifest', './icons/icon.svg', './apple-touch-icon.png', './android-icon-192.png', './android-icon-512.png'];
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request).then(response => { const copy = response.clone(); caches.open(CACHE).then(cache => cache.put(event.request, copy)); return response; }).catch(() => caches.match('./index.html'))));
});
