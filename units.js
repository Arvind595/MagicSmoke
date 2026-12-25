'use strict';

// Unit families that can be switched beside an input. Calculators keep working in
// the unit declared in circuits.js, so values are converted on the way in and out.
const units=(()=>{
  const prefixes={p:1e-12,n:1e-9,'µ':1e-6,m:1e-3,'':1,k:1e3,M:1e6};
  const families=[['Ω','m,,k,M'],['F','p,n,µ,m'],['H','n,µ,m,'],['V','µ,m,,k'],['A','p,n,µ,m,'],['Ah','m,'],['Hz',',k,M'],['s','n,µ,m,'],['W','µ,m,']]
    .map(([base,list])=>({base,factors:Object.fromEntries(list.split(',').map(p=>[p+base,prefixes[p]]))}));
  families.push({factors:{'V/s':1,'V/ms':1e3,'V/µs':1e6}},
    // Results in these units are not rescaled, so a trace stays 0.3 mm wide. 1 oz copper is 35 µm thick.
    ...[{mm:1,cm:10,m:1000,in:25.4,ft:304.8},{'µm':1,mil:25.4,oz:35},{'mm²':1,AWG:null}].map(factors=>({factors,fixed:true})));
  // Wire gauge is not proportional. 39 steps from AWG 36 (0.127 mm) to 4/0 multiply the diameter by 92.
  const gaugeArea=n=>Math.PI/4*(0.127*92**((36-n)/39))**2;
  const gauge=area=>36-39*Math.log(Math.sqrt(4*area/Math.PI)/0.127)/Math.log(92);

  const family=unit=>families.find(f=>Object.hasOwn(f.factors,unit));
  const tidy=(x,digits=15)=>Number(x.toPrecision(digits));
  // Largest unit that keeps the magnitude at one or above. x is in base units.
  const best=(x,{factors})=>Object.keys(factors).findLast(u=>factors[u]<=Math.abs(x)*(1+1e-12))||Object.keys(factors)[0];

  function options(unit){
    const f=family(unit);
    return f?Object.keys(f.factors):[unit];
  }
  function convert(x,from,to){
    if(from===to) return x;
    if(from==='AWG') return tidy(gaugeArea(x),12);
    if(to==='AWG') return tidy(gauge(x),13);
    const {factors}=family(from);
    return tidy(x*factors[from]/factors[to]);
  }
  // Engineering display: 0.47 kΩ becomes 470 Ω. Rounds first so 999.99 Ω becomes 1 kΩ.
  function scale(x,unit,digits=15){
    const f=family(unit);
    if(!f||f.fixed||!x) return [x,unit];
    const rounded=Number(x.toPrecision(digits));
    const target=best(rounded*f.factors[unit],f);
    return [convert(rounded,unit,target),target];
  }

  // Reads 4.7, 4,7 and 1e3 in the selected unit, or a marking such as 4k7, 100n or 2.2 µF.
  const marks={p:'p',n:'n',u:'µ','µ':'µ','μ':'µ',m:'m',R:'',k:'k',K:'k',M:'M'};
  const pattern=/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*([pnuµμmRkKM]?)(\d*)\s*(Ω|[oO]hms?|F|V|Ah?|Hz?|s|W)?$/;
  // Spellings on a plain keyboard: 35 um, 2.5 mm2, AWG 18.
  const spell=text=>text.replace(/[uμ]m$/,'µm').replace(/mm2$/,'mm²').replace(/^awg\s*(.+)$|^(.+?)\s*awg$/i,'$1$2 AWG');
  function read(text,unit){
    const invalid={value:NaN,unit};
    text=spell(text.normalize().trim().replace(/[−–]/,'-').replace(',','.'));
    // Any unit offered beside the input may follow the number, for example 2 oz or 18 AWG.
    const named=options(unit).find(u=>u&&text.endsWith(u)), digits=named?text.slice(0,-named.length).trim():text;
    // Gauges thicker than 1/0 are written 4/0 or 0000 and count on from zero as −3. Keep the usual spelling.
    const aught=(named||unit)==='AWG'&&/^(?:([1-4])\/0|(0{1,4}))$/.exec(digits);
    if(aught) return {value:1-Number(aught[1]||aught[2].length),unit:'AWG',text:digits};
    if(named&&/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(digits)) return {value:Number(digits),unit:named};
    const m=pattern.exec(text);
    if(!m) return invalid;
    const [,number,mark,decimals,symbol]=m;
    if(decimals&&(!mark||/[.eE]/.test(number))) return invalid;
    const value=Number(decimals?number+'.'+decimals:number);
    if(!mark&&!symbol) return {value,unit};
    const f=family(unit);
    if(!f?.base||(symbol&&(/^o/i.test(symbol)?'Ω':symbol)!==f.base)) return invalid;
    const prefix=mark?marks[mark]:'', marked=prefix+f.base;
    if(Object.hasOwn(f.factors,marked)) return {value,unit:marked};
    const absolute=value*prefixes[prefix], target=best(absolute,f);
    return {value:tidy(absolute/f.factors[target]),unit:target};
  }
  return {options,convert,scale,read};
})();
if(typeof module!=='undefined') module.exports=units;
