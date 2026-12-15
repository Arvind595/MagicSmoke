// BEGIN GENERATED RELEASE
const RELEASE = 3;
const DISPLAY_VERSION = '0.3';
const CACHE_REVISION = '673df88c18df';
const OFFLINE_FILES = {
  "./index.html": "8e64cfda65d2ca304c2de9148687f99cc9c5600c023555e2241bd27530480a51",
  "./app.js?v=102915bc375f": "102915bc375f50241ed7f539b266032dede9c407dace39c12f2f90084a57a068",
  "./fonts/Manrope-OFL.txt": "d6a309fcfb963d329a93baf9df66fa5f3c23a4be2b5f67edf24d6cafecde12ac",
  "./fonts/manrope-bold.woff": "e1b399faea74a8beb08b73e8a1406f9432469cf96cfee8370555eac3e35e9df1",
  "./fonts/manrope-regular.woff": "8b5f66289a1931669e8b6e4ef92745d568d3ee65eedea3ea6b79b696d39bf037",
  "./icons/icon-192.png?v=1ea812081ca0": "1ea812081ca071f6b3109b3ac214deb120de83c6270be9adca5105d23d91031c",
  "./icons/icon-512.png": "528aacc6d8ce963c9d6a59f85256d05770c83eb832fefa82997df3075cbe3bcc",
  "./icons/icon.svg?v=0744a622a367": "0744a622a3673af7ee50262ebb6b5a1f22e6ffbddb1b6f7de3d11f03f7475c22",
  "./icons/maskable-512.png": "0d0e3ea4811ac78b7f5034ca9585ceac93e148dfae375833b1904061a36982ad",
  "./manifest.webmanifest?v=76bcc912cb78": "76bcc912cb780215f9f2d8e35106b6eb87cfb3ea3ba276939a460a4464742723",
  "./release-version.js": "5870491024d198fac6ec23c486de4e8c20243ce3a6326bf02c7dc2ac744e1054",
  "./style.css?v=d181b458088b": "d181b458088b96a574954b0b1f097da1c0d03621749c4263d22489c1bf4feaf4",
  "./theme.js?v=1adcce5a1968": "1adcce5a1968196691d6a25fdbd53ee62f914650121fab2d081e56393f7f2e0d",
  "./updates.js": "1dd3d292d469fae580eaf282ad012db4432a90141c42317cfaea26692d0b4ab2",
  "./voltage-divider.js": "b41e262088670576706198fb8a5588c1c2059e426f10ea563e563432542f85ed"
};
// END GENERATED RELEASE

const scope = self.registration.scope;
const cachePrefix = `magicsmoke:${scope}:`;
const cacheName = `${cachePrefix}${RELEASE}-${CACHE_REVISION}`;
const entry = new URL('./index.html', scope).href;
const digests = new Map(Object.entries(OFFLINE_FILES).map(([path, hash]) => [new URL(path, scope).href, hash]));
const paths = new Set([...digests.keys()].map(address => new URL(address).pathname));

async function fetchVerified(url, expectedHash) {
  const response = await fetch(url, { cache: 'reload' });
  if (!response.ok) throw new Error(`Could not fetch ${url}`);
  const bytes = await response.clone().arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  if (hex !== expectedHash) throw new Error(`Release v${DISPLAY_VERSION} asset does not match: ${url}`);
  return response;
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    try {
      const files = await Promise.all([...digests].map(async ([url, hash]) => [url, await fetchVerified(url, hash)]));
      await Promise.all(files.map(([url, response]) => cache.put(url, response)));
    } catch (error) {
      await caches.delete(cacheName);
      throw error;
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(key => key.startsWith(cachePrefix) && key !== cacheName);
    await Promise.all(old.slice(0, -1).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'magicsmoke-release') event.ports[0]?.postMessage(RELEASE);
});

async function loadAsset(request) {
  // Keep older, already-open tabs working when an asset URL changes in the new release.
  const old = (await caches.keys()).filter(key => key.startsWith(cachePrefix) && key !== cacheName).at(-1);
  const cached = old ? await (await caches.open(old)).match(request) : null;
  return cached ?? fetch(request);
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const bare = url.origin + url.pathname;
  const navigation = request.mode === 'navigate' && (bare === scope || bare === entry);
  if (navigation || digests.has(url.href)) {
    event.respondWith((async () => {
      const key = navigation ? entry : url.href;
      const cache = await caches.open(cacheName);
      const cached = await cache.match(key);
      return cached ?? fetchVerified(key, digests.get(key));
    })());
  } else if (url.searchParams.has('v') && paths.has(url.pathname)) {
    event.respondWith(loadAsset(request));
  }
});
