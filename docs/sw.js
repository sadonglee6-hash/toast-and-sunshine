// The build inserts a content hash and integrity digests for this release.
const files = {
  "./": "sha256-JmSJAXs83TCjNtgQAM1b1pJSpiU9oAA64srExJUIPJQ=",
  "manifest.webmanifest": "sha256-b7IRr1e7mHxubPb18Dd+XegI0e6VmTnvXJkzT4ZEE5M=",
  "icons/toast-192.png": "sha256-TO1nhIWH+0J85+NYDK1dvTml4HRDbEkaoNKmOqNHMZY=",
  "icons/toast-512.png": "sha256-wYov2MJyEjOTmr/lopQYnB5JM48Yy2+7A81onfU6Pn4="
};
const root = new URL(self.registration.scope);
const prefix = 'toast-and-sunshine:' + root.pathname + ':';
const cacheName = prefix + '415cd433ef01d2c3a7';
const home = root.href;
const index = new URL('index.html', root).href;
const resources = new Set(Object.keys(files).map(path => new URL(path, root).href));

let preparing;
function prepareOffline() {
  if (!preparing) preparing = fillCache().finally(() => { preparing = null; });
  return preparing;
}

async function fillCache() {
  const cache = await caches.open(cacheName);
  const missing = [];
  for (const [path, integrity] of Object.entries(files)) {
    const url = new URL(path, root).href;
    if (!(await cache.match(url))) missing.push(new Request(url, { cache: 'reload', integrity }));
  }
  if (missing.length) await cache.addAll(missing);
}

self.addEventListener('install', event => {
  event.waitUntil(prepareOffline().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data !== 'check-offline' || !event.ports[0]) return;
  event.waitUntil(prepareOffline().then(
    () => event.ports[0].postMessage({ ready: true }),
    () => event.ports[0].postMessage({ ready: false })
  ));
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  const key = url.href === index ? home : url.href;
  if (!resources.has(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(key)) || fetch(event.request);
  })());
});
