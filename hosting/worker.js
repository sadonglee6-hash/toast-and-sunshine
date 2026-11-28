// The build inserts a content hash and integrity digests for this release.
const files = RELEASE_FILES;
const root = new URL(self.registration.scope);
const prefix = 'toast-and-sunshine:' + root.pathname + ':';
const cacheName = prefix + 'RELEASE_ID';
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
