'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {match,names}=require('./series');
const {catalog,calculate}=require('./circuits');
function run(id,...inputs) {
  const tool=catalog.find(t=>t.id===id);
  assert.ok(tool,id);
  return calculate(tool,inputs).map(row=>row[1]);
}
function near(actual,expected) {
  assert.ok(Math.abs(actual-expected)<=1e-9*Math.max(1,Math.abs(expected)),actual+' ≠ '+expected);
}

test('Every tool has a unique URL, valid defaults and a usable primary result',()=>{
  assert.equal(new Set(catalog.map(t=>t.id)).size,catalog.length);
  for (const tool of catalog) {
    const rows=calculate(tool,tool.fields.map(f=>f[1]));
    assert.ok(rows.length>0,tool.id);
    assert.ok(rows.every(([label,x,u])=>label && (Number.isFinite(x)||typeof x==='string') && typeof u==='string'),tool.id);
    assert.throws(()=>calculate(tool,[]),RangeError);
  }
});
test('IEC values, direction, ties, adjacent decades and sub-ohm resistors',()=>{
  assert.deepEqual(match(1000,'E12'),{value:1000,below:820,above:1200,error:0});
  assert.equal(match(1050,'E24').value,1000);
  assert.equal(match(4730,'E24','up').value,5100);
  assert.equal(match(4730,'E24','down').value,4700);
  assert.equal(match(0.099,'E3').value,0.1);
  assert.equal(match(9950,'E96').value,10000);
  assert.equal(match(919,'E192').value,920);
  assert.equal(match(0.048,'E6').value,0.047);
  near(match(120,'E3').error,-100/6);
  for (const x of [0,-1,NaN,Infinity]) assert.throws(()=>match(x),RangeError);
});
test('Every standard value per decade is stable and neighbors are reciprocal',()=>{
  for(const name of names){
    for(const start of [0.01,1,1000,1e6]){
      let x=start;
      for(let i=0;i<Number(name.slice(1));i++){
        const m=match(x,name);
        assert.equal(m.value,x);
        assert.equal(m.error,0);
        assert.ok(m.above>x && m.below<x);
        assert.equal(match(m.above,name).below,x);
        assert.equal(match(m.below,name).above,x);
        for (const rule of ['up','down']) assert.equal(match(x,name,rule).value,x);
        x=m.above;
      }
      assert.equal(x,10*start);
    }
  }
});
test('Ohm’s law gives the same circuit for every pair of known values',()=>{
  // 12 V across 240 Ω: 50 mA and 0.6 W.
  const circuit={Voltage:12,Current:50,Resistance:0.24,Power:600};
  const pairs=catalog.filter(t=>t.choice?.of==='ohm');
  assert.equal(new Set(pairs.map(t=>t.choice.label)).size,6);
  for(const tool of pairs){
    const rows=calculate(tool,tool.fields.map(([name])=>circuit[name]));
    assert.deepEqual([...tool.fields,...rows].map(([name])=>name).sort(),Object.keys(circuit).sort(),tool.id);
    for(const [name,value] of rows) near(value,circuit[name]);
  }
  assert.throws(()=>run('ohm',5,0),/must be positive/);
});
test('Series and parallel parts skip empty positions',()=>{
  near(run('r-series',10,4.7,0,2.2,0)[0],16.9);
  near(run('r-parallel',10,10,0,0,0)[0],5);
  near(run('r-parallel',30,60,0,20,0)[0],10);
  near(run('c-parallel',100,47,0,0,3.3)[0],150.3);
  near(run('c-series',100,100,50,0,0)[0],25);
  assert.throws(()=>run('r-parallel',10,0,0,0,0),/R2 must be positive/);
  assert.throws(()=>run('c-series',10,10,-1,0,0),/C3 cannot be negative/);
});
test('Voltage divider output between any two rails',()=>{
  // The first cases come from the divider calculator of MagicSmoke v0.1.
  const [output,current,source,power]=run('divider-out',12,10,4.7,0);
  near(output,12*4.7/14.7);
  near(current,12/14.7);
  near(source,47/14.7);
  near(power,144/14.7);
  const [high,low,through]=run('divider-3',12,10,4.7,2.2,-5);
  assert.deepEqual([high,low].map(x=>x.toFixed(5)),['1.94083','-2.78698']);
  near(through,17/16.9);
  assert.deepEqual(run('divider-3',-12,0,0.02,0,3).slice(0,2),[-12,3]);
  near(run('divider-3',-12,0,0.02,0,3)[2],-750);
  assert.throws(()=>run('divider-out',12,0,0,0),/above zero/);
  assert.throws(()=>run('divider-3',12,0,0,0,0),/above zero/);
  // R2 from the design calculator gives the target output back.
  near(run('divider-out',5,10,run('divider',5,3.3,10)[0],0)[0],3.3);
});
test('Reactance, resonance and RC timing',()=>{
  near(run('xc',50,1000)[0],1e4/Math.PI);          // 1 µF at 50 Hz: 3183 Ω
  near(run('xl',50,1000)[0],100*Math.PI);          // 1 H at 50 Hz: 314.2 Ω
  const [f,q,bandwidth,z]=run('lc',100,10,20);     // 100 µH, 10 nF, 20 Ω
  near(f,1e6/(2*Math.PI));
  near(z,100);
  near(q,5);
  near(bandwidth,f/5);
  near(run('xl',f,0.1)[0],z);
  near(run('xc',f,10)[0],z);
  const [v,i,tau,settled,time]=run('rc',0,10,1,1000,1);   // one time constant
  near(v,10*(1-1/Math.E));
  near(i,10/Math.E);
  near(tau,1);
  near(settled,100*(1-1/Math.E));
  near(run('rc',0,10,1,1000,time)[3],99);
  assert.deepEqual(run('rc',8,0,1,1000,0).slice(0,2),[8,-8]);
  near(run('rc',8,0,1,1000,Math.LN2)[0],4);
});
test('Trace width follows the IPC-2221 curve fit',()=>{
  // I = k ΔT^0.44 A^0.725 with k = 0.048 outside and 0.024 inside, A in mil². Constants, 1.378 mil per oz and range:
  // https://www.advancedpcb.com/en-us/tools/trace-width-calculator/
  const current=(k,rise,mm,um)=>k*rise**0.44*(mm*um/1000/0.0254**2)**0.725;
  for(const [i,rise,um] of [[1,10,35],[10,20,70],[0.5,45,17.5]]){
    const [outer,outerMil,inner,innerMil]=run('trace',i,rise,um,50,25);
    near(current(0.048,rise,outer,um),i);
    near(current(0.024,rise,inner,um),i);
    near(outerMil,outer/0.0254);
    near(innerMil,inner/0.0254);
    near(inner/outer,2**(1/0.725));
  }
  // By hand: 16.30 mil² for 1 A and 10 °C, divided by 1.378 mil.
  assert.equal(run('trace',1,10,35,50,25)[1].toFixed(1),'11.8');
  assert.equal(run('trace',1,10,35,50,25)[3].toFixed(1),'30.8');
  // 1 mm × 1 mm × 1 m of copper at 20 °C has 1/58 Ω.
  const [width,,,,drop]=run('trace',1,10,1000,1000,10);
  near(drop*width,1000/58);
  assert.throws(()=>run('trace',1,10,35,50,-270),/Ambient/);
});
test('Wire voltage drop agrees with the AWG resistance table',()=>{
  // Copper with 58 MS/m at 20 °C. https://en.wikipedia.org/wiki/American_wire_gauge
  const {convert}=require('./units');
  for(const [gauge,area,milliohms] of [[-3,107,0.1608],[10,5.26,3.277],[14,2.08,8.286],[18,0.823,20.95],[24,0.205,84.22],[30,0.0509,338.6]]){
    const size=convert(gauge,'AWG','mm²');
    assert.ok(Math.abs(size/area-1)<0.003,'AWG '+gauge+' '+size);
    const loop=run('wire',1000,1,1,size,1000/58)[3];
    assert.ok(Math.abs(loop*500/milliohms-1)<0.001,'AWG '+gauge+' '+loop);
  }
  // 2 × 10 m × 10 A × 17.5 nΩ·m ÷ 2.5 mm² = 1.4 V.
  const [drop,percent,load,ohms,loss]=run('wire',14,10,10,2.5,17.5);
  near(drop,1.4);
  near(percent,10);
  near(load,12.6);
  near(ohms,0.14);
  near(loss,14);
  assert.throws(()=>run('wire',1,10,10,2.5,17.5),/whole supply/);
});
test('Battery life scales with the usable share',()=>{
  const [hours,days,charge,rate]=run('battery',2400,100,75);
  near(hours,18);
  near(days,0.75);
  near(charge,1800);
  near(rate,1/24);
  assert.throws(()=>run('battery',2400,100,101),/100%/);
});
test('Voltage divider and LED units',()=>{
  near(run('divider',9,3,10)[0],5);
  assert.deepEqual(run('led',5,2,20),[150,60]);
  assert.throws(()=>run('divider',5,5,10));
});
test('Op-amp signs, gain, time conversions and threshold behavior',()=>{
  near(run('inverting',2,10,20)[0],-4);
  near(run('non-inverting',-2,10,20)[0],-6);
  near(run('difference',3,2,10,20,1)[0],3);
  near(run('instrument',1,2,10,10,10,20,0)[0],-6);
  near(run('integrator',1,1,1000,2,5)[0],3);
  near(run('differentiator',-2,100,10)[0],2);
  near(run('tia',100,10,0)[0],-1);
  assert.deepEqual(run('schmitt-inv',-5,5,0,10,10),[2.5,-2.5,5]);
  assert.deepEqual(run('schmitt-non',-5,5,0,10,10),[5,-5,10]);
  near(run('triangle',10,100,10,5)[0],500);
  near(run('bandwidth',10,2,1,1)[1],1e6/(2*Math.PI));
  near(run('log',1,1,1,1,25)[0],-0.02569257912108585*Math.log1p(1e9));
});
test('Filter response at cutoff and instability check',()=>{
  const f=1000/(2*Math.PI);
  for (const id of ['high-pass','low-pass']) near(run(id,10,100,10,10,f)[2],Math.SQRT2);
  near(run('allpass',10,100,f)[0],-90);
  assert.throws(()=>run('sk-low',10,10,1,2));
});
test('Timer design and analysis agree',()=>{
  for (const [id,duty] of [['astable',70],['pwm',23]]) {
    const [a,b]=run('design-'+id,1234,duty,47);
    const [frequency,percent]=run(id,a,b,47);
    near(frequency,1234);
    near(percent,duty);
  }
  const [r]=run('design-mono',10,100);
  near(run('mono',r,100)[0],10);
  near(run('design-cap',10,r)[0],100);
  near(run('vco',9,6,10,47,100)[0],run('astable',10,47,100)[0]);
  assert.equal(run('bistable',9,5,4)[0],'Hold');
  assert.throws(()=>run('design-astable',100,50,10));
  assert.throws(()=>run('control-pulse',5,6,1,1,100));
});
test('Regulator design, dropout and thermal limits',()=>{
  for(const n of [317,337]){
    const [r]=run('design-'+n,9,240,1.25,50);
    near(run('lm'+n,240,r,1.25,50)[0],n===317?9:-9);
  }
  assert.equal(run('79xx',12,5,100,5,2)[0],-5);
  assert.equal(run('78xx',6,5,100,5,2)[0],'Insufficient input');
  near(run('thermal',12,5,100,5,25,65,125)[0],74.4);
  near(run('source',25,1.25,0,2,2)[0],50);
  near(run('tl431',5,2.5,10,0)[0],10);
  assert.throws(()=>run('sink',25,25,125,4,1));
});
test('Design estimates reflect the suggested standard components',()=>{
  const {realized}=require('./circuits');
  near(realized.led([5,2,10],[330])[0][1],3000/330);
  near(realized['design-317']([5,240,1.25,50],[720])[0][1],5.036);
  near(realized['design-astable']([1,60,100],[10,47])[0][1],run('astable',10,47,100)[0]);
  for(const [id,estimate] of Object.entries(realized)){
    const inputs=catalog.find(t=>t.id===id).fields.map(f=>f[1]);
    const rows=estimate(inputs,run(id,...inputs));
    assert.ok(rows.every(([,x])=>Number.isFinite(x)),id);
  }
});

const schematic=require('./schematics');
function diagram(tool,values){
  const options={fmt:n=>String(+n.toPrecision(6)),series:'E24'};
  if(tool.id==='series') options.standard=match(values[0],'E24').value+' Ω';
  return schematic(tool,values,calculate(tool,values),options);
}
test('All calculator diagrams render and respond to each input',()=>{
  for(const tool of catalog){
    const defaults=tool.fields.map(f=>f[1]);
    const original=diagram(tool,defaults);
    assert.match(original.svg,/<svg .*viewBox=/,tool.id);
    assert.match(original.svg,/<path /,tool.id);
    assert.doesNotMatch(JSON.stringify(original),/NaN|Infinity|undefined/,tool.id);
    for(const [index,[label]] of tool.fields.entries()){
      const next=defaults.slice();
      next[index]=next[index]===0 ? 0.1 : next[index]*1.05;
      if(tool.id==='divider555' && index===1) next[index]=4;
      const changed=diagram(tool,next);
      assert.notDeepEqual(changed,original,tool.id+' '+label);
    }
  }
});
test('Every input is linked to its value in the diagram, or listed as a parameter',()=>{
  const format=(x,u)=>typeof x==='number'?'<'+x+' '+u+'>':x;
  for(const tool of catalog){
    const values=tool.fields.map(f=>f[1]);
    const {svg,extra,caption}=schematic(tool,values,calculate(tool,values),{fmt:String,format,standard:'',series:'E24'});
    const linked=new Set([...svg.matchAll(/data-input="(\d+)"/g)].map(m=>Number(m[1])).concat(extra.map(([,,i])=>i)));
    // Optional parts appear once they have a value.
    const expected=values.map((_,i)=>i).filter(i=>values[i]||tool.fields[i][3]!=='optional');
    assert.deepEqual([...linked].sort((a,b)=>a-b),expected,tool.id);
    assert.doesNotMatch(svg+JSON.stringify(extra)+caption,/[\ue000-\uf8ff]/,tool.id);
  }
});
test('Validation names the input that needs attention',()=>{
  const tool=catalog.find(t=>t.id==='divider');
  for(const [inputs,field] of [[[NaN,1,1],0],[[5,-1,1],1],[[5,1,0],2],[[5,6,1],undefined]])
    assert.throws(()=>calculate(tool,inputs),error=>error instanceof RangeError&&error.field===field);
});
test('Design diagrams label calculated components and preserve polarities',()=>{
  const render=(id,...v)=>diagram(catalog.find(t=>t.id===id),v).svg;
  assert.match(render('design-inv',4,10),/>40 kΩ</);
  assert.match(render('design-non',4,10),/>30 kΩ</);
  assert.match(render('design-mono',10,100),/>91.0239 kΩ</);
  assert.match(render('design-cap',10,100),/>91.0239 nF</);
  assert.match(render('design-337',5,240,1.25,50),/>-5 V</);
  assert.match(render('design-317',5,240,1.25,50),/>713.154 Ω</);
  assert.match(render('79xx',12,5,100,5,2),/>−12 V</);
  assert.match(render('sink',3,25,125,4,1),/>25 °C</);
});

test('All display and inline equations compile as strict LaTeX',()=>{
  const katex=require('./vendor/katex/katex.min.js');
  for(const tool of catalog){
    const {caption}=diagram(tool,tool.fields.map(f=>f[1]));
    const inline=[...([tool.note,caption].join(' ')).matchAll(/\$([^$]+)\$/g)].map(m=>m[1]);
    assert.ok(Array.isArray(tool.formula)&&tool.formula.length,tool.id);
    for(const tex of [...tool.formula,...inline]){
      const markup=katex.renderToString(tex,{strict:'error'});
      assert.match(markup,/<math /,tool.id);
    }
  }
});

const exportEquations=require('./exports');
test('Every formula offers symbolic LaTeX, substituted LaTeX and Excel',()=>{
  const katex=require('./vendor/katex/katex.min.js');
  for(const tool of catalog){
    const values=tool.fields.map(f=>f[1]);
    const entries=exportEquations(tool,values,4700);
    assert.equal(entries.length,tool.id.startsWith('schmitt-')?2:tool.formula.length);
    for(const {symbolic,numeric,excel} of entries){
      for(const tex of [symbolic,numeric]) katex.renderToString(tex,{strict:'error'});
      assert.ok(excel.startsWith('='),tool.id);
      assert.doesNotMatch(excel.replace(/"[^"]*"/g,''),/[a-z]|NaN|Infinity/);
    }
    assert.ok(exportEquations(tool,null).every(e=>e.symbolic&&!e.excel&&!e.numeric));
  }
});
test('Copied formulas reflect signs, unit conversions and preferred parts',()=>{
  const copy=(id,v,r)=>exportEquations(catalog.find(t=>t.id===id),v,r);
  assert.equal(copy('series',[4730],4700)[0].excel,'=(4700-4730)/4730*100');
  assert.equal(copy('inverting',[-2,10,47])[1].excel,'=-47/10*(-2)');
  assert.equal(copy('mono',[100,10])[0].excel,'=100*10*LN(3)/1000');
  assert.equal(copy('schmitt-inv',[-12,12,0,10,47])[1].excel,'=0+((-12)-0)*10/(47+10)');
  assert.match(copy('series',[1e-7],1e-7)[0].numeric,/\\times 10/);
});

const calculatorBook=require('./workbook');
test('Excel exports keep input cells editable and use formulas for every result',async()=>{
  for(const tool of catalog){
    const values=tool.fields.map(f=>f[1]);
    const book=calculatorBook.build(tool,values);
    const sheet=book.getWorksheet('Calculator');
    values.forEach((n,i)=>assert.equal(sheet.getCell('B'+(5+i)).value,n));
    const count=tool.id==='series'?4:calculate(tool,values).length;
    for(let i=0;i<count;i++){
      const cell=sheet.getCell('B'+(14+i));
      assert.match(cell.formula,/B5/,tool.id);
      assert.doesNotMatch(cell.formula,/undefined|@\d/);
    }
    assert.ok((await book.xlsx.writeBuffer()).length>1000);
  }
});
// Evaluates the part of the Excel formula language that the exports use. Unary minus binds before ^ as in Excel.
// cell returns the value of a row in column B.
function excel(formula,cell=()=>undefined){
  const tokens=formula.match(/"[^"]*"|\d+(?:\.\d+)?(?:E[+-]?\d+)?|[A-Z]\d+(?::[A-Z]\d+)?(?!\()|[A-Z][A-Z\d]*|[<>]=|<>|[^\s]/g);
  const functions={PI:()=>Math.PI,SQRT:Math.sqrt,LN:Math.log,LOG10:Math.log10,EXP:Math.exp,ATAN:Math.atan,ABS:Math.abs,INT:Math.floor,
    IF:(test,yes,no)=>test?yes:no,AND:(...list)=>list.every(Boolean),OR:(...list)=>list.some(Boolean),ISNUMBER:Number.isFinite,
    COUNT:list=>list.filter(Number.isFinite).length,IFERROR:(x,other)=>typeof x!=='number'||Number.isFinite(x)?x:other};
  const levels=[{'=':(a,b)=>a===b,'<>':(a,b)=>a!==b,'<':(a,b)=>a<b,'>':(a,b)=>a>b,'<=':(a,b)=>a<=b,'>=':(a,b)=>a>=b},
    {'+':(a,b)=>a+b,'-':(a,b)=>a-b},{'*':(a,b)=>a*b,'/':(a,b)=>a/b},{'^':(a,b)=>a**b}];
  let at=0;
  function value(level=0){
    if(level===levels.length) return single();
    let left=value(level+1);
    while(Object.hasOwn(levels[level],tokens[at])) left=levels[level][tokens[at++]](left,value(level+1));
    return left;
  }
  function single(){
    const token=tokens[at++];
    if(token==='-') return -single();
    if(token==='('){ const inner=value(); at++; return inner; }
    if(token.startsWith('"')) return token.slice(1,-1);
    if(/^\d/.test(token)) return Number(token);
    if(Object.hasOwn(functions,token)){
      const list=[];
      for(at++;tokens[at]!==')';) { list.push(value()); if(tokens[at]===',') at++; }
      at++;
      return functions[token](...list);
    }
    const [from,to]=token.split(':').map(name=>Number(name.slice(1)));
    assert.match(token,/^B\d+(:B\d+)?$/,'Unknown name in '+formula);
    return to?Array.from({length:to-from+1},(_,i)=>cell(from+i)):cell(from)??0;
  }
  const result=value();
  assert.equal(at,tokens.length,'Trailing text in '+formula);
  return result;
}
// Recalculates a workbook with other inputs. Results may refer to each other in any order.
function recalculate(sheet,values){
  const cell=row=>row<14?values[row-5]:excel(sheet.getCell('B'+row).formula,cell);
  const results=[];
  for(let row=14;sheet.getCell('B'+row).formula;row++) results.push(cell(row));
  return results;
}
function same(actual,expected,label){
  if(typeof expected==='string') assert.equal(actual,expected,label);
  else assert.ok(Math.abs(actual-expected)<=1e-9*Math.max(1e-6,Math.abs(expected)),label+': '+actual+' ≠ '+expected);
}
test('Workbook formulas recalculate to the displayed results and reject invalid inputs',()=>{
  assert.equal(excel('-2^2+IF(1>=2,1,3)*(4-1)'),13);
  for(const tool of catalog.filter(t=>t.id!=='series')){
    const defaults=tool.fields.map(f=>f[1]);
    const sheet=calculatorBook.build(tool,defaults).getWorksheet('Calculator');
    // The defaults, then every input changed on its own. Optional parts are fitted this way.
    for(const changed of [-1,...tool.fields.keys()]){
      const values=defaults.map((x,i)=>i!==changed?x:tool.fields[i][3]==='whole'?x+1:x===0?0.7:x*1.03);
      const results=recalculate(sheet,values), rows=calculate(tool,values);
      assert.equal(results.length,rows.length,tool.id);
      rows.forEach(([label,x],i)=>same(results[i],x,tool.id+' '+label+' '+values));
    }
    const required=tool.fields.findIndex(([,,,kind])=>kind===undefined||kind==='whole');
    for(const broken of [undefined,'text',0]) if(required>=0)
      assert.ok(recalculate(sheet,defaults.with(required,broken)).every(x=>x==='Check inputs'),tool.id+' accepts '+broken);
  }
});
test('Workbook limits match the calculators and optional cells may be cleared',()=>{
  const book=(id,values)=>{
    const tool=catalog.find(t=>t.id===id), sheet=calculatorBook.build(tool,tool.fields.map(f=>f[1])).getWorksheet('Calculator');
    return recalculate(sheet,values)[0];
  };
  same(book('r-parallel',[10,10,undefined,5,undefined]),2.5,'cleared cells');
  same(book('c-parallel',[100,47,undefined,undefined,undefined]),147,'cleared cells');
  for(const [id,values] of [['divider-out',[12,0,0,0]],['divider-3',[12,0,0,0,0]],['wire',[1,10,10,2.5,17.5]],['battery',[2400,100,101]],
    ['trace',[1,10,35,50,-270]],['r-series',[10,10,-1,0,0]]]){
    assert.equal(book(id,values),'Check inputs',id);
    assert.throws(()=>run(id,...values),RangeError,id);
  }
});
test('Copied Excel formulas of the everyday calculators return the displayed results',()=>{
  const everyday=catalog.filter(t=>t.choice||/^([rc]-|divider-|xc|xl|lc|rc|trace|wire|battery)/.test(t.id));
  assert.equal(everyday.length,19);
  for(const tool of everyday){
    const values=tool.fields.map(([,x],i)=>x===0&&i===3?0:x*1.07), rows=calculate(tool,values);
    for(const {excel:code,unit} of exportEquations(tool,values)){
      const answer=excel(code.slice(1));
      assert.ok(rows.some(([,x,u])=>u===unit&&Math.abs(x-answer)<=1e-9*Math.abs(x)),tool.id+' '+code+' = '+answer);
    }
  }
});
test('Excel finder keeps the selected series and rounding rule',()=>{
  const book=calculatorBook.build(catalog.find(t=>t.id==='series'),[4730],{series:'E12',rule:'up'});
  assert.equal(book.getWorksheet('Calculator').getCell('B14').result,5600);
  assert.equal(book.getWorksheet('Preferred').rowCount,15);
});
