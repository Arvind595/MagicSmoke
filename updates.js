import { formatVersion } from './release-version.js';

const checkInterval = 15 * 60 * 1000;
const updateSessionKey = 'magicsmoke.update-from';

function workerRelease(worker) {
  if (!worker) return Promise.resolve(null);
  return new Promise(resolve => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => finish(null), 1500);
    function finish(version) {
      clearTimeout(timer);
      channel.port1.close();
      resolve(version);
    }
    channel.port1.onmessage = event => finish(event.data);
    try { worker.postMessage({ type: 'magicsmoke-release' }, [channel.port2]); } catch { finish(null); }
  });
}

async function prepareUpdate(manager, registration, version) {
  if (!manager?.controller) return true;
  if (!registration) return false;
  if (await workerRelease(manager.controller) >= version) return true;

  const previous = manager.controller;
  let change;
  let timer;
  const whenActive = new Promise(resolve => {
    change = () => resolve(true);
    manager.addEventListener('controllerchange', change, { once: true });
    timer = setTimeout(() => resolve(false), 8000);
  });
  try {
    await registration.update();
    if (manager.controller === previous && !(await whenActive)) return false;
    return (await workerRelease(manager.controller)) >= version;
  } finally {
    clearTimeout(timer);
    manager.removeEventListener('controllerchange', change);
  }
}

export function connectUpdates(notify) {
  const byId = id => document.getElementById(id);
  const version = Number(document.querySelector('meta[name="magicsmoke-release"]').content);
  const label = `v${formatVersion(version)}`;
  const highlights = JSON.parse(byId('release-notes').textContent);
  const status = byId('connection');
  const checkButton = byId('check-update');
  const notice = byId('update-bar');
  const reloadButton = byId('apply-update');
  const manager = window.isSecureContext ? navigator.serviceWorker : undefined;
  const registration = manager?.register('./sw.js', { updateViaCache: 'none' }).catch(error => {
    console.warn('Offline setup failed', error);
    return null;
  });
  let lastCheck = -Infinity;
  let pendingCheck;
  let nextRelease = null;

  byId('app-version').textContent = label;
  byId('about-version').textContent = label;

  function showNotes(previous) {
    const transition = byId('release-transition');
    transition.hidden = previous == null;
    if (previous != null) transition.textContent = `Updated from v${formatVersion(previous)} to ${label}`;
    byId('release-title').textContent = `What’s new in ${label}`;
    byId('release-highlights').replaceChildren(...highlights.map(text => {
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    }));
    byId('release-dialog').showModal();
  }
  byId('open-release-notes').addEventListener('click', () => showNotes());
  try {
    const pending = JSON.parse(sessionStorage.getItem(updateSessionKey));
    if (Number.isSafeInteger(pending?.from) && pending.from > 0 && pending.from < version && version >= pending.to) {
      sessionStorage.removeItem(updateSessionKey);
      showNotes(pending.from);
    }
  } catch { /* Release notes remain available in Settings. */ }

  function display(state, text) {
    status.dataset.state = state;
    status.textContent = text;
    status.hidden = false;
  }

  async function check(manual = false) {
    if (pendingCheck) return;
    if (!navigator.onLine) {
      display('offline', 'Offline');
      if (manual) notify('You can calculate offline. Reconnect to check for updates.');
      return;
    }

    lastCheck = Date.now();
    const controller = new AbortController();
    pendingCheck = controller;
    checkButton.setAttribute('aria-busy', 'true');
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch('./version.json', { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw new Error('Version file unavailable');
      const { version: published } = await response.json();
      if (!Number.isSafeInteger(published) || published < 1) throw new Error('Invalid version file');
      display('online', 'Connected');
      if (published > version) {
        nextRelease = published;
        byId('update-message').textContent = `MagicSmoke v${formatVersion(published)} is available.`;
      } else {
        nextRelease = null;
        if (manual) notify('MagicSmoke is up to date.');
      }
      notice.hidden = nextRelease == null;
    } catch {
      if (navigator.onLine) display('unavailable', 'Check unavailable');
      else display('offline', 'Offline');
      if (manual) notify('MagicSmoke couldn’t check for updates.');
    } finally {
      clearTimeout(timeout);
      pendingCheck = null;
      checkButton.removeAttribute('aria-busy');
    }
  }

  checkButton.addEventListener('click', () => check(true));
  window.addEventListener('online', () => check());
  window.addEventListener('offline', () => {
    pendingCheck?.abort();
    display('offline', 'Offline');
  });
  function checkWhileOpen() {
    if (!document.hidden && Date.now() - lastCheck >= checkInterval) check();
  }
  document.addEventListener('visibilitychange', checkWhileOpen);
  window.addEventListener('focus', checkWhileOpen);
  setInterval(checkWhileOpen, checkInterval);

  reloadButton.addEventListener('click', async () => {
    if (nextRelease == null || reloadButton.disabled) return;
    const next = nextRelease;
    reloadButton.disabled = true;
    try {
      if (!await prepareUpdate(manager, await registration, next)) {
        notify('The new release is still preparing. Try Reload again shortly.');
        return;
      }
      try { sessionStorage.setItem(updateSessionKey, JSON.stringify({ from: version, to: next })); } catch { /* Reload can still proceed. */ }
      location.reload();
    } catch {
      notify('MagicSmoke couldn’t load the update. Try again shortly.');
    } finally {
      reloadButton.disabled = false;
    }
  });

  check();
}
