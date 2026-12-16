'use strict';
importScripts('./assets.js');
const prefix='magicsmoke-'+self.registration.scope+'-';
const current=prefix+version;
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(current).then(cache=>cache.addAll(assets.map(file=>new Request(new URL(file,self.registration.scope),{cache:'reload'})))));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()) if(key.startsWith(prefix)&&key!==current) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET') return;
  const url=new URL(event.request.url);
  url.hash="";
  const scope=self.registration.scope;
  if(!url.href.startsWith(scope)) return;
  const name=url.href.slice(scope.length).split('?')[0]||'index.html';
  if(!assets.includes(name)) return;
  event.respondWith(caches.open(current).then(async cache=>(await cache.match(new URL(name,scope)))||fetch(event.request)));
});
