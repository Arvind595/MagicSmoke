'use strict';

const $ = selector => document.querySelector(selector);
const {catalog,calculate}=circuits;
const groups=[...new Set(catalog.map(t=>t.group))];
const paths={
  expand:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
  close:'M5 5l14 14M19 5 5 19',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  menu:'M3 6h18M3 12h18M3 18h18',
  moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',
  sun:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  settings:'M4 7h9m4 0h3M4 17h3m4 0h9M17 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0M11 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  Resistors:'M1 12h3l2-5 4 10 4-10 4 10 2-5h3',
  'Op-amps':'M6 4v16l14-8Zm-4 5h4m-4 6h4m14-3h3',
  NE555:'M2 17h4V7h6v10h6V7h4',
  '3-pin regulators':'M5 4h14v11H5ZM8 15v6m4-6v6m4-6v6M10 8h4',
  reset:'M4 5v6h6M4 11a8 8 0 1 1 2 7',
  arrow:'M9 6l6 6-6 6',
  copy:'M9 9h11v12H9zM5 15H3V3h11v2',
  download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  formula:'M3 18h3L10 6h4m-10 6h7m3 1 6 7m-6 0 6-7',
  check:'M4 12l5 5L20 6',
};
function icon(key) {
  return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+paths[key]+'"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const defaults={theme:'System',home:'series',digits:'4',series:'E24',rule:'nearest',hints:'Show'};
const options={
  theme:['System','Light','Dark'], home:catalog.map(t=>t.id),
  digits:['3','4','5','6'], series:preferred.names, rule:['nearest','up','down'], hints:['Show','Hide']
};
const labels={nearest:'Nearest',up:'Round up',down:'Round down'};
const storageKey='magicsmoke.settings.v03';
const prefs={...defaults};
let saved=true;
try {
  const config=JSON.parse(localStorage.getItem(storageKey));
  for(const key in options) if(options[key].includes(config?.[key])) prefs[key]=config[key];
} catch { saved=false; }
const system=matchMedia('(prefers-color-scheme: dark)');
function setTheme(){
  const dark=prefs.theme==='Dark'||(prefs.theme==='System'&&system.matches);
  document.documentElement.dataset.theme=dark?'dark':'light';
  $('#theme').innerHTML=icon(dark?'sun':'moon');
}
function save(){
  try { localStorage.setItem(storageKey,JSON.stringify(prefs)); saved=true; }
  catch { saved=false; }
  setTheme();
  if($('#save-note')) $('#save-note').textContent=saved?'Saved on this device':'Storage unavailable • session only';
}
system.addEventListener('change',setTheme);
$('#theme').onclick=()=>{
  prefs.theme=document.documentElement.dataset.theme==='dark'?'Light':'Dark';
  save();
  if($('#theme-select')) $('#theme-select').value=prefs.theme;
};
const getTool=id=>catalog.find(t=>t.id===id);
let active,expanded;
const drafts=new Map();
function renderNav(){
  const q=$('#query').value.trim().toLowerCase();
  $('#catalog').innerHTML=groups.map(group=>{
    const items=catalog.filter(t=>t.group===group&&[t.group,t.title,t.id,t.note].join(' ').toLowerCase().includes(q));
    if(!items.length) return '';
    const open=Boolean(q||expanded===group);
    return `<button class="navrow" aria-expanded="${open}" data-group="${group}">${icon(group)}${group}<small>${items.length}</small>${icon('arrow')}</button>
      ${open?'<div class="items">'+items.map(t=>`<a href="#${t.id}" ${active===t?'aria-current="page"':''}>${t.title}</a>`).join('')+'</div>':''}`;
  }).join('')||'<p>No matching tools</p>';
}
$('#catalog').onclick=e=>{
  const btn=e.target.closest('button');
  if(btn) {
    const g=btn.dataset.group;
    expanded=expanded===g&&!$('#query').value?null:g;
    $('#query').value='';
    renderNav();
    $('#catalog [data-group="'+g+'"]').focus();
  }
};
$('#query').oninput=renderNav;
const narrow=matchMedia('(max-width: 820px)');
function drawer(open){
  document.body.classList.toggle('open',open);
  $('#shade').hidden=!open;
  $('#menu').setAttribute('aria-expanded',open);
  $('#page').inert=open;
  $('#sidebar').inert=narrow.matches&&!open;
  if(open) $('#query').focus();
}
narrow.onchange=()=>drawer(false);
$('#menu').onclick=()=>drawer(true);
$('#shade').onclick=()=>drawer(false);
$('#sidebar').onclick=e=>{
  if(e.target.closest('a')){
    drawer(false);
    $('#query').value='';
    renderNav();
  }
};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape') {
    $('#query').value='';
    renderNav();
    drawer(false);
  }
  if(e.key==='/'&&!e.target.matches('input,select')){
    e.preventDefault();
    if(narrow.matches) drawer(true);
    $('#query').focus();
  }
});
function select(key,title,detail){
  return `<label class="setting"><span><b>${title}</b><small>${detail}</small></span>
    <select id="${key}-select" data-pref="${key}">${options[key].map(v=>
      `<option value="${v}" ${v===prefs[key]?'selected':''}>${key==='home'?getTool(v).title:labels[v]||v}</option>`
    ).join('')}</select></label>`;
}
function settings(){
  $('#main').innerHTML=`<div class="intro"><h1>Settings</h1><p id="save-note">${saved?'Saved on this device':'Storage unavailable • session only'}</p></div>
    <section><h2>Appearance</h2>${select('theme','Theme','Follow your system or choose a theme.')}</section>
    <section><h2>App settings</h2>${select('home','Startup tool','Opens when you launch without a tool link.')}
    ${select('digits','Significant digits','Precision for calculated results.')}</section>
    <section><h2>Tool settings</h2>${select('series','Default resistor series','Preferred values per decade.')}
    ${select('rule','Resistor selection','Choose the nearest, next higher or next lower value.')}
    ${select('hints','Resistor suggestions','Show preferred values alongside other calculators.')}</section>
    <button class="action" id="restore">${icon('reset')} Restore defaults</button>`;
  $('#main').querySelectorAll('select').forEach(el=>el.onchange=()=>{
    prefs[el.dataset.pref]=el.value;
    save();
  });
  $('#restore').onclick=()=>{Object.assign(prefs,defaults);save();settings();};
}
const fmt=(x,n=+prefs.digits)=>Number(x.toPrecision(n)).toString().replace(/^-/,'−');
const scales={'mΩ':.001,'Ω':1,'kΩ':1000,'MΩ':1e6};
function ohms(x){
  const unit=x>=1e6?'MΩ':x>=1000?'kΩ':x<1?'mΩ':'Ω';
  return fmt(x/scales[unit],6)+' '+unit;
}
function errorText(n){
  return n===0?'Exact match':(n>0?'+':'')+fmt(n,3)+'%';
}
function suggestion(x,unit,idx){
  if(!scales[unit]||!(x>0)||prefs.hints==='Hide') return '';
  const m=preferred.match(x*scales[unit],prefs.series,prefs.rule);
  if(!m.error) return '<span class="match">'+prefs.series+' · Exact match</span>';
  const text=prefs.series+' → '+ohms(m.value)+' ('+errorText(m.error)+')';
  return idx===undefined?'<span class="match">'+text+'</span>':
    `<button type="button" class="match" data-apply="${idx}" data-value="${Number((m.value/scales[unit]).toPrecision(12))}" title="Use this resistance">${text} · Use</button>`;
}
function resistor(value,series){
  // Display the significant digits and multiplier. The last band is illustrative.
  const count=Number(series.slice(1))>=48?3:2;
  const power=Math.floor(Math.log10(value))-count+1;
  if(power < -2 || power>9) return '';
  const colors=['#202131','#924322','#e1353d','#fc8525','#ffd735','#17a65b','#2865d2','#8837be','#959996','#fff'];
  const digits=String(Math.round(value/10**power)).split('').map(i=>colors[i]);
  const bands=[...digits,power===-2?'#c3c6d0':power===-1?'#d6aa48':colors[power]];
  return `<svg class="part" viewBox="0 0 300 88" aria-hidden="true">
    <defs><linearGradient id="shine" x2="0" y2="1"><stop stop-color="#221b1c" stop-opacity=".16"/><stop offset=".28" stop-color="#fff" stop-opacity=".38"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#321b1d" stop-opacity=".38"/></linearGradient>
    <path id="body" d="M54 33Q54 14 73 14H90Q99 14 109 19H191Q201 14 210 14H227Q246 14 246 33V55Q246 74 227 74H210Q201 74 191 69H109Q99 74 90 74H73Q54 74 54 55Z"/></defs>
    <rect x="0" y="40" width="300" height="8" rx="4" fill="#c1c8d9"/>
    <rect x="0" y="40" width="300" height="8" rx="4" fill="url(#shine)"/>
    <use href="#body" fill="${count===2?'#efcc96':'#88c2de'}"/>
    ${bands.map((color,i)=>`<rect x="${i===0?78:113+(i-1)*29}" y="${i===0?14:19}" width="13" height="${i===0?60:50}" fill="${color}"/>`).join('')}
    <rect x="211" y="14" width="11" height="60" fill="${count===2?'#c3922a':'#924322'}"/>
    <use href="#body" fill="url(#shine)"/></svg>`;
}
function finder(x){
  const m=preferred.match(x,prefs.series,prefs.rule);
  const summary=`<div class="hero">
    <div class="eyebrow">${prefs.series} · ${labels[prefs.rule]} value</div>
    <strong>${ohms(m.value)}</strong><span class="delta">${errorText(m.error)}</span>
    ${resistor(m.value,prefs.series)}
    <div class="neighbors"><span>Next lower<b>${ohms(m.below)}</b></span><span>Next higher<b>${ohms(m.above)}</b></span></div>
    </div>`;
  $('#comparison').innerHTML=`<section><h2>Compare series</h2>
    <table><thead><tr><th>Series</th><th>${labels[prefs.rule]}</th><th>Error</th></tr></thead>
    <tbody>${preferred.names.map(s=>{
      const {value,error}=preferred.match(x,s,prefs.rule);
      return `<tr ${prefs.series===s?'class="selected"':''}><td>${s}</td><td>${ohms(value)}</td><td>${errorText(error)}</td></tr>`;
    }).join('')}</tbody></table></section>`;
  return summary;
}
// Keep specified input components unchanged when evaluating suggested output parts.
function realized(values,rows){
  if(prefs.hints==='Hide') return '';
  const evaluate=circuits.realized[active.id];
  if(!evaluate) return '';
  const parts=rows.filter(([,x,unit])=>scales[unit]&&x>0);
  const rounded=parts.map(([,x,u])=>preferred.match(x*scales[u],prefs.series,prefs.rule).value/scales[u]);
  if(!rounded.length || rounded.every((x,i)=>Math.abs(x-parts[i][1])<=x*1e-13)) return '';
  const results=evaluate(values,rounded);
  if(!results.every(([,x])=>Number.isFinite(x))) return '';
  return `<div class="realized"><b>With ${prefs.series} output parts</b>${results.map(([label,x,u])=>
    `<div>${label} <b>${fmt(x)} ${u}</b></div>`).join('')}</div>`;
}
function typeset(tex,displayMode=false){
  return katex.renderToString(tex,{displayMode,strict:'error',trust:false});
}
function inlineMath(text){
  return text.replace(/\$([^$]+)\$/g,(_,tex)=>typeset(tex));
}
function renderDiagram(values,rows){
  const standard=active.id==='series'?ohms(preferred.match(values[0],prefs.series,prefs.rule).value):null;
  const {svg,caption,extra}=schematic(active,values,rows,{fmt,standard,series:prefs.series});
  $('#drawing').innerHTML=`<div class="paper">${svg}</div>
    ${extra.length?'<div class="parameters">'+extra.map(([name,value])=>
      `<span>${name} <b>${value}</b></span>`).join('')+'</div>':''}
    ${caption?'<p>'+inlineMath(caption)+'</p>':''}`;
  $('#drawing').dataset.caption=caption;
  $('#diagram').hidden=false;
}
function formulaPanel(){
  const items=equationExports(active);
  return items.map(({symbolic,unit,label},i)=>`
    <div class="equation">
      ${typeset(symbolic,true)}
      <div class="copy-row" role="group" aria-label="Copy equation ${i+1}">
        ${label?'<b>'+label+'</b>':''}
        <button data-copy="symbolic" data-row="${i}">${icon('copy')} Copy LaTeX</button>
        <button data-copy="numeric" data-row="${i}">${icon('copy')} LaTeX with values</button>
        <button data-copy="excel" data-row="${i}">${icon('copy')} Copy Excel${unit?' ('+unit+')':''}</button>
      </div>
    </div>`).join('');
}
function refreshCopies(values,standard){
  const panel=$('.equations');
  const entries=equationExports(active,values,standard);
  for(const button of panel.querySelectorAll('[data-copy]')){
    const text=entries[button.dataset.row][button.dataset.copy];
    button.disabled=!text;
    button.onclick=()=>copyEquation(button,text);
  }
  $('#copy-status').textContent=values?'':'Enter valid inputs to copy values or Excel formulas.';
  $('#manual-copy').hidden=true;
  $('#manual-copy').value='';
}
async function copyEquation(button,text){
  const status=$('#copy-status');
  const field=$('#manual-copy');
  const current=button.onclick;
  status.textContent='';
  field.hidden=true;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    if(!button.isConnected||button.onclick!==current) return;
    field.hidden=false;
    field.value=text;
    field.focus();
    field.select();
    let copied=false;
    try {copied=document.execCommand('copy');} catch {}
    if(!copied){
      status.textContent='Select and copy the formula below.';
      return;
    }
    field.hidden=true;
    button.focus();
  }
  if(button.onclick===current) status.textContent=button.dataset.copy==='excel'?
    'Excel formula copied. Paste into one cell.':'LaTeX copied. Paste into a math editor.';
}
function update(){
  const inputs=[...document.querySelectorAll('#fields input')];
  const values=inputs.map(el=>el.valueAsNumber);
  drafts.set(active.id,{inputs:inputs.map(el=>el.value),unit:$('#unit')?.value});
  const finderMode=active.id==='series';
  if(finderMode) values[0]*=scales[$('#unit').value];
  $('#xlsx-status').textContent='';
  $('#pdf-status').textContent='';
  $('#comparison').innerHTML='';
  document.querySelectorAll('.hint').forEach(el=>el.replaceChildren());
  try {
    const rows=calculate(active,values);
    renderDiagram(values,rows);
    const report=$('#pdf');
    report.disabled=false;
    report.onclick=async()=>{
      const status=$('#pdf-status');
      const handler=report.onclick;
      report.disabled=true;
      status.textContent='Preparing PDF…';
      try {
        const data=reportSnapshot(tool,values,rows);
        const doc=await calculatorReport(data);
        doc.save('MagicSmoke-'+tool.id+'.pdf');
        if(report.onclick===handler) status.textContent='PDF ready.';
      } catch(error) {
        console.error(error);
        if(report.onclick===handler) status.textContent='PDF export failed. Please try again.';
      } finally {
        if(report.onclick===handler) report.disabled=false;
      }
    };
    const download=$('#xlsx');
    const tool=active;
    download.disabled=false;
    download.onclick=async()=>{
      const status=$('#xlsx-status');
      download.disabled=true;
      status.textContent='Creating workbook…';
      try {
        const file=await calculatorBook.build(tool,values,prefs).xlsx.writeBuffer();
        const link=document.createElement('a');
        link.href=URL.createObjectURL(new Blob([file],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
        link.download='MagicSmoke-'+tool.id+'.xlsx';
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(()=>URL.revokeObjectURL(link.href),60000);
        status.textContent='Edit the blue input cells in Excel.';
      } catch {
        status.textContent='Workbook export failed. Please try again.';
      } finally {
        download.disabled=$('#diagram')?.hidden;
      }
    };
    refreshCopies(values,finderMode?preferred.match(values[0],prefs.series,prefs.rule).value:undefined);
    if(finderMode){
      $('#output').innerHTML=finder(values[0]);
      return;
    }
    values.forEach((x,i)=>$('#hint'+i).innerHTML=suggestion(x,active.fields[i][2],i));
    $('#output').innerHTML=`<section class="results"><h2>Results</h2>${rows.map(([label,x,unit])=>
      `<div class="result"><span>${label}</span><b>${typeof x==='number'?fmt(x)+' '+unit:x}</b>
      ${suggestion(x,unit)}</div>`).join('')}${realized(values,rows)}</section>`;
  } catch (e) {
    $('#pdf').disabled=true;
    $('#pdf').onclick=null;
    $('#xlsx').disabled=true;
    $('#xlsx').onclick=null;
    refreshCopies(null);
    $('#diagram').hidden=true;
    $('#drawing').replaceChildren();
    $('#output').innerHTML='<section class="invalid"></section>';
    $('#output section').textContent=e.message;
  }
}
const notes={
  'Resistors':'Preferred values follow IEC 60063. Ties round down. Color bands illustrate nominal values with example tolerances. Check actual component ratings.',
  'Op-amps':'Ideal op-amp model. Check supply rails, common-mode range, output current, bandwidth and slew rate before building.',
  NE555:'Ideal NE555 thresholds and discharge switch. Check supply range, discharge current, capacitor leakage and component tolerances.',
  '3-pin regulators':'Check the exact part’s pinout, bypass capacitors, dropout, minimum load, current and thermal limits against its data sheet.'
};
function toolPage(){
  const finderMode=active.id==='series';
  $('#main').innerHTML=`<div class="intro"><h1>${active.title}</h1><p>${inlineMath(active.note)}</p></div>
    <div class="grid"><section class="inputs"><div class="row"><h2>Inputs</h2><button id="reset">${icon('reset')} Reset</button></div>
    <div id="fields">${active.fields.map(([name,value,unit],i)=>`
      <div class="field"><label for="i${i}">${name}</label>
      <div class="input"><input id="i${i}" type="number" step="any" value="${value}" required>
      ${finderMode?'<select id="unit" aria-label="Resistance unit">'+Object.keys(scales).map(u=>'<option '+(u===unit?'selected':'')+'>'+u+'</option>').join('')+'</select>':'<span>'+unit+'</span>'}
      </div><div class="hint" id="hint${i}"></div></div>`).join('')}</div>
    ${finderMode?select('series','E-series','')+select('rule','Selection',''):''}
    <div class="downloads"><button class="primary" id="pdf">${icon('download')} Export to PDF</button>
    <button class="primary" id="xlsx">${icon('download')} Export to Excel</button></div>
    <div id="pdf-status" role="status"></div>
    <div id="xlsx-status" role="status"></div>
    <a class="shortcut" href="#settings">${icon('settings')}${finderMode?'Tool settings':prefs.series+' · '+labels[prefs.rule]+' · Settings'}</a></section>
    <div class="readouts">
      <section id="diagram"><div class="row"><h2>Schematic</h2>
        <button class="action" id="expand" aria-label="Enlarge schematic">${icon('expand')} Expand</button></div>
        <div id="drawing"></div>
      </section>
      <div id="output" aria-live="polite" aria-atomic="true"></div>
    </div></div>
    <dialog id="zoom" aria-labelledby="zoom-title">
      <div class="row"><h2 id="zoom-title">${active.title}</h2>
        <button aria-label="Close schematic" class="action" id="close">${icon('close')}</button>
      </div><div id="detail"></div>
    </dialog>
    <div id="comparison"></div>
    <section class="formula"><h2>${icon('formula')} Formula</h2><div class="equations">${formulaPanel()}</div>
    <div id="copy-status" role="status"></div>
    <textarea id="manual-copy" readonly hidden aria-label="Formula to copy"></textarea><p>${notes[active.group]}</p></section>`;
  $('#expand').onclick=()=>{
    $('#detail').innerHTML=$('#drawing').innerHTML;
    $('#zoom').showModal();
  };
  $('#close').onclick=()=>$('#zoom').close();
  $('#zoom').onclose=()=>$('#detail').replaceChildren();
  const draft=drafts.get(active.id);
  if(draft){
    draft.inputs.forEach((value,i)=>$('#i'+i).value=value);
    if(finderMode) $('#unit').value=draft.unit;
  }
  $('#fields').oninput=update;
  $('#fields').onclick=e=>{
    const btn=e.target.closest('[data-apply]');
    if(btn){
      const input=$('#i'+btn.dataset.apply);
      input.value=btn.dataset.value;
      input.focus();
      update();
    }
  };
  $('#reset').onclick=()=>{ drafts.delete(active.id);toolPage(); };
  document.querySelectorAll('[data-pref]').forEach(el=>el.onchange=()=>{
    prefs[el.dataset.pref]=el.value;
    save();
    update();
  });
  update();
}
function route(){
  const id=location.hash.slice(1);
  active=id==='settings'?null:getTool(id)||getTool(prefs.home);
  expanded=active?.group;
  if(active) $('#settings-link').removeAttribute('aria-current');
  else $('#settings-link').setAttribute('aria-current','page');
  $('#query').value='';
  renderNav();
  $('#catalog [aria-current]')?.scrollIntoView({block:'nearest'});
  document.title=(active?.title||'Settings')+' • MagicSmoke';
  $('#crumb').innerHTML=active?`<span>Calculators</span>${icon('arrow')}${icon(active.group)} ${active.group}`:'Settings';
  if(active) toolPage(); else settings();
  window.scrollTo(0,0);
}
window.onhashchange=route;
setTheme();
drawer(false);
route();
