import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createContext, runInContext } from 'node:vm';

const root = new URL('../', import.meta.url);
const source = path => readFileSync(new URL(path, root));
const { groups } = runInContext(`${source('offline-files.js')};release`, createContext({}));
const scope = 'https://arvind595.github.io/MagicSmoke/';
const cacheName = group => `magicsmoke-${scope}-${group}-${groups[group].key}`;

function worker({ corrupt } = {}) {
  const listeners = new Map();
  const stores = new Map();
  const downloads = [];
  const state = { online: true, skipped: false, claimed: false };
  class Request {
    constructor(url, options) { Object.assign(this, { url, method: 'GET' }, options); }
  }
  async function fetch({ url, integrity }) {
    if (!state.online) throw new TypeError('No network');
    const file = url.slice(scope.length);
    const body = file === corrupt ? Buffer.from('outdated copy') : source(file);
    if (integrity && integrity !== `sha256-${createHash('sha256').update(body).digest('base64')}`) throw new TypeError('Integrity mismatch');
    downloads.push(file);
    return new Response(body);
  }
  const open = name => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name);
    return {
      keys: async () => [...store.keys()],
      match: async url => store.get(url)?.clone(),
      addAll: async requests => {
        const responses = await Promise.all(requests.map(fetch));
        requests.forEach((request, i) => store.set(request.url, responses[i]));
      },
    };
  };
  const context = createContext({
    URL, Request, fetch,
    caches: { keys: async () => [...stores.keys()], delete: async name => stores.delete(name), open: async name => open(name) },
    self: {
      registration: { scope },
      addEventListener: (type, listener) => listeners.set(type, listener),
      skipWaiting: () => { state.skipped = true; },
      clients: { claim: async () => { state.claimed = true; } },
    },
  });
  context.importScripts = path => runInContext(String(source(path)), context);
  runInContext(String(source('sw.js')), context);
  return {
    stores, downloads, state, open,
    async dispatch(type, event = {}) {
      let pending;
      listeners.get(type)({ ...event, waitUntil: value => { pending = value; } });
      await pending;
    },
    get(url, method = 'GET') {
      let response;
      listeners.get('fetch')({ request: { url, method }, respondWith: value => { response = value; } });
      return response;
    },
  };
}

test('the app opens offline and fetches the export libraries only when asked', async () => {
  const app = worker();
  await app.dispatch('install');
  await app.dispatch('activate');
  assert.ok(app.state.claimed);
  assert.deepEqual([...app.stores.keys()], [cacheName('app'), cacheName('math')]);
  await app.dispatch('message', { data: 'warm' });
  assert.equal(app.stores.get(cacheName('exports')).size, Object.keys(groups.exports.files).length);

  app.state.online = false;
  for (const address of ['', '?launch=1', 'index.html']) assert.match(await (await app.get(scope + address)).text(), /<title>MagicSmoke/);
  assert.match(await (await app.get(`${scope}circuits.js`)).text(), /const circuits/);
  assert.ok((await (await app.get(`${scope}vendor/pdf/jspdf.js`)).text()).length > 1e5);
  assert.equal(app.get(`${scope}docs/calculators/led.xlsx`), undefined);
  assert.equal(app.get('https://arvind595.github.io/Punchly/'), undefined);
  assert.equal(app.get(scope, 'POST'), undefined);
});

test('a half-published release is not installed and leaves nothing behind', async () => {
  const app = worker({ corrupt: 'app.js' });
  app.open(`magicsmoke-${scope}-app-previous`);
  await assert.rejects(app.dispatch('install'), /Integrity/);
  assert.ok(app.stores.has(`magicsmoke-${scope}-app-previous`));
  assert.ok(!app.stores.has(cacheName('app')));
});

test('an update waits for the user, removes only its own old caches and keeps unchanged groups', async () => {
  const app = worker();
  const names = [`magicsmoke-${scope}-1a8e1cdbff4414f6`, `magicsmoke:${scope}:3-673df88c18df`, 'another-app'];
  names.forEach(app.open);
  await app.dispatch('message', { data: 'warm' });
  app.downloads.length = 0;
  await app.dispatch('install');
  assert.equal(app.state.skipped, false);
  await app.dispatch('message', { data: 'activate' });
  assert.equal(app.state.skipped, true);
  await app.dispatch('activate');
  assert.deepEqual([...app.stores.keys()].sort(), ['another-app', cacheName('app'), cacheName('exports'), cacheName('math')].sort());
  await app.dispatch('message', { data: 'warm' });
  assert.ok(!app.downloads.some(file => /exceljs|vendor\/pdf/.test(file)));
});

test('a failed background download can be repeated', async () => {
  const app = worker();
  app.state.online = false;
  await app.dispatch('message', { data: 'warm' });
  assert.ok(!app.stores.has(cacheName('exports')));
  app.state.online = true;
  await app.dispatch('message', { data: 'warm' });
  assert.ok(app.stores.has(cacheName('exports')));
});
