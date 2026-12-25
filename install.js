'use strict';

// Installation (a WebAPK on Android), offline readiness and updates.
const pwa=(()=>{
  const hour=3600000;
  const panel=document.getElementById('install-panel');
  const supported='serviceWorker' in navigator&&window.isSecureContext;
  const standalone=matchMedia('(display-mode: standalone)');
  const installed=()=>standalone.matches||navigator.standalone===true;
  let promptEvent, registration, checked=Date.now(), reloading=false;

  function refresh(){
    // Styles use this to show the install buttons only when they do something.
    document.documentElement.dataset.install=installed()?'done':promptEvent?'ready':'manual';
  }
  function offer(worker){
    // Without a controller this is the first visit, not an update.
    if(!worker||!navigator.serviceWorker.controller) return;
    toast('A new version is ready.',{label:'Reload',keep:true,run(){
      reloading=true;
      worker.postMessage('activate');
    }});
  }
  async function register(){
    registration=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
    offer(registration.waiting);
    registration.addEventListener('updatefound',()=>{
      const worker=registration.installing;
      worker.addEventListener('statechange',()=>{ if(worker.state==='installed') offer(worker); });
    });
    navigator.serviceWorker.addEventListener('controllerchange',()=>{ if(reloading) location.reload(); });
    await navigator.serviceWorker.ready;
    // Fetch the export libraries for offline use without competing with the first screen.
    if(!navigator.connection?.saveData) setTimeout(()=>registration.active?.postMessage('warm'),4000);
  }
  async function check(){
    if(!registration) throw Error('No service worker');
    checked=Date.now();
    await registration.update();
    // A version that was downloaded earlier is offered again.
    if(registration.waiting){ offer(registration.waiting); return 'ready'; }
    return registration.installing?'downloading':'current';
  }
  async function install(){
    if(!promptEvent) return panel.showModal();
    const event=promptEvent;
    promptEvent=null;
    await event.prompt();
    refresh();
  }

  window.addEventListener('beforeinstallprompt',event=>{
    event.preventDefault();
    promptEvent=event;
    refresh();
  });
  window.addEventListener('appinstalled',()=>{
    promptEvent=null;
    panel.close();
    refresh();
    toast('MagicSmoke is installed.');
  });
  standalone.addEventListener('change',refresh);
  // An installed app can stay open for days, so look for updates when it returns to the front.
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&registration&&Date.now()-checked>hour) check().catch(()=>{});
  });
  document.addEventListener('click',event=>{ if(event.target.closest('[data-install-app]')) install(); });
  document.getElementById('dismiss-install').onclick=()=>panel.close();
  refresh();
  const ready=supported?register().then(()=>true,error=>{ console.warn('Offline setup failed',error); return false; }):Promise.resolve(false);
  return {check,installed,ready};
})();
