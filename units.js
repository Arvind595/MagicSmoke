'use strict';

// Unit families that can be switched beside an input. Calculators keep working in
// the unit declared in circuits.js, so values are converted on the way in and out.
const units=(()=>{
  const prefixes={p:1e-12,n:1e-9,'µ':1e-6,m:1e-3,'':1,k:1e3,M:1e6};
  const families=[['Ω','m,,k,M'],['F','p,n,µ,m'],['V','µ,m,,k'],['A','p,n,µ,m,'],['Hz',',k,M'],['s','n,µ,m,'],['W','µ,m,']]
    .map(([base,list])=>({base,factors:Object.fromEntries(list.split(',').map(p=>[p+base,prefixes[p]]))}));
  families.push({factors:{'V/s':1,'V/ms':1e3,'V/µs':1e6}});

  const family=unit=>families.find(f=>Object.hasOwn(f.factors,unit));
  const tidy=x=>Number(x.toPrecision(15));
  // Largest unit that keeps the magnitude at one or above. x is in base units.
  const best=(x,{factors})=>Object.keys(factors).findLast(u=>factors[u]<=Math.abs(x)*(1+1e-12))||Object.keys(factors)[0];

  function options(unit){
    const f=family(unit);
    return f?Object.keys(f.factors):[unit];
  }
  function convert(x,from,to){
    if(from===to) return x;
    const {factors}=family(from);
    return tidy(x*factors[from]/factors[to]);
  }
  // Engineering display: 0.47 kΩ becomes 470 Ω. Rounds first so 999.99 Ω becomes 1 kΩ.
  function scale(x,unit,digits=15){
    const f=family(unit);
    if(!f||!x) return [x,unit];
    const rounded=Number(x.toPrecision(digits));
    const target=best(rounded*f.factors[unit],f);
    return [convert(rounded,unit,target),target];
  }

  // Reads 4.7, 4,7 and 1e3 in the selected unit, or a marking such as 4k7, 100n or 2.2 µF.
  const marks={p:'p',n:'n',u:'µ','µ':'µ','μ':'µ',m:'m',R:'',k:'k',K:'k',M:'M'};
  const pattern=/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*([pnuµμmRkKM]?)(\d*)\s*(Ω|[oO]hms?|F|V|A|Hz|s|W)?$/;
  function read(text,unit){
    const invalid={value:NaN,unit};
    const m=pattern.exec(text.normalize().trim().replace(/[−–]/,'-').replace(',','.'));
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
