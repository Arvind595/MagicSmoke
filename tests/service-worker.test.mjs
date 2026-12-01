import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const root = new URL('../', import.meta.url);
const workerCode = await readFile(new URL('sw.js', root), 'utf8');
const release = JSON.parse(await readFile(new URL('deployment-manifest.json', root), 'utf8'));
const scope = 'https://arvind595.github.io/MagicSmoke/';
const prefix = `magicsmoke:${scope}:`;
const key = `${prefix}${release.version}-${release.cacheRevision}`;
const appUrl = new URL(Object.keys(release.files).find(path => path.startsWith('./app.js?v=')), scope).href;

function worker({ corruptUrl } = {}) {
  const listeners = new Map();
  const store = new Map();
  let online = true;
  let installed = false;
  let claimed = false;
  const caches = {
    keys: async () => [...store.keys()],
    delete: async name => store.delete(name),
    open: async name => {
      if (!store.has(name)) store.set(name, new Map());
      const cache = store.get(name);
      return {
        match: async request => cache.get(typeof request === 'string' ? request : request.url)?.clone(),
        put: async (url, response) => cache.set(url, response.clone()),
      };
    },
  };
  runInNewContext(workerCode, {
    URL, Uint8Array, crypto: webcrypto, caches,
    self: {
      registration: { scope }, location: new URL(scope),
      addEventListener: (type, listener) => listeners.set(type, listener),
      skipWaiting: async () => { installed = true; },
      clients: { claim: async () => { claimed = true; } },
    },
    fetch: async request => {
      if (!online) throw new Error('No network');
      const url = typeof request === 'string' ? request : request.url;
      if (url === corruptUrl) return new Response('outdated asset');
      const file = new URL(url).pathname.slice(new URL(scope).pathname.length);
      return new Response(await readFile(new URL(file, root)));
    },
  });
  return {
    store, caches,
    get installed() { return installed; }, get claimed() { return claimed; },
    goOffline: () => { online = false; },
    dispatch(type) {
      let pending;
      listeners.get(type)({ waitUntil: value => { pending = value; } });
      return pending;
    },
    get(url, mode = 'cors') {
      let response;
      listeners.get('fetch')({ request: { url, method: 'GET', mode }, respondWith: value => { response = value; } });
      return response;
    },
  };
}

test('the complete Pages release works offline and leaves the update feed uncached', async () => {
  const app = worker();
  await app.caches.open(`${prefix}older`);
  const prior = await app.caches.open(`${prefix}prior`);
  const priorAsset = `${scope}app.js?v=obsolete`;
  await prior.put(priorAsset, new Response('previous script'));
  await app.caches.open('another-app');
  await app.dispatch('install');
  await app.dispatch('activate');
  app.goOffline();
  assert.ok(app.installed && app.claimed);
  assert.deepEqual([...app.store.keys()], [`${prefix}prior`, 'another-app', key]);
  assert.match(await (await app.get(`${scope}?offline=1`, 'navigate')).text(), /Voltage divider/);
  assert.match(await (await app.get(appUrl)).text(), /calculateDivider/);
  assert.equal(await (await app.get(priorAsset)).text(), 'previous script');
  assert.equal(app.get(`${scope}version.json`), undefined);
  assert.equal(app.get('https://example.com/MagicSmoke/', 'navigate'), undefined);
});

test('an incomplete release never activates or removes the preceding cache', async () => {
  const app = worker({ corruptUrl: appUrl });
  await app.caches.open(`${prefix}prior`);
  await assert.rejects(app.dispatch('install'), /asset does not match/);
  assert.equal(app.installed, false);
  assert.deepEqual([...app.store.keys()], [`${prefix}prior`]);
});
