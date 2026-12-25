'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const markings=require('../markings');
const {match}=require('../series');

// The examples come from these documents. README.md lists them with their addresses.
// TT = TT Electronics TN004, Vishay = 20020 and TL3, Yageo = Chip Resistors Marking, Rohm = 67AN061E, Bourns = CRP0603,
// KEMET = C1003 C0G, AVX = TAJ, Murata = part numbering and KC355, Wikipedia = Electronic color code, Resistor, RKM code, Capacitor.
function near(actual,expected,label){
  assert.ok(Math.abs(actual-expected)<=1e-9*Math.abs(expected),label+': '+actual+' ≠ '+expected);
}
const kindsOf=count=>markings.layouts[count];
function read(text){
  const names=text.split(' '), kinds=kindsOf(names.length);
  return names.map((name,i)=>markings.palette.find(entry=>entry.name.toLowerCase()===name)[kinds[i]]);
}
const resistor=text=>markings.resistor(text)[0]?.ohms;
const capacitor=text=>markings.capacitor(text)[0];

test('Colour bands decode to the published examples and back',()=>{
  for(const [text,ohms,tolerance] of [
    ['yellow violet black red brown',47e3,1],['grey red orange gold',82e3,5],                                     // TT
    ['red violet green gold',2.7e6,5],['green blue black black brown',560,1],['red red orange gold',22e3,5],      // Wikipedia
    ['yellow violet brown gold',470,5],['blue grey black gold',68,5],['red red blue brown brown',2260,1],
    ['red red orange',22e3,undefined],['red red black red brown',22e3,1]
  ]){
    const values=read(text), at=kindsOf(values.length).indexOf('power');
    near(markings.resistance(values),ohms,text);
    assert.equal(values[at+1],tolerance,text);
    assert.deepEqual(markings.encode(ohms,values.length),values.slice(0,at+1),text);
  }
});
test('Colours keep the meaning of IEC 60062:2016 in every position',()=>{
  const table=kind=>Object.fromEntries(markings.palette.filter(entry=>entry[kind]!==undefined).map(entry=>[entry.name,entry[kind]]));
  assert.deepEqual(table('digit'),{Black:0,Brown:1,Red:2,Orange:3,Yellow:4,Green:5,Blue:6,Violet:7,Grey:8,White:9});
  assert.deepEqual(table('power'),{...table('digit'),Gold:-1,Silver:-2,Pink:-3});
  assert.deepEqual(table('tolerance'),{Brown:1,Red:2,Orange:0.05,Yellow:0.02,Green:0.5,Blue:0.25,Violet:0.1,Grey:0.01,Gold:5,Silver:10});
  // Vishay lists brown, red, orange, yellow, blue and violet for the sixth band.
  assert.deepEqual(table('drift'),{Black:250,Brown:100,Red:50,Orange:15,Yellow:25,Green:20,Blue:10,Violet:5,Grey:1});
  // A number stands for one colour only, otherwise a stored band could change its colour.
  for(const kind of kindsOf(6)) for(const x of markings.steps(kind)) assert.equal(markings.palette.filter(entry=>entry[kind]===x).length,1,kind+' '+x);
});
test('Every resistance that bands can show survives the round trip',()=>{
  for(const count of [3,4,5,6]){
    const digits=count>4?3:2;
    for(let number=10**(digits-1);number<10**digits;number++) for(let power=-3;power<=9;power++){
      const values=[...String(number)].map(Number).concat(power,...count>3?[5]:[],...count>5?[100]:[]);
      const ohms=markings.resistance(values);
      assert.deepEqual(markings.encode(ohms,count),values.slice(0,digits+1),count+' bands '+number+' '+power);
    }
  }
  // Values between two steps take the closest one, also across a decade.
  assert.deepEqual(markings.encode(4990,4),[5,0,2]);
  assert.deepEqual(markings.encode(996,4),[1,0,2]);
  assert.deepEqual(markings.encode(0.22,5),[2,2,0,-3]);
  for(const ohms of [0.0004,1e11]) assert.equal(markings.encode(ohms,4),undefined);
});
test('Bands read from the other end only where every colour has a meaning',()=>{
  assert.deepEqual(markings.turn(read('brown black black brown brown')),read('brown brown black black brown'));
  assert.equal(markings.turn(read('yellow violet red gold')),undefined);          // no value starts with gold
  assert.equal(markings.turn(read('black brown red brown')),undefined);           // black is no tolerance
  for(const text of ['brown black black brown brown','red red orange','brown red brown brown brown red']){
    const values=read(text);
    assert.deepEqual(markings.turn(markings.turn(values)),values,text);
  }
});

test('Chip resistor codes decode to the published examples',()=>{
  const examples={
    TT:{'472':4700,'1331':1330,'330':33,'4R7':4.7,'34R8':34.8,'07B':1150},
    Yageo:{'244':240e3,'3160':316,'240':24,'6R8':6.8,'3R3':3.3,'88A':806,'2R2':2.2,'R22':0.22,'1002':10e3,'31R6':31.6,'R020':0.02,'R001':0.001,'0m50':0.0005,'0m20':0.0002,'0':0,
      '10':0.01,'51':0.051,'010':0.01,'051':0.051},
    Vishay:{'10L0':0.01,'91L0':0.091,'R10':0.1,'9R1':9.1,'910':91,'101':100,'102':1e3,'917':910e6,'R976':0.976,'97R6':97.6,'9760':976,'1001':1e3,'9766':976e6},
    Rohm:{'L12':0.12e-3,'1L2':1.2e-3,'12L':12e-3,'R12':0.12,'1R2':1.2,'120':12,'121':120,'122':1200,'125':1.2e6,'129':12e9,
      'L127':0.127e-3,'1L27':1.27e-3,'12L7':12.7e-3,'R127':0.127,'12R7':12.7,'1270':127,'1273':127e3,'1279':127e9,'10R':10,'100R':100,'1K2':1200,'127K':127e3,'1M27':1.27e6,'10M':10e6,'1G0':1e9},
    Wikipedia:{'334':330e3,'222':2200,'473':47e3,'105':1e6,'100':10,'220':22,'R300':0.3,'0R22':0.22,'0R01':0.01,'000':0,'0000':0,'4992':49.9e3,'1000':100,'01C':10e3,'10C':12.4e3,'96C':97.6e3}
  };
  for(const [source,codes] of Object.entries(examples)) for(const [code,ohms] of Object.entries(codes)){
    if(ohms) near(resistor(code),ohms,source+' '+code); else assert.equal(resistor(code),0,source+' '+code);
  }
  assert.equal(resistor(' 4r7 '),4.7);
});
test('EIA-96 follows the table of TT, Yageo and Bourns',()=>{
  const values=[100,102,105,107,110,113,115,118,121,124,127,130,133,137,140,143,147,150,154,158,162,165,169,174,178,182,187,191,196,200,205,210,
    215,221,226,232,237,243,249,255,261,267,274,280,287,294,301,309,316,324,332,340,348,357,365,374,383,392,402,412,422,432,442,453,
    464,475,487,499,511,523,536,549,562,576,590,604,619,634,649,665,681,698,715,732,750,768,787,806,825,845,866,887,909,931,953,976];
  assert.equal(values.length,96);
  // Multipliers of Yageo and Bourns, with the second letters of TT.
  const letters={Y:0.01,X:0.1,A:1,B:10,C:100,D:1e3,E:1e4,F:1e5,S:0.01,H:10};
  values.forEach((value,i)=>{
    const place=String(i+1).padStart(2,'0');
    assert.equal(match(value,'E96').value,value);
    for(const [letter,factor] of Object.entries(letters)) near(resistor(place+letter),value*factor,place+letter);
  });
  for(const code of ['00A','97A','99C','01I','01T']) assert.equal(resistor(code),undefined,code);
});
test('Ambiguous resistor codes list every reading, the likeliest first',()=>{
  const all=code=>markings.resistor(code).map(({ohms,label})=>[ohms,label]);
  assert.deepEqual(all('22R').map(([ohms])=>ohms),[22,16.5,1.65]);
  assert.deepEqual(all('22R').slice(1).map(([,label])=>label),['As EIA-96 code','With R and S swapped']);
  // No decimal number starts with 01. TT reads R as ×0.1, many tables on the web as ×0.01.
  assert.deepEqual(all('01R').map(([ohms])=>ohms),[10,1]);
  assert.deepEqual(all('01S').map(([ohms])=>ohms),[1,10]);
  assert.deepEqual(all('0M50'),[[5e5,'With a capital M'],[0.0005,'With a small m']]);
  assert.deepEqual(all('0m50').map(([ohms])=>ohms),[0.0005,5e5]);
  // K, M and G are units and tolerances. Rohm lists 127K as 127 kΩ. 103 is no standard value, so 103K is 10 kΩ with 10 %.
  assert.deepEqual(all('470K'),[[470e3,'If the letter is a unit'],[47,'If the letter is a tolerance']]);
  assert.deepEqual(all('103K').map(([ohms])=>ohms),[10e3,103e3]);
  assert.deepEqual(all('103J').map(([ohms])=>ohms),[10e3]);
  for(const code of ['472','1002','4R7','10L0','01C','000','010','51']) assert.equal(all(code).length,1,code);
});
test('Unknown resistor codes are rejected and letters give the tolerance',()=>{
  for(const code of ['','4','0100','12345','R','4R7R','ABC','47Ω','4.7','<b>']) assert.equal(resistor(code),undefined,code);
  const tolerance=code=>{ const [{letter,usual}]=markings.resistor(code); return letter?markings.letters[letter][0]:usual; };
  // Yageo: two digits for 5 %, three for 1 % and lower.
  assert.deepEqual(['472','1002','4R7','31R6','01C','103J','1001F','4K7K','R47G'].map(tolerance),[5,1,5,1,1,5,1,10,2]);
  // Its guide names no tolerance for codes in milliohms.
  assert.deepEqual(['010','51'].map(tolerance),[undefined,undefined]);
});

test('Capacitor markings decode to the published examples',()=>{
  const examples={
    KEMET:{'229':2.2,'508':0.5},
    Murata:{R50:0.5,'1R0':1,'100':10,'103':10e3,'225':2.2e6},
    Wikipedia:{'473':47e3,'105':1e6,'4n7':4700,'µ47':0.47e6,'4µ7':4.7e6,'47µ':47e6,'u47':0.47e6},
    'Electronics Notes':{n51:510,'10n':10e3,'475':4.7e6},
    AVX:{'227':220e6,'106':10e6},
    'other spellings':{'100nF':100e3,'0.1 µF':100e3,'0,1uF':100e3,'.047':47e3,'0.01':10e3,'22p':22,'2m2':2.2e9,'2F2':2.2e12,'0.47F':0.47e12,'47':47,'5':5,'4N7':4700}
  };
  for(const [source,codes] of Object.entries(examples)) for(const [code,pF] of Object.entries(codes)) near(capacitor(code)?.pF,pF,source+' '+code);
});
test('Tolerance letters are picofarads below 10 pF and percent above',()=>{
  const spread=code=>{ const {pF,letter}=capacitor(code); return markings.spread(pF,letter); };
  assert.deepEqual(spread('104K'),{text:'±10%',low:9e4,high:11e4});
  assert.deepEqual(spread('229C'),{text:'±0.25 pF',low:1.95,high:2.45});            // KEMET: C = ±0.25 pF
  assert.deepEqual(spread('4R7D'),{text:'±0.5 pF',low:4.2,high:5.2});
  assert.deepEqual(spread('100D'),{text:'±0.5%',low:9.95,high:10.05});              // Murata: ±0.5 pF below 10 pF, ±0.5 % from there
  assert.deepEqual(spread('5J'),{text:'±5%',low:4.75,high:5.25});
  assert.deepEqual(spread('104Z'),{text:'+80 −20%',low:8e4,high:18e4});
  assert.equal(capacitor('4n7F').letter,'F');
  assert.equal(capacitor('10nF').letter,'');                                         // the unit, not ±1 %
});
test('Voltages are printed as a number, as a code or as the letter of a tantalum chip',()=>{
  const volts=code=>capacitor(code)?.volts;
  for(const [code,expected] of Object.entries({'473K 330V':330,'473M 100V':100,'104K100V':100,'102K 1KV':1000,'10n63V':63,'104':undefined})) assert.equal(volts(code),expected,code);
  // Murata: rated voltage in the part number.
  for(const [prefix,expected] of Object.entries({'0E':2.5,'0G':4,'0J':6.3,'1A':10,'1C':16,'1E':25,'1H':50,'1J':63,'1K':80,'2A':100,'2D':200,'2E':250,'2W':450,'2H':500,'2J':630,'3A':1000,'3B':1250,'3D':2000,'3F':3150}))
    assert.deepEqual([volts(prefix+'104K'),capacitor(prefix+'104K').pF],[expected,1e5],prefix);
  // AVX prints the letter behind the capacitance, Vishay in front of it.
  for(const [letter,expected] of Object.entries({e:2.5,G:4,A:10,C:16,D:20,E:25,V:35,T:50})) assert.equal(volts('107'+letter),expected,letter);
  assert.deepEqual([capacitor('227A').pF,volts('227A')],[220e6,10]);
  assert.deepEqual([capacitor('V 104L').pF,volts('V 104L')],[1e5,35]);
  assert.equal(volts('474V'),35);
});
test('Ambiguous capacitor markings list every reading, the likeliest first',()=>{
  const [film,chip,...rest]=markings.capacitor('106J');
  assert.deepEqual([film.letter,film.volts,chip.volts,chip.label,rest.length],['J',undefined,6.3,'If the letter is a voltage',0]);
  assert.equal(markings.capacitor('106J 250V').length,1);
  // Nobody makes 22 µF within 0.25 %.
  assert.deepEqual(markings.capacitor('226C').map(({volts,letter})=>volts||letter),[16,'C']);
  assert.equal(markings.capacitor('104J').length,1);
  // The number on an electrolytic can is in µF. With a voltage next to it that is the likelier reading.
  assert.deepEqual(markings.capacitor('100').map(({pF})=>pF),[10,100e6]);
  assert.deepEqual(markings.capacitor('100 16V').map(({pF,volts})=>[pF,volts]),[[100e6,16],[10,16]]);
  assert.deepEqual(markings.capacitor('2200 25V').map(({pF})=>pF),[2200e6]);
  assert.deepEqual(markings.capacitor('4.7').map(({pF})=>pF),[4.7e6,4.7]);
  for(const code of ['','R','n','000','047','1044','104KK','hello','10412','<b>104','104 K J']) assert.deepEqual(markings.capacitor(code),[],code);
});
