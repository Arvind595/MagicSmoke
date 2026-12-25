'use strict';

// Colour bands and printed codes on resistors and capacitors. README.md lists the sources.
const markings=(()=>{
  const series=typeof module==='undefined'?preferred:require('./series');
  // ---- Colour bands, IEC 60062:2016 ----
  // Name, fill, digit or power of ten, tolerance in %, temperature coefficient in ppm/K.
  const palette=[
    ['Black','#202131',0,,250],['Brown','#924322',1,1,100],['Red','#e1353d',2,2,50],['Orange','#fc8525',3,0.05,15],
    ['Yellow','#ffd735',4,0.02,25],['Green','#17a65b',5,0.5,20],['Blue','#2865d2',6,0.25,10],['Violet','#8837be',7,0.1,5],
    ['Grey','#959996',8,0.01,1],['White','#ffffff',9],['Gold','#c3922a',-1,5],['Silver','#c3c6d0',-2,10],['Pink','#f4a3b8',-3]
  ].map(([name,fill,power,tolerance,drift])=>({name,fill,digit:power<0?undefined:power,power,tolerance,drift}));
  // A band is stored as the number that its colour stands for. The kind of band tells which one.
  const layouts={3:['digit','digit','power']};
  layouts[4]=[...layouts[3],'tolerance'];
  layouts[5]=['digit',...layouts[4]];
  layouts[6]=[...layouts[5],'drift'];
  const isBand=kind=>layouts[6].includes(kind);
  const colour=(kind,value)=>value===undefined?undefined:palette.find(entry=>entry[kind]===value);
  const steps=kind=>palette.map(entry=>entry[kind]).filter(x=>x!==undefined).sort((a,b)=>a-b);
  const tidy=x=>Number(x.toPrecision(12));
  const factor=power=>power<0?String(tidy(10**power)):10**(power%3)+['','k','M','G'][Math.floor(power/3)];
  const meaning=(kind,x)=>({digit:String(x),power:'×'+factor(x),tolerance:'±'+x+'%',drift:x+' ppm'})[kind];

  function resistance(values){
    const at=layouts[values.length].indexOf('power');
    return tidy(values.slice(0,at).join('')*10**values[at]);
  }
  // The same colours read from the other end, unless one of them has no meaning there.
  function turn(values){
    const kinds=layouts[values.length];
    const turned=values.map((x,i)=>colour(kinds[i],x)).reverse().map((entry,i)=>entry[kinds[i]]);
    return turned.includes(undefined)?undefined:turned;
  }
  // Digits and power of ten closest to a resistance in ohms, without the bands that follow.
  function encode(ohms,count){
    const digits=count>4?3:2;
    let power=Math.max(-3,Math.floor(Math.log10(ohms)+1e-12)-digits+1), number=Math.round(ohms/10**power);
    if(number===10**digits){ number/=10; power++; }
    return number&&power<=9?[...String(number).padStart(digits,'0')].map(Number).concat(power):undefined;
  }

  // ---- Printed codes ----
  // Both decoders return every valid reading, the likeliest first. An unknown code has none.
  // rule is the index of the equation that applies, and sum holds its numbers. value is the code without letters behind it.
  const zeros=n=>n?n+(n>1?' zeros':' zero'):'no zeros';
  const tenTo=n=>'10^'+(n<0?'('+n+')':n);
  const shifted=(digits,places,exponent)=>({sum:Number(digits)+(places?'/'+tenTo(places):'')+(exponent?'*'+tenTo(exponent):'')});
  // Tolerance letters of IEC 60062 in %. The second number is the minus side where it differs.
  const letters={B:[0.1],C:[0.25],D:[0.5],F:[1],G:[2],H:[3],J:[5],K:[10],M:[20],Q:[30,10],S:[50,20],T:[50,10],Z:[80,20]};
  // These mean picofarads on capacitors below 10 pF.
  const absolute='BCDFG';

  // EIA-96: two digits for the place in the E96 series, then a letter for the power of ten.
  // TT Electronics and IEC 60062 read S like Y and R like X. Many tables on the web swap the two.
  const e96=n=>Math.round(10**(2+(n-1)/96));
  const powers={Z:-3,Y:-2,S:-2,X:-1,R:-1,A:0,B:1,H:1,C:2,D:3,E:4,F:5};
  const ohmPoints={L:[-3,'mΩ'],R:[0,'Ω'],K:[3,'kΩ'],M:[6,'MΩ'],G:[9,'GΩ']};
  function resistor(text){
    const code=text.replace(/\s/g,''), upper=code.toUpperCase(), found=[];
    const add=(ohms,reading)=>found.push({ohms:tidy(ohms),value:upper,letter:'',...reading});
    if(/^(0{1,4}|0R0*)$/.test(upper)) add(0,{how:'Zero-ohm link'});
    // Yageo prints the milliohms of some low-ohm parts as two digits, or as three with a leading zero.
    const low=/^0?(\d\d)$/.exec(upper);
    if(low&&+low[1]) add(low[1]/1000,{rule:0,sum:+low[1]+'*'+tenTo(-3),how:'Number in mΩ (Yageo)'});
    const whole=/^([1-9]\d{1,2})(\d)([BCDFGJKM]?)$/.exec(upper), point=/^(0|[1-9]\d{0,2})?([LRKMG])(\d{0,4})([BCDFGJKM]?)$/.exec(upper);
    const readWhole=([,number,last,letter])=>add(number*10**last,{rule:0,sum:number+'*'+tenTo(last),how:number+' and '+zeros(+last),
      value:number+last,letter,label:'If the letter is a tolerance',usual:number>99?1:5});
    const readPoint=([,start='',mark,decimals,letter])=>{
      const digits=start+decimals;
      const read=(sign,[exponent,unit],label)=>add(digits*10**(exponent-decimals.length),{rule:1,...shifted(digits,decimals.length,exponent),
        how:decimals?sign+' as decimal point, in '+unit:'Number in '+unit,value:start+sign+decimals,letter,label,usual:digits.length>2?1:5});
      if(mark!=='M') return read(mark,ohmPoints[mark],'If the letter is a unit');
      // Yageo prints a small m for milliohms. Case is easily lost while typing, so both readings appear.
      const both=[()=>read('m',ohmPoints.L,'With a small m'),()=>read('M',ohmPoints.M,'With a capital M')];
      for(const run of code.includes('m')?both:both.reverse()) run();
    };
    const readers=[whole&&(()=>readWhole(whole)),point&&(point[1]||point[3])&&!found.length&&(()=>readPoint(point))].filter(Boolean);
    // K, M and G are units as well as tolerances. 470K is 470 kΩ, but 103 is no standard value and 103K is 10 kΩ with 10 %.
    if(readers.length>1&&['E24','E192'].some(name=>series.match(+point[1],name).error===0)) readers.reverse();
    readers.forEach(read=>read());
    const [,place,mark]=/^(\d\d)([A-FHRSXYZ])$/.exec(upper)||[];
    if(place>0&&place<=96){
      const number=e96(+place);
      const read=(exponent,label)=>add(number*10**exponent,{rule:2,sum:number+'*'+tenTo(exponent),
        how:'EIA-96, '+number+' × '+tidy(10**exponent),label,usual:1});
      read(powers[mark],'As EIA-96 code');
      if('RS'.includes(mark)) read(-3-powers[mark],'With R and S swapped');
    }
    return found;
  }

  const faradPoints={p:[0,'pF'],R:[0,'pF'],n:[3,'nF'],'µ':[6,'µF'],m:[9,'mF'],F:[12,'F']};
  function point(whole,mark,decimals,how){
    // Also takes 0.1µ. The code then becomes 0µ1.
    const [a,b='']=whole.split('.'), digits=a+b+decimals, places=b.length+decimals.length;
    mark=/[rf]/i.test(mark)?mark.toUpperCase():mark.toLowerCase();
    const [exponent,unit]=faradPoints[mark];
    if(!/\d/.test(digits)||b&&decimals) return undefined;
    return {pF:tidy(digits*10**(exponent-places)),rule:1,...shifted(digits,places,exponent),value:(a||(b?'0':''))+mark+b+decimals,
      how:how?how+', in '+unit:decimals?mark+' as decimal point, in '+unit:'Number in '+unit};
  }
  const e12=[10,12,15,18,22,27,33,39,47,56,68,82];
  const common=x=>e12.includes(tidy(x*10**(1-Math.floor(Math.log10(x)+1e-12))));
  const onCan=number=>({...point(number,'µ','','Plain number'),can:true});
  const forms=[
    [/^(\d*\.?\d*)\s*([pnµR])(\d*)$/i,point],
    [/^(\d+)([mF])(\d+)$/i,point],
    // 0.47F is a double-layer capacitor, not 0.47 µF with 1 %.
    [/^(\d*\.\d+)\s*(F)()$/i,point],
    [/^([1-9]\d)(\d)$/,(number,last)=>{
      const exponent={8:-2,9:-1}[last]??+last;
      return {pF:tidy(number*10**exponent),rule:0,sum:number+'*'+tenTo(exponent),value:number+last,number:number+last,digits:true,
        how:exponent<0?number+' × '+tidy(10**exponent)+' pF':number+' and '+zeros(exponent)+', in pF'};
    }],
    [/^([1-9]\d?)$/,number=>({pF:+number,rule:0,sum:number+'*10^0',value:number,number,how:'Plain number, in pF'})],
    // Only electrolytic capacitors carry four digits.
    [/^([1-9]\d{3})$/,number=>common(number)?onCan(number):undefined],
    [/^(\d*)(\.\d+)$/,(whole,decimals)=>({...point(whole+decimals,'µ','','Decimal number'),value:whole+decimals,decimal:whole+decimals})]
  ];
  function readValue(code){
    for(const [pattern,read] of forms){
      const m=pattern.exec(code);
      if(m) return read(...m.slice(1));
    }
  }
  // Film and ceramic capacitors carry codes such as 2A: a power of ten and a factor. Tantalum chips use one letter.
  const factors={A:1,B:1.25,C:1.6,D:2,E:2.5,F:3.15,V:3.5,G:4,W:4.5,H:5,J:6.3,K:8};
  const tantalum={e:2.5,G:4,J:6.3,A:10,C:16,D:20,E:25,V:35,T:50};
  function capacitor(text){
    let rest=text.trim().replace(',','.').replace(/[uUμ]/g,'µ'), volts, letter='', first=false, value, m;
    // A printed voltage follows a space or a letter. In 474V the V is a letter of its own.
    if(m=/^(.*[\sA-Zµ])(\d+(?:\.\d+)?)\s*(k?)V$/i.exec(rest)){
      rest=m[1].trim();
      volts=m[2]*(m[3]?1000:1);
    }
    if(m=/^([0-3])([A-HJKVW])\s*(\d{3}\s*[A-Z]?)$/i.exec(rest)){
      rest=m[3];
      volts??=tidy(factors[m[2].toUpperCase()]*10**m[1]);
    }
    // Vishay prints the voltage letter of a tantalum chip first: V 104L. The L marks a lead-free part.
    if(m=/^([GJACDEVT])\s*(\d{3})L?$/i.exec(rest)){
      [,letter]=m;
      first=true;
      value=readValue(m[2]);
    }else if(!(value=readValue(rest))){
      value=readValue(rest.slice(0,-1).trim());
      // In 100nF the F is the unit.
      if(!/[pnµ]\s*F$/i.test(rest)) letter=rest.slice(-1);
    }
    if(!value) return [];
    const found=[], add=reading=>found.push({volts,letter:'',...value,...reading});
    if(!letter){
      add({label:'As a code in pF'});
      if(value.number&&common(value.number)) add({...onCan(value.number),label:'On an electrolytic can'});
      if(value.decimal>=1) add({...point(value.decimal,'p','','Decimal number'),label:'On a small ceramic'});
      // Cans show a plain number of microfarads above the voltage, such as 100 16V.
      return value.number&&volts?found.reverse():found;
    }
    // The letter behind three digits is a tolerance, or the voltage of a tantalum chip. Those start at 100 nF.
    const upper=letter.toUpperCase(), tolerance=!first&&letters[upper];
    const rating=value.digits&&value.pF>=1e5&&(first||volts===undefined)&&tantalum[letter==='e'?letter:upper];
    const readings=[tolerance&&{letter:upper,label:'If the letter is a tolerance'},
      rating&&(!tolerance||value.pF>=1e6)&&{volts:rating,chip:true,label:'If the letter is a voltage'}];
    // 10 µF film capacitors with 5 % exist. Nobody makes 10 µF with 0.25 %.
    if(!'JKM'.includes(upper)) readings.reverse();
    readings.filter(Boolean).forEach(add);
    return found;
  }
  // Limits of a capacitance in pF with a tolerance letter.
  function spread(pF,letter){
    const [plus,minus=plus]=letters[letter], small=pF<10&&absolute.includes(letter), unit=small?' pF':'%';
    const limit=x=>tidy(small?pF+x:pF*(1+x/100));
    return {text:plus===minus?'±'+plus+unit:'+'+plus+' −'+minus+unit,low:limit(-minus),high:limit(plus)};
  }
  return {palette,layouts,isBand,colour,steps,meaning,resistance,turn,encode,resistor,capacitor,spread,letters,absolute,factors,tidy};
})();
if(typeof module!=='undefined') module.exports=markings;
