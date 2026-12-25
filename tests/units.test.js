'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const units=require('../units');
const {catalog}=require('../circuits');

test('Plain numbers use the selected unit and accept either decimal separator',()=>{
  assert.deepEqual(units.read('4.7','kΩ'),{value:4.7,unit:'kΩ'});
  assert.deepEqual(units.read(' 0,47 ','kΩ'),{value:0.47,unit:'kΩ'});
  assert.deepEqual(units.read('−3.3','V'),{value:-3.3,unit:'V'});
  assert.deepEqual(units.read('1e3','Hz'),{value:1000,unit:'Hz'});
  assert.deepEqual(units.read('25','°C'),{value:25,unit:'°C'});
});
test('Component markings choose their own unit',()=>{
  for(const [text,unit,value,target] of [
    ['4k7','Ω',4.7,'kΩ'],['4R7','kΩ',4.7,'Ω'],['1M','Ω',1,'MΩ'],['1m','Ω',1,'mΩ'],['100n','µF',100,'nF'],
    ['2u2','nF',2.2,'µF'],['2.2 µF','nF',2.2,'µF'],['10 mA','A',10,'mA'],['5V','mV',5,'V'],['12 kHz','Hz',12,'kHz'],['100 ohms','kΩ',100,'Ω']
  ]) assert.deepEqual(units.read(text,unit),{value,unit:target},text);
});
test('Any unit offered beside an input can follow the number',()=>{
  for(const [text,unit,value,target] of [
    ['47 µH','mH',47,'µH'],['4u7','mH',4.7,'µH'],['10uH','mH',10,'µH'],['2.2 Ah','mAh',2.2,'Ah'],['50 ft','m',50,'ft'],['10 m','mm',10,'m'],
    ['2 oz','µm',2,'oz'],['1.4 mil','µm',1.4,'mil'],['18 AWG','mm²',18,'AWG'],['2,5 mm²','AWG',2.5,'mm²'],['25 °C','°C',25,'°C'],['80%','%',80,'%'],
    ['35 um','oz',35,'µm'],['35 μm','µm',35,'µm'],['2.5mm2','AWG',2.5,'mm²'],['AWG 18','mm²',18,'AWG'],['awg14','AWG',14,'AWG']
  ]) assert.deepEqual(units.read(text,unit),{value,unit:target},text);
});
test('Wire gauges convert to the areas of ASTM B258, including 4/0 and 0000',()=>{
  for(const [text,gauge,area] of [['4/0',-3,'107.2'],['0000',-3,'107.2'],['00',-1,'67.43'],['1/0',0,'53.48'],['0',0,'53.48'],['14',14,'2.081'],['30',30,'0.05093']]){
    const {value,unit}=units.read(text,'AWG');
    assert.deepEqual([value,unit],[gauge,'AWG'],text);
    assert.equal(units.convert(value,unit,'mm²').toPrecision(4),area,text);
  }
  assert.equal(units.read('4/0 AWG','mm²').text,'4/0');
  assert.ok(Number.isNaN(units.read('4/0','mm²').value));
});
test('Ambiguous or mismatched text is rejected',()=>{
  for(const [text,unit] of [['','Ω'],['-','V'],['1e','V'],['4.7k3','Ω'],['4k7k','Ω'],['5A','V'],['3k','%'],['2k','V/ms'],['1 2','Ω'],['3k','mm'],['2.2 A','mAh'],['5/0','AWG']])
    assert.ok(Number.isNaN(units.read(text,unit).value),text+' '+unit);
});
test('Conversion is exact for typed values and scaling keeps the quantity',()=>{
  assert.equal(units.convert(470,'Ω','kΩ'),0.47);
  assert.equal(units.convert(0.1,'µF','nF'),100);
  assert.deepEqual(units.scale(0.47,'kΩ'),[470,'Ω']);
  assert.deepEqual(units.scale(999.996,'Ω',4),[1,'kΩ']);
  assert.deepEqual(units.scale(-0.0049,'V'),[-4.9,'mV']);
  assert.deepEqual(units.scale(0,'kΩ'),[0,'kΩ']);
  assert.deepEqual(units.scale(3,'V/V'),[3,'V/V']);
  assert.deepEqual(units.scale(1600,'mAh'),[1.6,'Ah']);
  // Widths and copper weights stay in the unit people expect.
  assert.deepEqual(units.scale(0.3,'mm'),[0.3,'mm']);
  assert.deepEqual(units.scale(11.8,'mil'),[11.8,'mil']);
  assert.equal(units.convert(1,'oz','µm'),35);
});
test('Every switchable input converts to and from the unit its calculator expects',()=>{
  for(const tool of catalog) for(const [label,value,unit] of tool.fields){
    const choices=units.options(unit);
    assert.ok(choices.includes(unit),tool.id+' '+label);
    for(const choice of choices){
      const back=units.convert(units.convert(value,unit,choice),choice,unit), name=tool.id+' '+label+' '+choice;
      // These units have no finite decimal equivalent, so the last digit may differ.
      if(['in','ft','mil','oz','AWG'].includes(choice)) assert.ok(Math.abs(back-value)<=1e-12*value,name+' '+back);
      else assert.equal(back,value,name);
    }
  }
});
