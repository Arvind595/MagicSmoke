'use strict';

// App shell: storage, navigation, launcher and settings. tool.js draws the calculator page.
const $=selector=>document.querySelector(selector);
const {catalog,calculate}=circuits;
const groups=[...new Set(catalog.map(t=>t.group))];
const getTool=id=>catalog.find(t=>t.id===id);
// Tools that are alternatives of each other, such as the known pairs of Ohm's law, share one tile.
const tileOf=tool=>tool?.choice?getTool(tool.choice.of):tool;
const tiles=catalog.filter(t=>tileOf(t)===t);
const wide=matchMedia('(min-width: 1024px)');   // same width as the sidebar layout in style.css
const touch=matchMedia('(pointer: coarse)');

const paths={
  expand:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
  close:'M5 5l14 14M19 5 5 19',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  back:'M20 12H4m7-7-7 7 7 7',
  down:'M5 9l7 7 7-7',
  more:'M12 5h.01M12 12h.01M12 19h.01',
  all:'M4 4h6v6H4Zm10 0h6v6h-6ZM4 14h6v6H4Zm10 0h6v6h-6Z',
  star:'m12 3 2.75 5.6 6.15.9-4.45 4.33 1.05 6.12L12 17.06l-5.5 2.89 1.05-6.12L3.1 9.5l6.15-.9Z',
  moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',
  sun:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  settings:'M4 7h9m4 0h3M4 17h3m4 0h9M17 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0M11 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  Resistors:'M1 12h3l2-5 4 10 4-10 4 10 2-5h3',
  'Capacitors & inductors':'M2 7h7m0-5v10m5-10v10m0-5h8M2 18h3a2.35 2.6 0 0 1 4.7 0 2.35 2.6 0 0 1 4.7 0 2.35 2.6 0 0 1 4.7 0H22',
  'Wiring & batteries':'M3 7h15v10H3ZM18 10.5h3v3h-3M7 10.5v3m3.5-3v3m3.5-3v3',
  'Op-amps':'M6 4v16l14-8Zm-4 5h4m-4 6h4m14-3h3',
  NE555:'M2 17h4V7h6v10h6V7h4',
  '3-pin regulators':'M5 4h14v11H5ZM8 15v6m4-6v6m4-6v6M10 8h4',
  reset:'M4 5v6h6M4 11a8 8 0 1 1 2 7',
  turn:'M4 8h15l-4-4M20 16H5l4 4',
  arrow:'M9 6l6 6-6 6',
  copy:'M9 9h11v12H9zM5 15H3V3h11v2',
  share:'M12 15V3m-4 4 4-4 4 4M7 11H5v10h14V11h-2',
  file:'M6 3h8l4 4v14H6ZM14 3v4h4M9 12h6m-6 4h6',
  sheet:'M4 4h16v16H4Zm0 5h16M4 14.5h16M10 9v11',
  download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  formula:'M3 18h3L10 6h4m-10 6h7m3 1 6 7m-6 0 6-7',
};
function icon(key) {
  return '<svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+paths[key]+'"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));

// ---- Storage. Browsers may block it, in which case values last for the session. ----
let saved=true;
const storage={
  read(key){ try { return JSON.parse(localStorage.getItem('magicsmoke.'+key)); } catch { saved=false; return null; } },
  write(key,value){ try { localStorage.setItem('magicsmoke.'+key,JSON.stringify(value)); saved=true; } catch { saved=false; } }
};
const defaults={home:'all',digits:'4',series:'E24',rule:'nearest',hints:'Show'};
const options={
  home:['all',...tiles.map(t=>t.id)], digits:['3','4','5','6'],
  series:preferred.names, rule:['nearest','up','down'], hints:['Show','Hide']
};
const labels={all:'All tools',nearest:'Nearest',up:'Round up',down:'Round down'};
const prefs={...defaults};
{
  const earlier=storage.read('settings')?null:storage.read('settings.v03');
  const stored=storage.read('settings')||earlier||{};
  for(const key in options) if(options[key].includes(stored[key])) prefs[key]=stored[key];
  // The resistor finder was the start page before there was a tool overview.
  if(earlier&&prefs.home==='series') prefs.home='all';
}
function setPref(key,value){
  prefs[key]=value;
  storage.write('settings',prefs);
}
const toolIds=list=>Array.isArray(list)?list.filter(getTool):[];
let favourites=toolIds(storage.read('favourites'));
let recent=toolIds(storage.read('recent'));
// A tile opens the alternative that was used last.
const address=tile=>'#'+(recent.find(id=>tileOf(getTool(id))===tile)||tile.id);
const drafts=storage.read('inputs')||{};
let draftTimer;
function writeDrafts(){ clearTimeout(draftTimer); draftTimer=null; storage.write('inputs',drafts); }
function saveDrafts(){ draftTimer??=setTimeout(writeDrafts,400); }
// Android may close a background app without further notice.
document.addEventListener('visibilitychange',()=>{ if(document.hidden&&draftTimer) writeDrafts(); });
function toggleFavourite(id){
  favourites=favourites.includes(id)?favourites.filter(x=>x!==id):[...favourites,id];
  storage.write('favourites',favourites);
  renderNav();
}

// ---- Small helpers ----
// Deferred scripts, including install.js, have all run by then.
const scriptsReady=new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve));
const loading=new Map();
function load(file){
  if(!loading.has(file)) loading.set(file,new Promise((resolve,reject)=>{
    const css=file.endsWith('.css'), el=document.createElement(css?'link':'script');
    if(css){ el.rel='stylesheet'; el.href=file; } else el.src=file;
    el.onload=resolve;
    el.onerror=()=>{ loading.delete(file); el.remove(); reject(Error('Could not load '+file)); };
    document.head.append(el);
  }));
  return loading.get(file);
}
let toastTimer;
function toast(message,action){
  const box=$('#toast');
  box.textContent=message;
  const add=(content,run,name)=>{
    const button=document.createElement('button');
    button.innerHTML=content;
    if(name) button.setAttribute('aria-label',name);
    button.onclick=()=>{ box.classList.remove('show'); run?.(); };
    box.append(button);
  };
  if(action) add(action.label,action.run);
  if(action?.keep) add(icon('close'),null,'Dismiss');
  box.classList.add('show');
  clearTimeout(toastTimer);
  if(!action?.keep) toastTimer=setTimeout(()=>box.classList.remove('show'),action?12000:3500);
}
function select(key,title,detail=''){
  return `<label class="setting"><span><b>${title}</b>${detail?`<small>${detail}</small>`:''}</span>
    <select data-pref="${key}">${options[key].map(v=>
      `<option value="${v}"${v===prefs[key]?' selected':''}>${getTool(v)?.title||labels[v]||v}</option>`).join('')}</select></label>`;
}

// ---- Search ----
let query='';
const aliases={
  ohm:'ohms volt ampere watt',series:'e series preferred colour color code',led:'ballast series resistor',
  colour:'color bands rings stripes decoder 3 4 5 6 band inverse value to colours',
  smd:'chip decoder eia-96 0603 0805 1206 zero ohm jumper milliohm 103 472 1002','cap-code':'decoder ceramic film tantalum mlcc picofarad tolerance letter voltage 104 473 105',
  'r-series':'total equivalent','r-parallel':'total equivalent','c-series':'total equivalent','c-parallel':'total equivalent',
  divider:'potential divider','divider-out':'potential divider','divider-3':'potential divider voltage',
  xc:'impedance',xl:'impedance coil choke',lc:'rlc tank coil frequency',rc:'time constant tau delay',
  trace:'track copper current capacity',wire:'cable awg gauge cross section',battery:'mah accumulator',
  tia:'photodiode',wien:'sine','phase-shift':'sine',buffer:'unity gain',bandwidth:'gbw',
  '78xx':'7805 7809 7812 7815 7824','79xx':'7905 7912 7915','fixed-ldo':'ams1117 lm1117',
  astable:'blinker flasher clock',mono:'one shot delay timer'
};
const words=text=>text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const index=tiles.map(tool=>{
  const all=[tool.title,tool.group,tool.id,tool.note,aliases[tool.id]||''].join(' ');
  // Match op-amp, op amp and opamp alike.
  return {tool,title:words(tool.title),all:words(all)+' '+words(all.replace(/-/g,''))};
});
function find(text){
  const terms=words(text).split(' ');
  // Tools named after the search come before those that only mention it.
  const score=({title})=>terms.filter(w=>title.includes(w)).length+(title.startsWith(terms[0])?.5:0);
  return index.filter(({all})=>terms.every(w=>all.includes(w)))
    .sort((a,b)=>score(b)-score(a)).map(({tool})=>tool);
}
function setQuery(text){
  query=text.trim();
  for(const input of [$('#query'),$('#find')]) if(input&&input!==document.activeElement) input.value=text;
  renderNav();
  if($('#launcher')) renderLauncher();
}

// ---- Sidebar ----
let expanded;
function renderNav(){
  const hits=query?find(query):tiles;
  const link=t=>`<a href="${address(t)}"${t===tileOf(active)?' aria-current="page"':''}>${t.title}</a>`;
  const branch=(name,key,tools)=>{
    if(!tools.length) return '';
    const open=Boolean(query||expanded===name);
    return `<button class="navrow" aria-expanded="${open}" data-group="${name}">${icon(key)}${name}<small>${tools.length}</small>${icon('arrow')}</button>
      ${open?'<div class="items">'+tools.map(link).join('')+'</div>':''}`;
  };
  $('#catalog').innerHTML=(query?'':`<a class="navrow" href="#"${page==='launcher'?' aria-current="page"':''}>${icon('all')}All tools</a>`)+
    (query?'':branch('Favourites','star',favourites.map(getTool)))+
    groups.map(group=>branch(group,group,hits.filter(t=>t.group===group))).join('')||'<p>No matching tools</p>';
}
$('#catalog').onclick=event=>{
  const button=event.target.closest('button');
  if(!button) return;
  const {group}=button.dataset;
  expanded=expanded===group&&!query?null:group;
  setQuery('');
  $('#catalog [data-group="'+group+'"]').focus();
};

// ---- Launcher ----
let filter='All', launcherScroll=0;
const thumbnails=new Map();
function thumbnail(tool){
  if(!thumbnails.has(tool)){
    // The tool's own schematic without labels makes a recognizable icon. Text printed on a part stays.
    const values=tool.fields.map(field=>field[1]);
    const {svg}=schematic(tool,values,calculate(tool,values),{fmt,series:prefs.series});
    thumbnails.set(tool,svg.replace(/<(text|title|desc)\b(?! class="print")[^]*?<\/\1>/g,'').replace(/ data-input="\d+"/g,'').replace(/role="img" aria-label="[^"]*"/,'aria-hidden="true"'));
  }
  return thumbnails.get(tool);
}
const plain=text=>text.replace(/\$([^$]+)\$/g,(_,tex)=>tex.replace('\\approx','≈'));
function shelf(title,tools){
  return tools.length?`<section class="shelf"><h2>${title} <small>${tools.length}</small></h2><div class="tiles">${tools.map(t=>
    `<a class="tile" href="${address(t)}">${thumbnail(t)}<b>${t.title}</b><small>${plain(t.note)}</small></a>`).join('')}</div></section>`:'';
}
function renderLauncher(){
  const inGroup=group=>tiles.filter(t=>t.group===group);
  $('#launcher').innerHTML=query?shelf('Results',find(query))||'<p class="empty">No matching tools. Try a part number or circuit name.</p>':
    filter!=='All'?shelf(filter,inGroup(filter)):
    shelf('Favourites',favourites.map(getTool))+
    shelf('Recent',recent.map(id=>tileOf(getTool(id))).filter(t=>!favourites.includes(t.id)).slice(0,6))+
    groups.map(group=>shelf(group,inGroup(group))).join('');
  document.querySelectorAll('.chips button').forEach(chip=>chip.setAttribute('aria-pressed',!query&&chip.dataset.filter===filter));
}
function launcher(){
  $('#bar').innerHTML=`<h1 tabindex="-1">Calculators</h1>${$('.brand svg').outerHTML}
    <label class="search">${icon('search')}<input id="find" type="search" enterkeyhint="search" placeholder="Search ${tiles.length} tools" aria-label="Search tools" autocomplete="off" spellcheck="false"></label>
    <button class="icon-button" data-install-app aria-label="Install app">${icon('download')}</button>
    <a class="icon-button" href="#settings" aria-label="Settings">${icon('settings')}</a>`;
  $('#main').innerHTML=`<div class="chips" role="group" aria-label="Category">${['All',...groups].map(name=>
    `<button type="button" data-filter="${name}">${name}</button>`).join('')}</div><div id="launcher"></div>`;
  $('#find').value=query;
  $('#find').oninput=event=>setQuery(event.target.value);
  $('.chips').onclick=event=>{
    const chip=event.target.closest('button');
    if(!chip) return;
    filter=chip.dataset.filter;
    $('#find').value='';
    setQuery('');
    window.scrollTo(0,0);
  };
  renderLauncher();
}

// ---- Settings ----
function renderThemeButton(){ $('#theme').innerHTML=icon(appearance.dark?'sun':'moon'); }
$('#theme').onclick=()=>{
  appearance.select(appearance.dark?'light':'dark');
  renderThemeButton();
  document.querySelectorAll('.swatch input').forEach(input=>input.checked=input.value===appearance.selected);
};
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',renderThemeButton);
function settings(){
  $('#bar').innerHTML=`<a class="icon-button up" href="#" aria-label="All tools">${icon('back')}</a><div class="heading"><h1 tabindex="-1">Settings</h1></div>`;
  $('#main').innerHTML=`<div class="settings">
    <section><h2>Theme</h2>${appearance.groups.map(([name,themes])=>`<fieldset><legend>${name}</legend>${themes.map(({id,name,colors})=>
      `<label class="swatch"><input type="radio" name="theme" value="${id}"${id===appearance.selected?' checked':''}>
        <i style="background:linear-gradient(135deg,${colors[0]} 50%,${colors[1]} 50%)"></i>${name.replace('AMOLED ','')}</label>`).join('')}</fieldset>`).join('')}</section>
    <div class="column">
      <section><h2>Calculations</h2>
        ${select('digits','Significant digits','Precision of displayed results.')}
        ${select('series','Resistor series','Preferred values per decade.')}
        ${select('rule','Resistor rounding','Nearest, next higher or next lower value.')}
        ${select('hints','Resistor suggestions','Preferred values beside inputs and results.')}</section>
      <section><h2>App</h2>
        ${select('home','Start page','Opens when you launch the app.')}
        <div class="setting install-setting"><span><b>Install</b><small>Adds MagicSmoke to your home screen or desktop.</small></span><button type="button" class="action" data-install-app>Install app</button></div>
        <div class="setting"><span><b>Offline use</b><small id="offline-state">Checking…</small></span></div>
        <div class="setting"><span><b>MagicSmoke ${$('#version').textContent}</b><small id="highlights"></small></span><button type="button" class="action" id="check-update">Check for updates</button></div>
        <p id="save-note"></p>
        <button type="button" class="action" id="restore">${icon('reset')}Restore default settings</button></section>
    </div></div>`;
  const note=()=>$('#save-note').textContent=saved?'Settings and inputs are saved on this device.':'Storage is unavailable, so changes last for this session.';
  note();
  $('#main').querySelectorAll('select').forEach(el=>el.onchange=()=>{ setPref(el.dataset.pref,el.value); note(); });
  $('#main').querySelectorAll('.swatch input').forEach(el=>el.onchange=()=>{ appearance.select(el.value); renderThemeButton(); });
  $('#restore').onclick=()=>{
    Object.assign(prefs,defaults);
    setPref('home',defaults.home);
    appearance.select('system');
    renderThemeButton();
    settings();
    toast('Default settings restored.');
  };
  $('#check-update').onclick=async()=>{
    try {
      const state=await pwa.check();
      if(state!=='ready') toast(state==='downloading'?'Downloading the new version…':'MagicSmoke is up to date.');
    } catch { toast('Could not check for updates.'); }
  };
  fetch('release.json').then(r=>r.json()).then(({highlights})=>{ if($('#highlights')) $('#highlights').textContent=highlights.join(' '); }).catch(()=>{});
  scriptsReady.then(()=>pwa.ready).then(ok=>{ if($('#offline-state')) $('#offline-state').textContent=ok?'Ready. All calculators work without a connection.':'Unavailable in this browser or over an insecure connection.'; });
}

// ---- Routing. Addresses are #tool-id, #settings, or empty for the launcher. ----
let page;
history.scrollRestoration='manual';
function route(){
  const id=location.hash.slice(1), previous=page;
  if(previous==='launcher') launcherScroll=window.scrollY;
  // New history entries have no state yet. Remember where each one was opened from.
  if(!history.state) history.replaceState({from:previous||'start'},'');
  active=getTool(id)||null;
  page=active?'tool':id==='settings'?'settings':'launcher';
  document.body.dataset.page=page;
  resultsInView.disconnect();
  $('#dock').classList.remove('show');
  // The sidebar returns to the full tree. A search in the launcher is kept for the way back.
  if(wide.matches) query='';
  $('#query').value=query;
  if(active){
    expanded=active.group;
    recent=[active.id,...recent.filter(x=>tileOf(getTool(x))!==tileOf(active))].slice(0,12);
    storage.write('recent',recent);
  }
  if(page==='settings') $('#settings-link').setAttribute('aria-current','page');
  else $('#settings-link').removeAttribute('aria-current');
  renderNav();
  $('#catalog .items [aria-current]')?.scrollIntoView({block:'nearest'});
  ({tool:toolPage,settings,launcher})[page]();
  document.title=page==='launcher'?'MagicSmoke • Electronics toolkit':(active?.title||'Settings')+' • MagicSmoke';
  window.scrollTo(0,page==='launcher'?launcherScroll:0);
  if(!previous) return;
  // Desktop users can type straight away. Elsewhere move focus to the heading, which keeps the keyboard closed.
  const target=active&&wide.matches&&!touch.matches?$('#i0'):$('#bar h1');
  target.focus({preventScroll:true});
}
window.onhashchange=route;
document.addEventListener('click',event=>{
  // Step back when the overview is the previous entry, so the system back button never loops.
  const up=event.target.closest('.up');
  if(!up||event.ctrlKey||event.metaKey||event.shiftKey) return;
  event.preventDefault();
  if(history.state?.from==='launcher') history.back();
  else { history.replaceState({from:'start'},'',location.pathname+location.search); route(); }
});

// ---- Keyboard ----
document.addEventListener('keydown',event=>{
  const {key,target}=event;
  const typing=target.matches('input[type=search],select,textarea');
  if((key==='/'&&!typing)||(key?.toLowerCase()==='k'&&(event.ctrlKey||event.metaKey))){
    event.preventDefault();
    if(!wide.matches&&page!=='launcher'){
      window.addEventListener('hashchange',()=>$('#find').focus(),{once:true});
      location.hash='';
      return;
    }
    const box=wide.matches?$('#query'):$('#find');
    box.focus();
    box.select();
  }
  if(key==='Escape'&&query){ target.blur(); $('#query').value=''; setQuery(''); }
  if(target.matches('input[type=search]')&&key==='Enter'&&query){
    const [first]=find(query);
    if(first) location.hash=address(first);
  }
  if(key==='ArrowDown'||key==='ArrowUp'){
    const list=target===$('#query')||target.closest('#catalog')?[...document.querySelectorAll('#catalog a,#catalog button')]:null;
    const next=list?.[list.indexOf(target)+(key==='ArrowDown'?1:-1)];
    if(next){ event.preventDefault(); next.focus(); }
    else if(list&&key==='ArrowUp'){ event.preventDefault(); $('#query').focus(); }
  }
});
$('#query').oninput=event=>setQuery(event.target.value);
$('#dock').onclick=()=>$('#output').scrollIntoView({behavior:'smooth',block:'center'});
$('#close-zoom').onclick=()=>$('#zoom').close();
$('#zoom').onclose=()=>$('#detail').replaceChildren();

renderThemeButton();
if(!location.hash&&prefs.home!=='all') history.replaceState(null,'',address(getTool(prefs.home)));
route();
