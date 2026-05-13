const CACHE_NAME = 'psydefx-v1';
const ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS);
    })
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  
  // Bypass Service Worker for development critical traffic:
  // 1. Internal platform auth bridge and auth redirects
  // 2. Vite HMR and client scripts
  // 3. Module scripts in dev mode
  if (
    url.hostname.includes('aistudio.google.com') || 
    url.pathname.includes('@vite/client') || 
    url.pathname.includes('node_modules') || 
    url.pathname.endsWith('.tsx') ||
    url.pathname.endsWith('.ts')
  ) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((response) => {
      // Return cached response if found, else fetch from network
      return response || fetch(event.request).catch(() => {
        // Only return index.html for navigation requests that fail
        if (event.request.mode === 'navigate') {
          return caches.match('/');
        }
        return null;
      });
    })
  );
});
