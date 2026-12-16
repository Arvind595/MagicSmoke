'use strict';
(()=>{
  const panel=document.getElementById('install-panel');
  const install=document.getElementById('install-now');
  const status=document.getElementById('install-status');
  const download=document.getElementById('portable');
  const hosted=document.querySelector('link[rel=manifest]');
  const secure=hosted && location.protocol!=='file:' && window.isSecureContext;
  const installed=()=>matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  let promptEvent;
  download.hidden=!hosted;
  if(!secure){
    status.textContent=(hosted?'':'This file is already the offline edition. ')+
      'For home screen installation, open the hosted version over HTTPS.';
    document.getElementById('install-help').hidden=true;
  }else if('serviceWorker' in navigator){
    status.textContent='Preparing offline access…';
    navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready)
      .then(()=>{status.textContent='Ready for offline use on this device.';})
      .catch(()=>{status.textContent='Offline caching is unavailable. Download the HTML copy below.';});
  }
  function refresh(){
    install.hidden=!promptEvent||installed();
    if(installed()){
      document.getElementById('install-help').hidden=true;
      status.textContent='MagicSmoke is installed on this device.';
    }
  }
  window.addEventListener('beforeinstallprompt',event=>{
    if(!secure) return;
    event.preventDefault();
    promptEvent=event;
    refresh();
  });
  window.addEventListener('appinstalled',()=>{
    promptEvent=null;
    refresh();
    status.textContent='MagicSmoke installed.';
  });
  install.onclick=async()=>{
    const event=promptEvent;
    promptEvent=null;
    refresh();
    if(event) await event.prompt();
  };
  document.getElementById('get-app').onclick=()=>{
    refresh();
    panel.showModal();
  };
  document.getElementById('dismiss-install').onclick=()=>panel.close();
})();
