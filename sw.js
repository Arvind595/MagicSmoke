'use strict';
// Releases up to v0.3 used assets.js, which browsers may still hold in their HTTP cache.
importScripts('./offline-files.js');

// offline-files.js lists the files of this release in groups. Each group has its own cache,
// so a release that leaves the large export libraries alone does not download them again.
const {groups}=release;
const scope=self.registration.scope;
const prefix='magicsmoke-'+scope+'-', legacy='magicsmoke:'+scope+':';
const cacheName=group=>prefix+group+'-'+groups[group].key;
const address=file=>new URL(file,scope).href;
const filling={};

// All or nothing. The integrity hashes reject files of a half-published release.
async function store(group){
  const name=cacheName(group), files=Object.entries(groups[group].files);
  const cache=await caches.open(name);
  if((await cache.keys()).length===files.length) return;
  try {
    await cache.addAll(files.map(([file,integrity])=>new Request(address(file),{integrity,cache:'no-cache'})));
  } catch(error) {
    await caches.delete(name);
    throw error;
  }
}
function fill(group){
  return filling[group]??=store(group).finally(()=>delete filling[group]);
}

self.addEventListener('install',event=>{
  event.waitUntil(Promise.all([fill('app'),fill('math')]));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const current=Object.keys(groups).map(cacheName);
    // Other apps share this origin, so only remove caches created by this one.
    for(const key of await caches.keys())
      if((key.startsWith(prefix)||key.startsWith(legacy))&&!current.includes(key)) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('message',event=>{
  if(event.data==='activate') self.skipWaiting();
  // PDF and Excel libraries are cached once the page is idle. A failure is retried on the next launch.
  if(event.data==='warm') event.waitUntil(fill('exports').catch(()=>{}));
});
self.addEventListener('fetch',event=>{
  const {request}=event;
  if(request.method!=='GET'||!request.url.startsWith(scope)) return;
  const file=request.url.slice(scope.length).split(/[?#]/)[0]||'index.html';
  const group=Object.keys(groups).find(name=>Object.hasOwn(groups[name].files,file));
  if(!group) return;
  event.respondWith(caches.open(cacheName(group))
    .then(cache=>cache.match(address(file))).then(hit=>hit||fetch(request)));
});
