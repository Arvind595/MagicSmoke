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
    assert.deepEqual([...linked].sort((a,b)=>a-b),values.map((_,i)=>i),tool.id);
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
test('Excel finder keeps the selected series and rounding rule',()=>{
  const book=calculatorBook.build(catalog.find(t=>t.id==='series'),[4730],{series:'E12',rule:'up'});
  assert.equal(book.getWorksheet('Calculator').getCell('B14').result,5600);
  assert.equal(book.getWorksheet('Preferred').rowCount,15);
});
