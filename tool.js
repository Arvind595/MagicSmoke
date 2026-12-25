'use strict';

// The calculator page: inputs, live schematic, results and exports.
// Shared helpers such as $, icon, prefs and toast come from app.js.
let active;            // tool on screen, or null
let outcome;           // latest valid calculation of that tool
let formulasOpen;      // remembered while switching tools
let band=null;         // colour band that the palette changes, or null on other pages
const roomy=matchMedia('(min-width: 660px) and (min-height: 600px)');

const notes={
  'Resistors':'Preferred values follow IEC 60063. Ties round down. Color bands illustrate nominal values with example tolerances. Check actual component ratings.',
  colour:'Colours follow IEC 60062:2016. The bands are the digits d, the multiplier m as a power of ten and the tolerance t. A single black band marks a link with 0 Ω. Measure a resistor when its colours have faded or can be read from both ends.',
  smd:'D stands for the digits, m for the power of ten, k for the digits behind the letter and n for the two digits of EIA-96. Its letters follow TT Electronics and IEC 60062. The usual tolerance is not printed. Yageo adds a short bar below for 1% or better, and a bar above some low-ohm codes: 010 is 10 mΩ.',
  'cap-code':'D stands for the digits, m for the power of ten and k for the digits behind the letter or point. A third digit of 8 or 9 means ×0.01 or ×0.1. Tolerance letters follow IEC 60062. Check the voltage rating of the actual component.',
  'Capacitors & inductors':'Ideal parts. Reactance and resonance apply to sine waves. Check tolerance, voltage rating, DC bias, series resistance and self-resonance of the actual component.',
  'Wiring & batteries':'Steady current through copper with 17.24 nΩ·m at 20 °C. Check connectors, vias, insulation and cable rules. A current above the rated discharge shortens battery life.',
  'Op-amps':'Ideal op-amp model. Check supply rails, common-mode range, output current, bandwidth and slew rate before building.',
  NE555:'Ideal NE555 thresholds and discharge switch. Check supply range, discharge current, capacitor leakage and component tolerances.',
  '3-pin regulators':'Check the exact part’s pinout, bypass capacitors, dropout, minimum load, current and thermal limits against its data sheet.'
};
const noteOf=tool=>notes[tileOf(tool).id]||notes[tool.group];
// Takes a field or a result. A reactance, for example, is no component and gets no preferred value.
const isResistor=([,,unit,kind])=>kind!=='effective'&&units.options(unit).includes('Ω');
const inOhms=(x,unit)=>units.convert(x,unit,'Ω');
const fmt=(x,n=+prefs.digits)=>Number(x.toPrecision(n)).toString().replace(/^-/,'−');
function show(x,unit,digits=+prefs.digits){
  if(typeof x!=='number') return x;
  const [value,scaled]=units.scale(x,unit,digits);
  return fmt(value,digits)+(scaled?' '+scaled:'');
}
const showRow=([,x,unit,,digits=0])=>show(x,unit,Math.max(digits,+prefs.digits));
function ohms(x){
  const [value,unit]=units.scale(x,'Ω');
  return fmt(value,6)+' '+unit;
}
const errorText=n=>n===0?'Exact match':(n>0?'+':'')+fmt(n,3)+'%';

// ---- Preferred resistors ----
function suggestion(x,item,index){
  if(prefs.hints==='Hide'||!isResistor(item)||!(x>0)) return '';
  const {value,error}=preferred.match(inOhms(x,item[2]),prefs.series,prefs.rule);
  const text=error?`${prefs.series} → ${ohms(value)} (${errorText(error)})`:`${prefs.series} exact match`;
  if(index===undefined) return `<dd class="match">${text}</dd>`;
  // An exact input needs no action, so it does not take a line of its own.
  return error?`<button type="button" class="match" data-apply="${value}">${text} <b>Use</b></button>`:'';
}
function resistor(value,series){
  // Series with three digits have five bands. The tolerance band is illustrative.
  const [count,tolerance]=Number(series.slice(1))>=48?[5,1]:[4,5], bands=markings.encode(value,count);
  if(!bands) return '';
  const fills=[...bands,tolerance].map((x,i)=>markings.colour(markings.layouts[count][i],x).fill);
  return `<svg class="part" viewBox="0 0 300 88" aria-hidden="true">${bandedResistor(fills)}</svg>`;
}
function finder(x){
  const m=preferred.match(x,prefs.series,prefs.rule);
  return `<div class="hero">
    <div class="eyebrow">${prefs.series} · ${labels[prefs.rule]} value</div>
    <strong>${ohms(m.value)}</strong><span class="delta">${errorText(m.error)}</span>
    ${resistor(m.value,prefs.series)}
    <div class="neighbors"><span>Next lower<b>${ohms(m.below)}</b></span><span>Next higher<b>${ohms(m.above)}</b></span></div>
    </div>`;
}
function comparison(x){
  return `<h2>Compare series</h2>
    <table><thead><tr><th>Series</th><th>${labels[prefs.rule]}</th><th>Error</th></tr></thead>
    <tbody>${preferred.names.map(s=>{
      const {value,error}=preferred.match(x,s,prefs.rule);
      return `<tr${prefs.series===s?' class="selected"':''}><td>${s}</td><td>${ohms(value)}</td><td>${errorText(error)}</td></tr>`;
    }).join('')}</tbody></table>`;
}
// Keep specified input components unchanged when evaluating suggested output parts.
function realized(values,rows){
  const evaluate=prefs.hints!=='Hide'&&circuits.realized[active.id];
  if(!evaluate) return '';
  const parts=rows.filter(row=>isResistor(row)&&row[1]>0);
  const rounded=parts.map(([,x,u])=>units.convert(preferred.match(inOhms(x,u),prefs.series,prefs.rule).value,'Ω',u));
  if(!rounded.length || rounded.every((x,i)=>Math.abs(x-parts[i][1])<=x*1e-13)) return '';
  const results=evaluate(values,rounded);
  if(!results.every(([,x])=>Number.isFinite(x))) return '';
  return `<div class="realized"><b>With ${prefs.series} output parts</b>${results.map(([label,x,u])=>
    `<div>${label} <b>${show(x,u)}</b></div>`).join('')}</div>`;
}

// ---- Equations. KaTeX loads the first time one is shown. ----
const attribute=text=>text.replace(/&/g,'&amp;').replace(/"/g,'&quot;');
const inlineMath=text=>text.replace(/\$([^$]+)\$/g,(_,tex)=>`<span data-tex="${attribute(tex)}"></span>`);
// Long equations take a full row where several would fit side by side.
function arrangeEquations(){
  document.querySelectorAll('.equation').forEach(row=>{
    row.classList.remove('long');
    const {scrollWidth,clientWidth}=row.querySelector('.display');
    row.classList.toggle('long',scrollWidth>clientWidth);
  });
}
window.addEventListener('resize',arrangeEquations);
function mathify(root){
  const waiting=()=>root.querySelectorAll('[data-tex]');
  if(!waiting().length) return;
  const fill=()=>{
    waiting().forEach(el=>{
      el.innerHTML=katex.renderToString(el.dataset.tex,{displayMode:el.classList.contains('display'),strict:'error',trust:false});
      el.removeAttribute('data-tex');
    });
    arrangeEquations();
    document.fonts.ready.then(arrangeEquations);
  };
  if(window.katex) return fill();
  Promise.all([load('vendor/katex/katex.min.js'),load('vendor/katex/katex.min.css')])
    .then(fill,()=>waiting().forEach(el=>el.textContent=el.dataset.tex));
}
function formulaPanel(){
  return equationExports(active).map(({symbolic,unit,label},i)=>`
    <div class="equation">${label?`
      <h3>${label}</h3>`:''}
      <div class="display" data-tex="${attribute(symbolic)}"></div>
      <div class="copy-row" role="group" aria-label="Copy equation ${i+1}">
        ${icon('copy')}
        <button type="button" data-copy="symbolic" data-row="${i}" title="Copy the equation as LaTeX">LaTeX</button>
        <button type="button" data-copy="numeric" data-row="${i}" title="Copy LaTeX with the current values">With values</button>
        <button type="button" data-copy="excel" data-row="${i}" title="Copy an Excel formula with the current values">Excel${unit?' ('+unit+')':''}</button>
      </div>
    </div>`).join('');
}
async function copyText(text,done){
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Clipboard access can be blocked. Offer the text for manual copying instead.
    const field=$('#manual-copy');
    $('.formula').open=true;
    field.hidden=false;
    field.value=text;
    field.select();
    let copied=false;
    try {copied=document.execCommand('copy');} catch {}
    if(!copied){
      field.scrollIntoView({block:'center'});
      return toast('Select and copy the text below the formulas.');
    }
    field.hidden=true;
  }
  toast(done);
}

// ---- Inputs ----
const fieldRows=()=>[...document.querySelectorAll('#fields .field')];
const unitOf=row=>row.querySelector('select')?.value??active.fields[row.dataset.index][2];
const readRow=row=>{
  const text=row.querySelector('input').value, unit=unitOf(row), [,,,kind]=active.fields[row.dataset.index];
  if(kind==='code') return {value:text.trim(),unit};
  if(markings.isBand(kind)){
    const value=Number(text);
    return {value,unit,text:markings.colour(kind,value).name+' ('+markings.meaning(kind,value)+')'};
  }
  // A part that is not fitted is an empty input here and a zero in the calculation.
  return kind==='optional'&&!text.trim()?{value:0,unit}:units.read(text,unit);
};
const initial=([,value,unit,kind])=>[kind==='optional'&&!value?'':String(value),unit];
function fieldRow([name,,unit,kind,examples],i,all){
  // The hidden input of a band holds the number that its colour stands for.
  if(markings.isBand(kind)) return `<div class="field band" data-index="${i}">
    <button type="button" class="chip" id="i${i}"><small>${name}</small><i></i><b></b><small></small></button><input type="hidden"><div class="hint"></div></div>`;
  if(kind==='code') return `<div class="field code" data-index="${i}"><label for="i${i}">${name}</label>
    <div class="entry"><input id="i${i}" type="text" enterkeyhint="done" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="16"></div><div class="hint"></div>
    <div class="examples" role="group" aria-label="Examples">${examples.map(text=>`<button type="button" data-example="${text}">${text}</button>`).join('')}</div></div>`;
  const choices=units.options(unit);
  return `<div class="field" data-index="${i}">
    <label for="i${i}">${name}</label>
    <div class="entry">
      ${kind==='signed'?`<button type="button" class="sign" tabindex="-1" aria-label="Change sign of ${name}">±</button>`:''}
      <input id="i${i}" type="text" inputmode="decimal" enterkeyhint="${i<all.length-1?'next':'done'}" autocomplete="off" spellcheck="false"${kind==='optional'?' placeholder="none"':''}>
      ${choices.length>1?`<select aria-label="${name} unit">${choices.map(u=>`<option>${u}</option>`).join('')}</select>`:`<span class="unit">${unit}</span>`}
    </div>
    <div class="hint"></div></div>`;
}
function setRow(row,text,unit){
  row.querySelector('input').value=text;
  const select=row.querySelector('select'), chip=row.querySelector('.chip');
  if(select&&unit) select.value=unit;
  if(chip){
    const [name,,,kind]=active.fields[row.dataset.index], entry=markings.colour(kind,Number(text)), meaning=markings.meaning(kind,Number(text));
    chip.querySelector('i').style.background=entry.fill;
    chip.querySelector('b').textContent=entry.name;
    chip.lastElementChild.textContent=meaning;
    chip.setAttribute('aria-label',`${name}: ${entry.name}, ${meaning}`);
  }
}
function fillInputs(draft){
  const usable=Array.isArray(draft)&&draft.length===active.fields.length&&draft.every((entry,i)=>
    Array.isArray(entry)&&(!markings.isBand(active.fields[i][3])||markings.colour(active.fields[i][3],Number(entry[0]))));
  fieldRows().forEach((row,i)=>{
    const unit=active.fields[i][2], [text,chosen]=usable?draft[i]:initial(active.fields[i]);
    setRow(row,text,units.options(unit).includes(chosen)?chosen:unit);
  });
}
const readDraft=()=>fieldRows().map(row=>[row.querySelector('input').value,unitOf(row)]);
function remember(){
  const draft=readDraft();
  const untouched=draft.every((entry,i)=>String(entry)===String(initial(active.fields[i])));
  if(untouched) delete drafts[active.id]; else drafts[active.id]=draft;
  saveDrafts();
}
// Arrow keys walk through colours and preferred resistors, or change the second significant digit of other values.
function nudge(row,up){
  const {value,unit}=readRow(row);
  const field=active.fields[row.dataset.index], [,,,kind]=field;
  if(!Number.isFinite(value)) return;
  if(markings.isBand(kind)){
    const steps=markings.steps(kind), next=steps[steps.indexOf(value)+(up?1:-1)];
    if(next!==undefined){ setRow(row,String(next)); update(); }
    return;
  }
  if(isResistor(field)&&value>0){
    const m=preferred.match(inOhms(value,unit),prefs.series,up?'up':'down');
    const [next,scaled]=units.scale(m.error===0?(up?m.above:m.below):m.value,'Ω');
    setRow(row,String(next),scaled);
  }else{
    const size=Math.abs(value)||1, exponent=Math.floor(Math.log10(size)+1e-9);
    // 100 steps down to 99 and back, so both directions retrace the same values.
    const shrinking=value!==0&&up===value<0, edge=shrinking&&size<=10**exponent*(1+1e-9);
    const gauge=unit==='AWG', step=kind==='whole'||gauge?1:10**(exponent-(edge?2:1));
    const next=Number((value+(up?step:-step)).toPrecision(12));
    // Wire gauges continue below zero.
    if(kind!=='signed'&&!gauge&&(kind==='zero'||kind==='optional'?next<0:next<=0)) return;
    setRow(row,String(next),unit);
  }
  update();
}
// Mark the input with the focus in the drawing. A selected band stays marked while the palette is in use.
function highlight(){
  const index=document.activeElement?.closest?.('#fields .field')?.dataset.index??(band===null?undefined:String(band));
  document.querySelectorAll('#drawing [data-input]').forEach(el=>el.classList.toggle('lit',el.dataset.input===index));
}

// ---- Colour bands. One palette serves all bands and every colour keeps its place in it. ----
function palette(){
  return `<div id="palette" class="palette" role="group">${markings.palette.map(({name,fill})=>
    `<button type="button" data-colour="${name}"><i style="background:${fill}"></i>${name}<small></small></button>`).join('')}
    <button type="button" id="turn" title="Read the bands from the other end">${icon('turn')}<small>Turn</small></button></div>`;
}
function showPalette(){
  const values=fieldRows().map(row=>readRow(row).value), [name,,,kind]=active.fields[band];
  $('#palette').setAttribute('aria-label','Colour for '+name);
  markings.palette.forEach((entry,i)=>{
    const button=$('#palette').children[i], x=entry[kind];
    button.disabled=x===undefined;
    button.setAttribute('aria-pressed',x===values[band]);
    // The chip shows the unit, so the narrow keys leave it out.
    button.lastElementChild.textContent=x===undefined?'–':markings.meaning(kind,x).replace(' ppm','');
  });
  $('#turn').disabled=!markings.turn(values);
}
function selectBand(index){
  band=index;
  document.querySelectorAll('.chip').forEach((chip,i)=>chip.setAttribute('aria-pressed',i===index));
  showPalette();
  highlight();
}
function pickColour(entry){
  const x=entry[active.fields[band][3]];
  if(x===undefined) return;
  setRow(fieldRows()[band],String(x));
  selectBand(Math.min(band+1,active.fields.length-1));
  update();
}
function connectBands(){
  $('#palette').onclick=event=>{
    const button=event.target.closest('button');
    if(button?.id==='turn'){
      const turned=markings.turn(fieldRows().map(row=>readRow(row).value));
      fieldRows().forEach((row,i)=>setRow(row,String(turned[i])));
      selectBand(0);
      update();
    }else if(button) pickColour(markings.palette.find(({name})=>name===button.dataset.colour));
  };
  selectBand(0);
}
function bandKey(event){
  const {key}=event, next=band+({ArrowLeft:-1,ArrowRight:1,Enter:1}[key]||0);
  if(event.ctrlKey||event.altKey||event.metaKey) return;
  if(key==='ArrowUp'||key==='ArrowDown') nudge(fieldRows()[band],key==='ArrowUp');
  else if(/^\d$/.test(key)) pickColour(markings.palette[key]);
  else if(next!==band) selectBand(Math.max(0,Math.min(active.fields.length-1,next)));
  else return;
  event.preventDefault();
  $('#i'+band).focus();
}
function connectInputs(){
  const fields=$('#fields');
  fields.oninput=update;
  fields.onchange=event=>{
    // Turn a typed marking such as 4k7 into 4.7 with the matching unit.
    const row=event.target.closest('.field');
    if(event.target.matches('input')){
      const typed=event.target.value, {value,unit,text=String(value)}=readRow(row);
      if(Number.isFinite(value)&&/[^\d.eE+/-]/.test(typed.trim())){ setRow(row,text,unit); update(); }
    }
  };
  // Entering a field selects its value, so typing replaces it. A pointer places the caret
  // after focus, which is why its first click selects again.
  let pressed;
  fields.addEventListener('focusin',({target})=>{
    if(target.matches('.chip')) return selectBand(Number(target.closest('.field').dataset.index));
    if(!target.matches('input')) return;
    target.select();
    highlight();
  });
  fields.addEventListener('focusout',highlight);
  fields.onpointerdown=({target})=>{ pressed=target.matches('input')&&target!==document.activeElement?target:null; };
  fields.onclick=event=>{
    if(event.target===pressed&&pressed.selectionStart===pressed.selectionEnd) pressed.select();
    pressed=null;
    const row=event.target.closest('.field'), use=event.target.closest('[data-apply]'), example=event.target.closest('[data-example]');
    // Safari does not focus buttons that are clicked.
    if(event.target.closest('.chip')) return selectBand(Number(row.dataset.index));
    if(example) setRow(row,example.dataset.example);
    else if(use){
      const [value,unit]=units.scale(Number(use.dataset.apply),'Ω');
      setRow(row,String(value),unit);
      // The button disappears. On touch screens focusing the input would open the keyboard.
      if(!touch.matches) row.querySelector('input').focus();
    }else if(event.target.closest('.sign')){
      const input=row.querySelector('input'), text=input.value.trim();
      input.value=/^[-−]/.test(text)?text.slice(1):'-'+text.replace(/^\+/,'');
    }else return;
    update();
  };
  fields.onkeydown=event=>{
    if(event.target.matches('.chip')) return bandKey(event);
    if(!event.target.matches('input')) return;
    if(event.key==='ArrowUp'||event.key==='ArrowDown'){
      event.preventDefault();
      nudge(event.target.closest('.field'),event.key==='ArrowUp');
    }
    if(event.key==='Enter'){
      const inputs=[...fields.querySelectorAll('input')], next=inputs[inputs.indexOf(event.target)+1];
      if(next) next.focus(); else event.target.blur();
    }
  };
  // Tap a value on the schematic to edit it.
  $('#drawing').onclick=event=>{
    const label=event.target.closest('[data-input]');
    if(label) $('#i'+label.dataset.input).focus();
  };
}

// ---- Live output ----
function renderDiagram(values,rows){
  const standard=active.id==='series'?ohms(preferred.match(values[0],prefs.series,prefs.rule).value):null;
  const {svg,caption,extra}=schematic(active,values,rows,{fmt,standard,series:prefs.series,format:show});
  $('#drawing').innerHTML=svg;
  $('#drawing').dataset.caption=caption;
  $('#parameters').innerHTML=extra.map(([name,value])=>`<span>${name} <b>${value}</b></span>`).join('');
  $('#caption').innerHTML=inlineMath(caption);
  mathify($('#caption'));
  highlight();
}
function dock(label,value,detail=''){
  $('#dock').innerHTML=`<span>${label}<b>${value}</b></span>${detail?`<small>${detail}</small>`:''}${icon('down')}`;
}
let announcement;
function announce(text){
  // Wait for a pause in typing before a screen reader speaks the result.
  clearTimeout(announcement);
  announcement=setTimeout(()=>$('#announce').textContent=text,900);
}
function update(){
  const rowsOnPage=fieldRows();
  const read=rowsOnPage.map(readRow);
  const values=read.map(({value,unit},i)=>units.convert(value,unit,active.fields[i][2]));
  remember();
  rowsOnPage.forEach(row=>row.querySelector('input').removeAttribute('aria-invalid'));
  try {
    const rows=calculate(active,values);
    const match=active.id==='series'?preferred.match(values[0],prefs.series,prefs.rule):null;
    outcome={values,rows,match,entered:read.map(({value,unit,text=String(value)},i)=>
      value||active.fields[i][3]!=='optional'?`${text.replace(/^-/,'−')} ${unit}`.trim():'')};
    renderDiagram(values,rows);
    if(match){
      $('#output').innerHTML=finder(values[0]);
      $('#comparison').innerHTML=comparison(values[0]);
      dock(prefs.series+' · '+labels[prefs.rule],ohms(match.value),errorText(match.error));
      announce(ohms(match.value));
    }else{
      rowsOnPage.forEach((row,i)=>row.querySelector('.hint').innerHTML=suggestion(values[i],active.fields[i],i));
      const [lead]=rows, [label,x,unit]=lead;
      $('#output').innerHTML=`<h2>Results</h2><dl>${rows.map((row,i)=>
        `<div class="result${i?'':' lead'}${active.component&&row[1].length>15?' text':''}"><dt>${row[0]}</dt><dd>${showRow(row)}</dd>${suggestion(row[1],row)}</div>`).join('')}</dl>${realized(values,rows)}`;
      const standard=x>0&&isResistor(lead)&&prefs.hints==='Show'?preferred.match(inOhms(x,unit),prefs.series,prefs.rule):null;
      dock(label,show(x,unit),standard&&`${prefs.series}<b>${ohms(standard.value)}</b>`);
      announce(label+' '+show(x,unit));
    }
  } catch(error) {
    if(!(error instanceof RangeError)) throw error;
    outcome=null;
    if(error.field!==undefined) rowsOnPage[error.field].querySelector('input').setAttribute('aria-invalid','true');
    rowsOnPage.forEach(row=>row.querySelector('.hint').replaceChildren());
    $('#output').innerHTML='<h2>Results</h2><p class="invalid"></p>';
    $('#output .invalid').textContent=error.message;
    $('#comparison').replaceChildren();
    // The dock sits above the keyboard, where a list of possible markings would cover the input.
    dock('Check the inputs',error.brief||error.message);
    announce(error.message);
  }
  // The drawing keeps its place while a value is being retyped, without outdated numbers.
  $('#diagram').classList.toggle('stale',!outcome);
  document.querySelectorAll('#actions [data-needs-result]').forEach(button=>button.disabled=!outcome);
  if(band!==null) showPalette();
  const copies=equationExports(active,outcome?.values,outcome?.match?.value);
  document.querySelectorAll('[data-copy]').forEach(button=>button.disabled=!copies[button.dataset.row][button.dataset.copy]);
  // A code follows one of several rules.
  document.querySelectorAll('.equation').forEach((el,i)=>el.classList.toggle('unused',Boolean(outcome&&!copies[i].numeric)));
}

// ---- Actions ----
function summary({values,rows,match,entered}){
  const inputs=active.fields.map(([name],i)=>[name,entered[i]]).filter(([,text])=>text);
  if(!match) return {inputs,results:rows.map(row=>[row[0],showRow(row)])};
  return {
    inputs:[...inputs,['Preferred series',prefs.series],['Selection',labels[prefs.rule]]],
    results:[['Selected resistor',ohms(match.value)],['Signed error',errorText(match.error)],
      ['Next lower',ohms(match.below)],['Next higher',ohms(match.above)]]
  };
}
async function libraries(files){
  await Promise.all(files.map(load));
  // Keep them for offline use, also when saving data has postponed the background download.
  navigator.serviceWorker?.controller?.postMessage('warm');
}
const actions={
  async share(){
    const {inputs,results}=summary(outcome);
    const lines=list=>list.map(([name,value])=>name+': '+value).join('\n');
    const text=active.title+'\n'+lines(inputs)+'\n\n'+lines(results);
    const url=location.href.split('#')[0]+'#'+active.id;
    if(!touch.matches||!navigator.share) return copyText(text+'\n\n'+url,'Results copied.');
    try { await navigator.share({title:active.title,text,url}); }
    catch(error){ if(error.name!=='AbortError') await copyText(text+'\n\n'+url,'Results copied.'); }
  },
  async pdf(){
    const {id}=active;
    // Collected before any library loads, so later edits cannot change this report.
    const data=reportSnapshot(active,outcome,summary(outcome));
    toast('Preparing PDF…');
    window.MathJax??={startup:{typeset:false},svg:{fontCache:'none'},options:{enableMenu:false}};
    await libraries(['tex-svg','jspdf','font'].map(name=>'vendor/pdf/'+name+'.js'));
    (await calculatorReport(data)).save('MagicSmoke-'+id+'.pdf');
    toast('PDF saved.');
  },
  async excel(){
    const tool=active, {values}=outcome, choice={...prefs};
    toast('Creating workbook…');
    await libraries(['vendor/exceljs/exceljs.min.js']);
    const file=await calculatorBook.build(tool,values,choice).xlsx.writeBuffer();
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([file],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
    link.download='MagicSmoke-'+tool.id+'.xlsx';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
    toast('Workbook saved. Edit the blue cells in Excel.');
  },
  reset(){
    const tool=active, draft=readDraft();
    fillInputs();
    update();
    toast('Inputs reset.',{label:'Undo',run(){
      drafts[tool.id]=draft;
      saveDrafts();
      // Another tool may be on screen by now.
      if(active===tool){ fillInputs(draft); update(); }
    }});
  }
};
async function runAction(button){
  const name=button.dataset.action;
  $('#actions').hidePopover?.();
  button.disabled=true;
  try { await actions[name](); }
  catch(error){
    console.error(error);
    toast(navigator.onLine?'Export failed. Please try again.':'This export needs a connection the first time it is used.');
  } finally { if(button.isConnected) button.disabled=!outcome&&'needsResult' in button.dataset; }
}

// ---- Page ----
// Another set of known values is a tool of its own.
function choice(){
  if(!active.choice) return '';
  return `<label class="setting choice"><span><b>${active.choice.name}</b></span><select id="choice">${
    catalog.filter(tool=>tileOf(tool)===tileOf(active)).map(tool=>
      `<option value="${tool.id}"${tool===active?' selected':''}>${tool.choice.label}</option>`).join('')}</select></label>`;
}
function choose(id){
  // Results turn into inputs, so every choice describes the same circuit.
  const known=Object.fromEntries(readDraft().map((entry,i)=>[active.fields[i][0],entry])), {scrollY}=window;
  const part=outcome&&active.choice.part?.(outcome.values);
  outcome?.rows.forEach(([name,x,unit])=>known[name]=units.scale(x,unit,+prefs.digits));
  history.replaceState(history.state,'','#'+id);
  route();
  if(active.choice.fill){
    // The same resistor with other bands. Without a match the bands stay as they were.
    const values=part&&active.choice.fill(part);
    if(values) fieldRows().forEach((row,i)=>setRow(row,...units.scale(values[i],active.fields[i][2]).map(String)));
  }else{
    // Without a valid result only the shared inputs are known. The others keep their own values.
    fieldRows().forEach((row,i)=>{ const entry=known[active.fields[i][0]]; if(entry) setRow(row,...entry); });
  }
  update();
  window.scrollTo(0,scrollY);
  $('#choice').focus({preventScroll:true});
}
const resultsInView=new IntersectionObserver(([entry])=>
  $('#dock').classList.toggle('show',!entry.isIntersecting),{rootMargin:'-56px 0px -120px 0px'});
function toolPage(){
  const finderMode=active.id==='series';
  const example=calculate(active,active.fields.map(field=>field[1]));
  const usesParts=finderMode||(prefs.hints==='Show'&&[...active.fields,...example].some(isResistor));
  const shareLabel=touch.matches&&navigator.share?'Share results':'Copy results';
  const banded=markings.isBand(active.fields[0][3]), drawing=active.component?'drawing':'schematic';
  band=null;
  $('#bar').innerHTML=`<a class="icon-button up" href="#" aria-label="All tools">${icon('back')}</a>
    <div class="heading"><nav class="crumb" aria-label="Breadcrumb"><a href="#">All tools</a>${icon('arrow')}<span>${active.group}</span></nav>
      <h1 tabindex="-1">${active.title}</h1></div>
    <button type="button" class="icon-button" id="star" aria-label="Favourite">${icon('star')}</button>
    <button type="button" class="icon-button" id="more" popovertarget="actions" aria-label="More actions">${icon('more')}</button>
    <div id="actions" popover>
      <button type="button" data-action="share" data-needs-result>${icon(shareLabel==='Copy results'?'copy':'share')}${shareLabel}</button>
      <button type="button" data-action="pdf" data-needs-result>${icon('file')}<span><span class="verb">Export </span>PDF</span></button>
      <button type="button" data-action="excel" data-needs-result>${icon('sheet')}<span><span class="verb">Export </span>Excel</span></button>
      <button type="button" data-action="reset">${icon('reset')}Reset</button>
    </div>`;
  $('#main').innerHTML=`<p class="note">${inlineMath(active.note)}</p>
    <div class="tool">
      <div class="column">
        <section class="inputs" aria-label="Inputs">${choice()}<div id="fields"${banded?` data-bands="${active.fields.length}"`:''}>${active.fields.map(fieldRow).join('')}</div>${banded?palette():''}
          ${usesParts?`<div class="parts">${select('series','Standard parts')}${select('rule','Rounding')}</div>`:''}</section>
        <section id="output" class="results" aria-label="Results"></section>
      </div>
      <div class="column">
        <section id="diagram" aria-label="${active.component?'Drawing':'Schematic'}">
          <button type="button" class="icon-button" id="expand" aria-label="Enlarge ${drawing}" title="Enlarge ${drawing}">${icon('expand')}</button>
          <div class="paper" id="drawing"></div><div class="parameters" id="parameters"></div><p id="caption"></p>
        </section>
        ${finderMode?'<section id="comparison"></section>':'<div id="comparison" hidden></div>'}
        <details class="formula"${formulasOpen??roomy.matches?' open':''}><summary>${icon('formula')}Formulas</summary>
          <div class="equations">${formulaPanel()}</div>
          <textarea id="manual-copy" readonly hidden aria-label="Text to copy"></textarea><p>${noteOf(active)}</p></details>
      </div>
    </div>`;
  renderStar();
  fillInputs(drafts[active.id]);
  connectInputs();
  if(banded) connectBands();
  if(active.choice) $('#choice').onchange=event=>choose(event.target.value);
  $('#star').onclick=()=>{ toggleFavourite(tileOf(active).id); renderStar(); };
  $('#actions').onclick=event=>{ const button=event.target.closest('[data-action]'); if(button) runAction(button); };
  $('#expand').onclick=()=>{
    $('#zoom-title').textContent=active.title;
    $('#detail').innerHTML=['#drawing','#parameters','#caption'].map(id=>$(id).outerHTML.replace(/ id="\w+"/,'')).join('');
    $('#zoom').showModal();
  };
  const formula=$('.formula');
  formula.ontoggle=()=>{
    if(formula.open) mathify(formula);
    if(formula.open!==(formulasOpen??roomy.matches)) formulasOpen=formula.open;
  };
  if(formula.open) mathify(formula);
  $('.equations').onclick=event=>{
    const button=event.target.closest('[data-copy]');
    if(!button) return;
    const text=equationExports(active,outcome?.values,outcome?.match?.value)[button.dataset.row][button.dataset.copy];
    copyText(text,button.dataset.copy==='excel'?'Excel formula copied. Paste into one cell.':'LaTeX copied. Paste into a math editor.');
  };
  $('#main').querySelectorAll('[data-pref]').forEach(el=>el.onchange=()=>{ setPref(el.dataset.pref,el.value); update(); });
  mathify($('.note'));
  update();
  resultsInView.disconnect();
  resultsInView.observe($('#output'));
}
function renderStar(){
  const on=favourites.includes(tileOf(active).id);
  $('#star').title=on?'Remove from favourites':'Add to favourites';
  $('#star').setAttribute('aria-pressed',on);
}
