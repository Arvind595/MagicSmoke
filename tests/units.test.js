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
test('Ambiguous or mismatched text is rejected',()=>{
  for(const [text,unit] of [['','Ω'],['-','V'],['1e','V'],['4.7k3','Ω'],['4k7k','Ω'],['5A','V'],['3k','%'],['2k','V/ms'],['1 2','Ω']])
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
});
test('Every switchable input converts to and from the unit its calculator expects',()=>{
  for(const tool of catalog) for(const [label,value,unit] of tool.fields){
    const choices=units.options(unit);
    assert.ok(choices.includes(unit),tool.id+' '+label);
    for(const choice of choices) assert.equal(units.convert(units.convert(value,unit,choice),choice,unit),value,tool.id+' '+label+' '+choice);
  }
});
