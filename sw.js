// BEGIN GENERATED RELEASE
const RELEASE = 2;
const DISPLAY_VERSION = '0.2';
const CACHE_REVISION = '4bef4b7f63b4';
const OFFLINE_FILES = {
  "./index.html": "27f22969956f4f6b06e32b825be353b8fe37aef308a02634428091f79c60111f",
  "./app.js?v=32e632592192": "32e632592192ca6a4510f5636064631d183fb1c83f7c2b486f72427b9869fba4",
  "./fonts/Manrope-OFL.txt": "d6a309fcfb963d329a93baf9df66fa5f3c23a4be2b5f67edf24d6cafecde12ac",
  "./fonts/manrope-bold.woff": "e1b399faea74a8beb08b73e8a1406f9432469cf96cfee8370555eac3e35e9df1",
  "./fonts/manrope-regular.woff": "8b5f66289a1931669e8b6e4ef92745d568d3ee65eedea3ea6b79b696d39bf037",
  "./icons/icon-192.png?v=1ea812081ca0": "1ea812081ca071f6b3109b3ac214deb120de83c6270be9adca5105d23d91031c",
  "./icons/icon-512.png": "528aacc6d8ce963c9d6a59f85256d05770c83eb832fefa82997df3075cbe3bcc",
  "./icons/icon.svg?v=0744a622a367": "0744a622a3673af7ee50262ebb6b5a1f22e6ffbddb1b6f7de3d11f03f7475c22",
  "./icons/maskable-512.png": "0d0e3ea4811ac78b7f5034ca9585ceac93e148dfae375833b1904061a36982ad",
  "./manifest.webmanifest?v=76bcc912cb78": "76bcc912cb780215f9f2d8e35106b6eb87cfb3ea3ba276939a460a4464742723",
  "./release-version.js": "5870491024d198fac6ec23c486de4e8c20243ce3a6326bf02c7dc2ac744e1054",
  "./style.css?v=10bce8e1a1e0": "10bce8e1a1e012a29d99495e84a95cee6612344ae87b185c2ee7648e4bc5c037",
  "./updates.js": "f1fb224aeb5a10596d72b5c3e6ec8e7739ad9829b9f542005ff5d826f2eaf51d",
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
