'use strict';

const circuits = (() => {
  const codes = typeof module==='undefined' ? markings : require('./markings');
  const catalog = [];
  let group = 'Resistors';
  // A field is [label, default, unit, kind]. Without a kind it must be positive. 'zero' also allows zero, 'signed'
  // any number, 'whole' steps by one, and 'optional' may stay empty. A result is [label, value, unit, kind, digits].
  // digits asks for more significant digits than the user has chosen, where fewer would hide the result.
  // The kind 'effective' marks a resistance that is not a component, so it gets no preferred value.
  // A colour band has the kind 'digit', 'power', 'tolerance' or 'drift' and holds the number its colour stands for.
  // The kind 'code' holds text as it is printed on a part, followed by examples.
  // Tools with a choice share the tile of the tool named in choice.of. The page offers them as alternatives.
  function add(id, title, note, fields, formula, solve, choice) {
    // Decoders show a component instead of a circuit.
    const component=fields[0][3]==='code'||choice?.of==='colour';
    catalog.push({group,id,title,note,fields,formula,solve,choice,component});
  }
  function check(condition,message) {
    if (!condition) throw RangeError(message);
  }
  const r = (label='Resistance',v=10) => [label,v,'kΩ'];
  const c = (label='Capacitance',v=10) => [label,v,'nF'];
  const voltage = (label='Input voltage',v=1) => [label,v,'V','signed'];
  const freq = ['Frequency',1000,'Hz'];
  const tau = 2*Math.PI;
  const rc = (k,n) => k*n*1e-6;
  const gain = (a,x,ref=0) => [['Output voltage',x*a+ref,'V'],['Voltage gain',a,'V/V'],
    ['Gain magnitude',20*Math.log10(Math.abs(a)),'dB']];
  // Every pair of known values is a calculator of its own. V, mA, kΩ and mW need no scale factors.
  const law={V:['Voltage',5,'V'],I:['Current',5,'mA'],R:r('Resistance',1),P:['Power',25,'mW']};
  for (const [known,formula,solve] of [
    ['VR',[String.raw`I=\frac{V}{R}`, String.raw`P=\frac{V^2}{R}`],(v,a)=>[v/a,v*v/a]],
    ['VI',[String.raw`R=\frac{V}{I}`, 'P=VI'],(v,i)=>[v/i,v*i]],
    ['IR',['V=IR', 'P=I^2R'],(i,a)=>[i*a,i*i*a]],
    ['PV',[String.raw`I=\frac{P}{V}`, String.raw`R=\frac{V^2}{P}`],(p,v)=>[p/v,v*v/p]],
    ['PI',[String.raw`V=\frac{P}{I}`, String.raw`R=\frac{P}{I^2}`],(p,i)=>[p/i,p/i/i]],
    ['PR',[String.raw`V=\sqrt{PR}`, String.raw`I=\sqrt{\frac{P}{R}}`],(p,a)=>[Math.sqrt(p*a),Math.sqrt(p/a)]]
  ]) {
    const [first,second]=known, found=[...'VIRP'].filter(q=>!known.includes(q));
    add(known==='VR'?'ohm':'ohm-'+known.toLowerCase(),'Ohm’s law and power',
      'Any two of voltage, current, resistance and power give the other two. Use RMS values for AC in a resistive load.',
      [law[first],law[second]],formula,
      (x,y)=>solve(x,y).map((value,i)=>[law[found[i]][0],value,law[found[i]][2]]),
      {of:'ohm',name:'Known values',label:law[first][0]+' and '+law[second][0].toLowerCase()});
  }
  add('series','Standard resistor finder','Find a preferred resistor and compare the adjacent standard values.',
    [['Target resistance',4730,'Ω']], [String.raw`\mathrm{Error}=\frac{R_{\mathrm{std}}-R_{\mathrm{target}}}{R_{\mathrm{target}}}\times100\%`],
    x=>[['Target resistance',x,'Ω']]);
  // Every number of bands is a calculator of its own. part and fill carry the resistor over when the choice changes.
  const bandNames=['1st digit','2nd digit','3rd digit'], number={2:'10\\,d_1+d_2',3:'100\\,d_1+10\\,d_2+d_3'};
  const bandFormula=digits=>'R=('+number[digits]+')\\times10^{m}', ohmic=(label,x,digits)=>[label,x,'Ω','effective',digits];
  for(const [count,example] of [[3,[4,7,2]],[4,[4,7,2,5]],[5,[4,7,0,1,1]],[6,[4,7,0,1,1,100]]]) {
    const kinds=codes.layouts[count], digits=kinds.indexOf('power');
    add(count===4?'colour':'colour-'+count,'Resistor colour code',
      'Choose a colour for each band. Hold the resistor with the wider band or the wider gap on the right.',
      kinds.map((kind,i)=>[{power:'Multiplier',tolerance:'Tolerance',drift:'Drift'}[kind]||bandNames[i],example[i],'',kind]),
      [bandFormula(digits), String.raw`\Delta R=\frac{t}{100}R`],(...values)=>{
        const ohms=codes.resistance(values), turned=codes.turn(values), [tolerance=20,drift]=values.slice(digits+1);
        // Enough digits to tell a limit from the value, so ±0.01% of 10 kΩ gives 10.001 kΩ.
        const precision=1+Math.ceil(2-Math.log10(tolerance));
        const limit=(label,sign)=>ohmic(label,codes.tidy(ohms*(1+sign*tolerance/100)),precision);
        return [ohmic('Resistance',ohms),['Tolerance','±'+tolerance+'%',''],
          limit('Minimum',-1),limit('Maximum',1),
          ...drift?[['Temperature coefficient','±'+drift+' ppm/K','']]:[],
          turned?ohmic('From the other end',codes.resistance(turned)):['From the other end','not possible','']];
      },{of:'colour',name:'Bands',label:count+' bands',
        part:values=>({ohms:codes.resistance(values),rest:values.slice(digits+1)}),
        fill({ohms,rest}){
          const values=[...codes.encode(ohms,count)||[],...example.slice(digits+1).map((x,i)=>rest[i]??x)];
          // Three digits do not fit on two bands. The tool then keeps its own colours.
          return values.length===count&&codes.resistance(values)===ohms?values:undefined;
        }});
  }
  add('colour-value','Resistor colour code','Colours of the closest resistors with four bands and 5% or five bands and 1%.',
    [r('Resistance',4.7)],[bandFormula(2),bandFormula(3)],value=>[[4,5],[5,1]].flatMap(([count,tolerance])=>{
      const bands=codes.encode(1000*value,count);
      check(bands,'Bands cover 1 mΩ to 99 GΩ.');
      bands.push(tolerance);
      const names=bands.map((x,i)=>codes.colour(codes.layouts[count][i],x).name).join(', ');
      return [ohmic('With '+count+' bands',codes.resistance(bands)),[count+'-band colours',names[0]+names.slice(1).toLowerCase(),'']];
    }),{of:'colour',name:'Bands',label:'Value to bands',part:([value])=>({ohms:codes.tidy(value*1000),rest:[]}),fill:({ohms})=>[codes.tidy(ohms/1000)]});
  // Codes that can be read in more than one way list every reading. The first one is the likeliest.
  const unknown=message=>Object.assign(RangeError('Not a known marking. '+message),{field:0,brief:'Not a known marking.'});
  const others=rows=>rows.length?rows:[['Other reading','none','']];
  add('smd','SMD resistor code','Type the marking on a chip resistor: 2 to 4 digits, R or L as decimal point, or EIA-96.',
    [['Marking','472','','code',['472','1002','4R7','10L0','01C','22R']]],
    [String.raw`R=D\times10^{m}`, String.raw`R=\frac{D}{10^{k}}`, String.raw`R=\left\lfloor10^{2+\frac{n-1}{96}}\right\rceil\times10^{m}`],text=>{
      const [first,...more]=codes.resistor(text);
      if(!first) throw unknown('Use 3 or 4 digits such as 472, a decimal point such as 4R7 or 10L0, or EIA-96 such as 01C.');
      const {ohms,how,letter,usual}=first;
      return [ohmic('Resistance',ohms),['Read as',how,''],
        ...letter?[['Tolerance','±'+codes.letters[letter][0]+'%','']]:usual?[['Usual tolerance','±'+usual+'%','']]:[],
        ...others(more.map(({label,ohms})=>ohmic(label,ohms)))];
    });
  // Two to five parts. Series resistors and parallel capacitors add up, the others add as reciprocals.
  function combine(id,title,note,[symbol,name,unit,first,second],adds) {
    const [one,two,last]=['1','2','n'].map(i=>adds?symbol+'_'+i:String.raw`\frac{1}{${symbol}_${i}}`);
    const total=one+'+'+two+String.raw`+\cdots+`+last;
    add(id,title,note+' Leave unused positions empty.',
      [1,2,3,4,5].map(i=>i>2?[symbol+i,0,unit,'optional']:[symbol+i,i===1?first:second,unit]),
      [symbol+String.raw`_{\mathrm{total}}=`+(adds?total:String.raw`\frac{1}{${total}}`)],(...parts)=>{
        const sum=parts.reduce((x,part)=>x+(adds?part:part&&1/part),0);
        return [['Total '+name,adds?sum:1/sum,unit]];
      });
  }
  const resistors=['R','resistance','kΩ',10,22];
  combine('r-series','Resistors in series','The same current flows through every resistor.',resistors,true);
  combine('r-parallel','Resistors in parallel','Every resistor sees the same voltage.',resistors,false);
  // Weighting both rails keeps the output exactly on a rail when a zero-ohm link connects them.
  const tap=(high,low,above,below)=>high*(below/(above+below))+low*(above/(above+below));
  const upper=voltage('Upper rail',12),lower=voltage('Lower rail',0),link=(label,v)=>[label,v,'kΩ','zero'];
  add('divider-out','Voltage divider output','Output of two resistors between any two rails without a load. Compare a load with the output resistance.',
    [upper,link('Upper R1',10),link('Lower R2',4.7),lower],
    [String.raw`V_{\mathrm{out}}=V_L+(V_H-V_L)\frac{R_2}{R_1+R_2}`, String.raw`R_{\mathrm{out}}=\frac{R_1R_2}{R_1+R_2}`],(h,a,b,l)=>{
      check(a+b>0,'At least one resistor must be above zero.');
      return [['Output voltage',tap(h,l,a,b),'V'],['Divider current',(h-l)/(a+b),'mA'],
        ['Output resistance',a*b/(a+b),'kΩ','effective'],['Total power',(h-l)**2/(a+b),'mW']];
    });
  add('divider','Voltage divider','Unloaded divider with R1 from supply to output and R2 to ground.',
    [['Supply',5,'V'],['Target output',3.3,'V'],r('Upper R1')],
    [String.raw`R_2=R_1\frac{V_{\mathrm{out}}}{V_{\mathrm{in}}-V_{\mathrm{out}}}`],(v,o,a)=>{
      check(o<v,'Output must be below the supply.');
      return [['Lower R2',a*o/(v-o),'kΩ'],['Divider current',(v-o)/a,'mA']];
    });
  add('divider-3','Three-resistor divider','Two taps between any two rails, for example the limits of a window comparator.',
    [upper,link('Upper R1',10),link('Middle R2',4.7),link('Lower R3',2.2),lower],
    [String.raw`V_1=V_L+(V_H-V_L)\frac{R_2+R_3}{R_1+R_2+R_3}`, String.raw`V_2=V_L+(V_H-V_L)\frac{R_3}{R_1+R_2+R_3}`],(h,a,b,c,l)=>{
      const total=a+b+c;
      check(total>0,'At least one resistor must be above zero.');
      return [['Upper tap',tap(h,l,a,b+c),'V'],['Lower tap',tap(h,l,a+b,c),'V'],
        ['Divider current',(h-l)/total,'mA'],['Total power',(h-l)**2/total,'mW']];
    });
  add('led','LED current limiter','Choose a value at or above the target to limit current. Allow for LED voltage variation.',
    [['Supply',5,'V'],['LED forward voltage',2,'V'],['LED current',10,'mA']],
    [String.raw`R=\frac{V_s-V_f}{I}`],(v,f,i)=>{
      check(v>f,'Supply must exceed forward voltage.');
      return [['Series resistor',1000*(v-f)/i,'Ω'],['Resistor power',(v-f)*i,'mW']];
    });

  group = 'Capacitors & inductors';
  const shown=x=>String(Number(x.toPrecision(12)));
  // The same capacitance in the other units that are in use for its size.
  const same=pF=>pF<1000?shown(pF/1000)+' nF':pF<1e6?shown(pF)+' pF = '+shown(pF/1e6)+' µF':pF<1e9?shown(pF/1000)+' nF':shown(pF/1e6)+' µF';
  add('cap-code','Capacitor marking','Type the marking on a capacitor, such as 104K, 4n7 or .047, with the voltage if it is printed.',
    [['Marking','104K','','code',['104K','4n7','229C','2A104J','106J']]],
    [String.raw`C=D\times10^{m}`, String.raw`C=\frac{D}{10^{k}}`],text=>{
      const [first,...more]=codes.capacitor(text);
      if(!first) throw unknown('Use 3 digits such as 104, a letter such as 4n7 or a number such as .047, then a tolerance letter or voltage.');
      const {pF,how,letter,volts}=first, spread=letter&&codes.spread(pF,letter);
      return [['Capacitance',pF/1000,'nF'],['Same value',same(pF),''],['Read as',how,''],
        ...spread?[['Tolerance',spread.text,''],['Minimum',spread.low/1000,'nF'],['Maximum',spread.high/1000,'nF']]:[],
        ...volts?[['Rated voltage',volts,'V']]:[],
        ...others(more.map(({label,chip,letter,volts,pF})=>
          chip?[label,volts,'V']:letter?[label,codes.spread(pF,letter).text,'']:[label,pF/1000,'nF']))];
    });
  const capacitors=['C','capacitance','nF',100,220];
  combine('c-series','Capacitors in series','The smallest capacitor sees the highest voltage.',capacitors,false);
  combine('c-parallel','Capacitors in parallel','Every capacitor sees the same voltage.',capacitors,true);
  add('xc','Capacitive reactance','Opposition of an ideal capacitor to a sine wave. It falls as the frequency rises.',
    [freq,c('Capacitance',100)],[String.raw`X_C=\frac{1}{2\pi fC}`],(h,n)=>[['Reactance',1e9/(tau*h*n),'Ω','effective']]);
  add('xl','Inductive reactance','Opposition of an ideal inductor to a sine wave. It rises with the frequency.',
    [freq,['Inductance',10,'mH']],[String.raw`X_L=2\pi fL`],(h,l)=>[['Reactance',tau*h*l/1000,'Ω','effective']]);
  add('lc','LC resonance','Series resonant circuit. The series resistance includes the winding and sets the quality factor.',
    [['Inductance',10,'µH'],c('Capacitance',100),['Series resistance',1,'Ω','effective']],
    [String.raw`f_0=\frac{1}{2\pi\sqrt{LC}}`, String.raw`Q=\frac{1}{R}\sqrt{\frac{L}{C}}`, String.raw`\mathrm{BW}=\frac{R}{2\pi L}`],(l,n,a)=>{
      const z=Math.sqrt(1000*l/n);
      return [['Resonant frequency',1e6/(tau*Math.sqrt(l*n/1000)),'Hz'],['Quality factor',z/a,''],
        ['Bandwidth',1e6*a/(tau*l),'Hz'],['Characteristic impedance',z,'Ω','effective']];
    });
  add('rc','RC charge and discharge','Charging starts at 0 V and ends at the supply. To discharge, start at the charged voltage and end at 0 V.',
    [voltage('Start voltage',0),voltage('Final voltage',5),r(),c('Capacitance',100),['Elapsed time',1,'ms','zero']],
    [String.raw`V_C=V_{\mathrm{final}}+(V_{\mathrm{start}}-V_{\mathrm{final}})\,e^{-t/(RC)}`, String.raw`\tau=RC`],(s,f,a,n,t)=>{
      const constant=1000*rc(a,n), left=Math.exp(-t/constant);
      return [['Capacitor voltage',f+(s-f)*left,'V'],['Capacitor current',(f-s)*left/a,'mA'],
        ['Time constant',constant,'ms'],['Settled',-100*Math.expm1(-t/constant),'%'],['Time to 99%',constant*Math.log(100),'ms']];
    });

  group = 'Wiring & batteries';
  // IPC-2221 fits its charts with an area in mil². Copper has 58 MS/m at 20 °C and gains 0.393% resistance per °C.
  add('trace','PCB trace width','IPC-2221 curve fit, valid up to 35 A, 10 mm width and 10 to 100 °C rise. Extrapolated beyond that.',
    [['Current',1,'A'],['Temperature rise',10,'°C'],['Copper thickness',35,'µm'],['Trace length',50,'mm'],['Ambient',25,'°C','signed']],
    [String.raw`W_{\mathrm{outer}}=\frac{1}{t}\left(\frac{I}{0.048\,\Delta T^{0.44}}\right)^{1/0.725}\;\text{in mil}`,
      String.raw`W_{\mathrm{inner}}=\frac{1}{t}\left(\frac{I}{0.024\,\Delta T^{0.44}}\right)^{1/0.725}\;\text{in mil}`,
      String.raw`V_{\mathrm{outer}}=\frac{\rho LI}{W_{\mathrm{outer}}\,t}\left(1+0.00393\,(T_a+\Delta T-20)\right)`],(i,d,t,l,a)=>{
      const warm=1+0.00393*(a+d-20);
      check(warm>0,'Ambient is too low for the copper model.');
      const width=k=>(i/(k*d**0.44))**(1/0.725)*0.0254**2/(t/1000);
      const drop=w=>1000*i*warm*l/(58000*w*t/1000);
      const outer=width(0.048), inner=width(0.024);
      return [['Outer layer width',outer,'mm'],['Outer layer width',outer/0.0254,'mil'],
        ['Inner layer width',inner,'mm'],['Inner layer width',inner/0.0254,'mil'],
        ['Outer layer drop',drop(outer),'mV'],['Inner layer drop',drop(inner),'mV']];
    });
  add('wire','Wire voltage drop','Direct current out and back through two conductors. Copper has 17.24 nΩ·m at 20 °C, aluminium about 28.',
    [['Supply voltage',12,'V'],['Load current',5,'A'],['One-way length',5,'m'],['Conductor size',1.5,'mm²'],['Resistivity',17.24,'nΩ·m']],
    [String.raw`V_{\mathrm{drop}}=\frac{2\rho LI}{A}`, String.raw`P=V_{\mathrm{drop}}I`],(v,i,l,a,p)=>{
      const ohms=2*p*l/a/1000, drop=i*ohms;
      check(drop<v,'The wire would drop the whole supply. Use a thicker or shorter one.');
      return [['Voltage drop',drop,'V'],['Relative drop',100*drop/v,'%'],['Voltage at the load',v-drop,'V'],
        ['Wire resistance',ohms,'Ω','effective'],['Power loss',i*drop,'W']];
    });
  add('battery','Battery life','Runtime at a steady average current. The usable share covers cut-off voltage, ageing and cold.',
    [['Battery capacity',2000,'mAh'],['Average current',50,'mA'],['Usable share',80,'%']],
    [String.raw`t=\frac{Q\,\eta}{I}`],(q,i,u)=>{
      check(u<=100,'The usable share cannot exceed 100%.');
      const hours=q*u/100/i;
      return [['Runtime',hours,'h'],['Runtime',hours/24,'days'],['Usable charge',q*u/100,'mAh'],['Discharge rate',i/q,'C']];
    });

  group = 'Op-amps';
  const rin = r('Input Rin'), rf = r('Feedback Rf',47), rg = r('Gain Rg');
  const vin = voltage(), ref = voltage('Reference',0), vp = voltage('Non-inverting input',1.2),
    vm = voltage('Inverting input',1);
  const limit = ['Output swing',12,'V'];
  add('inverting','Inverting amplifier','Non-inverting input grounded. The output reverses polarity.',
    [vin,rin,rf],[String.raw`A_v=-\frac{R_f}{R_{\mathrm{in}}}`, String.raw`V_{\mathrm{out}}=A_v V_{\mathrm{in}}`],(v,i,f)=>gain(-f/i,v));
  add('non-inverting','Non-inverting amplifier','Gain resistor connects the inverting input to ground.',
    [vin,rg,rf],[String.raw`A_v=1+\frac{R_f}{R_g}`, String.raw`V_{\mathrm{out}}=A_v V_{\mathrm{in}}`],(v,g,f)=>gain(1+f/g,v));
  for (const invert of [true,false]) {
    add(invert?'design-inv':'design-non',invert?'Inverting gain design':'Non-inverting gain design',
      'Size the feedback resistor for a desired gain magnitude.',
      [['Gain magnitude',5,'V/V'],invert?rin:rg],invert?[String.raw`R_f=|A_v|R_{\mathrm{in}}`]:[String.raw`R_f=(A_v-1)R_g`],
      (a,g)=>{
        check(invert || a>1,'Choose gain above one or use a voltage follower.');
        return [['Feedback Rf',g*(invert?a:a-1),'kΩ']];
      });
  }
  add('buffer','Voltage follower','Unity gain buffer driving a resistive load to ground.',
    [vin,r('Load')],[String.raw`V_{\mathrm{out}}=V_{\mathrm{in}}`, String.raw`I_{\mathrm{load}}=\frac{V_{\mathrm{in}}}{R_L}`],(v,l)=>[...gain(1,v),['Load current',v/l,'mA']]);
  const pair = [voltage('Input V1'),r('Input R1'),voltage('Input V2',2),r('Input R2')];
  add('summer','Inverting summer','Two weighted channels with the positive input grounded.',
    [...pair,rf],[String.raw`V_{\mathrm{out}}=-R_f\left(\frac{V_1}{R_1}+\frac{V_2}{R_2}\right)`],(x,a,y,b,f)=>
      [['Output voltage',-f*(x/a+y/b),'V'],['Channel 1 gain',-f/a,'V/V'],['Channel 2 gain',-f/b,'V/V']]);
  add('average','Non-inverting summer','Weighted average at the positive input followed by a gain stage.',
    [...pair,rg,r('Feedback Rf')],[String.raw`V_{\mathrm{out}}=\left(1+\frac{R_f}{R_g}\right)\frac{V_1R_2+V_2R_1}{R_1+R_2}`],
    (x,a,y,b,g,f)=>gain(1+f/g,(x*b+y*a)/(a+b)));
  add('difference','Difference amplifier','Use matched resistor ratios on both inputs. Reference the positive divider to Vref.',
    [vp,vm,rin,rf,ref],[String.raw`V_{\mathrm{out}}=V_{\mathrm{ref}}+(V_+-V_-)\frac{R_f}{R_{\mathrm{in}}}`],(p,m,i,f,b)=>gain(f/i,p-m,b));
  add('instrument','Instrumentation amplifier','Three op-amps with matched first-stage feedback and a matched difference stage.',
    [vp,vm,r('First-stage R'),rg,r('Difference R1'),r('Difference R2'),ref],
    [String.raw`A_v=\left(1+\frac{2R}{R_g}\right)\frac{R_2}{R_1}`],(p,m,h,g,a,b,o)=>gain((1+2*h/g)*b/a,p-m,o));
  add('tia','Transimpedance amplifier','Positive current flows into the summing junction.',
    [['Input current',20,'µA','signed'],rf,ref],[String.raw`V_{\mathrm{out}}=V_{\mathrm{ref}}-I_{\mathrm{in}}R_f`],
    (i,f,b)=>[['Output voltage',b-i*f/1000,'V'],['Transimpedance',-f,'kΩ equivalent']]);
  add('v-to-i','Voltage to current','Floating load in the feedback path. Sense resistor goes from the negative input to ground.',
    [vin,r('Sense resistor',1),r('Floating load',2)],[String.raw`I=\frac{V_{\mathrm{in}}}{R_s}`, String.raw`V_{\mathrm{out}}=V_{\mathrm{in}}+IR_L`],
    (v,s,l)=>[['Load current',v/s,'mA'],['Required output',v*(1+l/s),'V']]);
  add('integrator','Integrator','Ideal capacitor feedback with a constant input over the specified time.',
    [vin,rin,c('Feedback C',100),['Elapsed time',1,'ms','zero'],voltage('Initial output',0)],
    [String.raw`V_{\mathrm{out}}=V_{\mathrm{initial}}-\frac{V_{\mathrm{in}}t}{R_{\mathrm{in}}C}`],(v,i,n,t,o)=>
      [['Final output',o-v*t/1000/rc(i,n),'V'],['Ramp slope',-v/rc(i,n),'V/s']]);
  add('differentiator','Differentiator','For a linear input ramp with an input capacitor and resistive feedback.',
    [['Input slope',1,'V/ms','signed'],c('Input C'),rf],[String.raw`V_{\mathrm{out}}=-R_f C\frac{\mathrm{d}V_{\mathrm{in}}}{\mathrm{d}t}`],
    (s,n,f)=>[['Output voltage',-rc(f,n)*s*1000,'V']]);
  for (const high of [false,true]) {
    add(high?'high-pass':'low-pass',high?'High-pass filter':'Low-pass filter',
      'First-order passive RC section feeding a non-inverting amplifier.',
      [r(),c(),rg,r('Feedback Rf'),freq],[String.raw`f_c=\frac{1}{2\pi RC}`, String.raw`K=1+\frac{R_f}{R_g}`],
      (a,n,g,f,h)=>{
        const fc = 1/(tau*rc(a,n)), k=1+f/g;
        return [['Cutoff',fc,'Hz'],['Passband gain',k,'V/V'],
          ['Gain at input frequency',k/Math.hypot(1,high?fc/h:h/fc),'V/V']];
      });
    add(high?'sk-high':'sk-low',high?'Sallen-Key high-pass':'Sallen-Key low-pass',
      'Second-order section using two equal resistors and two equal capacitors. Natural frequency equals −3 dB cutoff only at $Q \\approx 0.707$.',
      [r('Both resistors'),c('Both capacitors'),rg,r('Feedback Rf',5.86)],
      [String.raw`f_0=\frac{1}{2\pi RC}`, String.raw`K=1+\frac{R_f}{R_g}`, String.raw`Q=\frac{1}{3-K}`],(a,n,g,f)=>{
        const k=1+f/g;
        check(k<3,'Gain must be below 3 for stable operation.');
        return [['Natural frequency',1/(tau*rc(a,n)),'Hz'],['Quality factor',1/(3-k),''],['Gain',k,'V/V']];
      });
  }
  add('bandpass','Band-pass filter','Inverting stage with series input RC and parallel feedback RC.',
    [rin,c('Input C',100),rf,c('Feedback C',1)],[String.raw`f_0=\sqrt{f_L f_H}`, String.raw`\mathrm{BW}=f_L+f_H`],
    (a,b,d,e)=>{
      const l=1/(tau*rc(a,b)),h=1/(tau*rc(d,e));
      return [['Peak frequency',Math.sqrt(l*h),'Hz'],['Bandwidth',l+h,'Hz'],['Peak gain',d/a*h/(l+h),'V/V']];
    });
  add('notch','Twin-T notch','Buffered balanced twin-T with two R, two C, a shunt R/2 and a shunt 2C.',
    [r(),c()],[String.raw`f_0=\frac{1}{2\pi RC}`],(a,b)=>[['Notch frequency',1/(tau*rc(a,b)),'Hz'],
      ['Shunt resistance',a/2,'kΩ'],['Shunt capacitance',2*b,'nF']]);
  add('allpass','All-pass phase shifter','Unity-magnitude stage with equal inverting resistors and a low-pass RC at the positive input.',
    [r(),c(),freq],[String.raw`\varphi=-2\arctan(2\pi fRC)`],(a,b,h)=>[['Phase',-360/Math.PI*Math.atan(tau*h*rc(a,b)),'°'],
      ['−90° frequency',1/(tau*rc(a,b)),'Hz']]);
  const lo=voltage('Low output',-12), hi=voltage('High output',12);
  add('comparator','Comparator','Compare inputs using the specified output limits. Equal inputs give an indeterminate state.',
    [vp,vm,lo,hi],[String.raw`V_{\mathrm{out}}=\begin{cases}V_H & V_+>V_-\\ V_L & V_+<V_-\\ \text{indeterminate} & V_+=V_-\end{cases}`],(p,m,l,h)=>{
      check(l<h,'High output must exceed low output.');
      return [['Output',p===m?'Indeterminate':p>m?h:l,'V'],['Difference',p-m,'V']];
    });
  for (const inv of [true,false]) {
    add(inv?'schmitt-inv':'schmitt-non',inv?'Inverting Schmitt trigger':'Non-inverting Schmitt trigger',
      inv?'Signal at negative input. Positive input connects to output through Rf and reference through R1.':
      'Signal and output feed the positive input through R1 and Rf. Negative input held at reference.',
      [lo,hi,ref,r('R1'),rf],inv?[String.raw`V_{\mathrm{th}}=V_{\mathrm{ref}}+(V_{\mathrm{out}}-V_{\mathrm{ref}})\frac{R_1}{R_f+R_1}`]:[String.raw`V_{\mathrm{th}}=V_{\mathrm{ref}}+(V_{\mathrm{ref}}-V_{\mathrm{out}})\frac{R_1}{R_f}`],
      (l,h,b,a,f)=>{
        check(l<h,'High output must exceed low output.');
        const threshold=v=>inv?b+(v-b)*a/(f+a):b+(b-v)*a/f;
        const up=threshold(inv?h:l),down=threshold(inv?l:h);
        return [['Rising threshold',up,'V'],['Falling threshold',down,'V'],['Hysteresis',up-down,'V']];
      });
  }
  add('rectify','Precision rectifier','Ideal unity-gain positive half-wave and full-wave outputs for a sine wave.',
    [['Input peak',2,'V']],[String.raw`V_{\mathrm{avg,half}}=\frac{V_{\mathrm{pk}}}{\pi}`, String.raw`V_{\mathrm{avg,full}}=\frac{2V_{\mathrm{pk}}}{\pi}`],
    v=>[['Full-wave average',2*v/Math.PI,'V'],['Half-wave average',v/Math.PI,'V'],
      ['Full-wave RMS',v/Math.SQRT2,'V'],['Half-wave RMS',v/2,'V']]);
  add('wien','Wien bridge oscillator','Equal bridge components. Practical circuits need startup gain and amplitude stabilization.',
    [r('Bridge R'),c('Bridge C'),rg],[String.raw`f=\frac{1}{2\pi RC}`, String.raw`A_v=3`],
    (a,b,g)=>[['Frequency',1/(tau*rc(a,b)),'Hz'],['Feedback Rf',2*g,'kΩ']]);
  add('relaxation','Square wave oscillator','Symmetric output limits and a grounded Schmitt divider.',
    [r('Timing R'),c(),rg,rf,limit],[String.raw`T=2RC\ln\left(\frac{1+\beta}{1-\beta}\right)`, String.raw`\beta=\frac{R_g}{R_g+R_f}`],
    (a,b,g,f,v)=>[['Frequency',1/(2*rc(a,b)*Math.log1p(2*g/f)),'Hz'],['Threshold magnitude',v*g/(g+f),'V']]);
  const saturation=['Saturation current',1,'pA'],factor=['Ideality factor',1,''],
    temperature=['Junction temperature',25,'°C','signed'];
  for (const log of [true,false]) {
    add(log?'log':'antilog',log?'Logarithmic amplifier':'Antilog amplifier',
      log?'Diode feedback with positive input through Rin. Uses the Shockley diode model.':
      'Input diode feeds an inverting amplifier with feedback Rf. Uses the Shockley diode model.',
      [log?['Input voltage',1,'V']:voltage('Input voltage',0.5),log?rin:rf,saturation,factor,temperature],
      log?[String.raw`V_{\mathrm{out}}=-nV_T\ln\left(1+\frac{V_{\mathrm{in}}}{R_{\mathrm{in}}I_s}\right)`]:[String.raw`V_{\mathrm{out}}=-R_f I_s\left(e^{\frac{V_{\mathrm{in}}}{nV_T}}-1\right)`],
      (v,a,s,n,t)=>{
        check(t> -273.15,'Temperature must exceed absolute zero.');
        const vt=8.617333262e-5*(273.15+t);
        const scale=a*s*1e-9;
        return [['Output voltage',log?-n*vt*Math.log1p(v/scale):-scale*Math.expm1(v/(n*vt)),'V'],
          ['Thermal voltage',1000*vt,'mV']];
      });
  }
  add('window','Window comparator','Two comparators with an active-high indication between the thresholds.',
    [vin,voltage('Lower limit',0.5),voltage('Upper limit',2)],
    [String.raw`\text{Inside when } V_L<V_{\mathrm{in}}<V_H`],(v,l,h)=>{
      check(h>l,'Upper limit must exceed lower limit.');
      return [['State',v===l||v===h?'At threshold':v<l?'Below':v>h?'Above':'Inside',''],
        ['Window width',h-l,'V']];
    });
  add('peak','Peak detector','Ideal precision peak hold with a resistive discharge path. Ignores diode and amplifier leakage.',
    [['Peak voltage',5,'V'],r('Discharge R',1000),c('Hold C',100),['Hold time',10,'ms','zero']],
    [String.raw`V_{\mathrm{held}}=V_{\mathrm{peak}}\,e^{-t/(RC)}`],(v,a,b,t)=>{
      const held=v*Math.exp(-t/(1000*rc(a,b)));
      return [['Held voltage',held,'V'],['Droop',v-held,'V']];
    });
  add('phase-shift','RC phase shift oscillator','Three equal unbuffered high-pass sections. The last shunt resistor feeds the virtual ground. Ideal sustaining gain magnitude is 29.',
    [r('Section R'),c('Section C')],[String.raw`f=\frac{1}{2\pi RC\sqrt{6}}`, String.raw`R_f=29R`],
    (a,b)=>[['Frequency',1/(tau*rc(a,b)*Math.sqrt(6)),'Hz'],['Feedback Rf',29*a,'kΩ']]);
  add('triangle','Triangle wave oscillator','Inverting integrator driven by a symmetric square wave. A Schmitt stage switches at the specified positive and negative peak magnitudes.',
    [r('Integrator R'),c('Integrator C'),limit,['Triangle peak',4,'V']],
    [String.raw`f=\frac{V_{\mathrm{swing}}}{4V_{\mathrm{peak}}RC}`],(a,b,v,p)=>{
      check(p<v,'Triangle peak must stay within the output swing.');
      return [['Frequency',v/(4*p*rc(a,b)),'Hz'],['Ramp magnitude',v/rc(a,b),'V/s']];
    });
  add('bandwidth','Bandwidth & slew rate','Single-pole voltage feedback op-amp driving a sine wave. Enter noise gain, which is 1 + Rf/Rin for an inverting stage.',
    [['Gain bandwidth',1,'MHz'],['Noise gain',10,'V/V'],['Slew rate',0.5,'V/µs'],['Output peak',5,'V']],
    [String.raw`\mathrm{BW}=\frac{\mathrm{GBW}}{\mathrm{NG}}`, String.raw`f_{\mathrm{SR}}=\frac{\mathrm{SR}}{2\pi V_{\mathrm{pk}}}`],(gbw,ng,s,v)=>{
      check(ng>=1,'Noise gain must be at least one.');
      return [['Small-signal bandwidth',gbw*1e6/ng,'Hz'],['Slew limit',s*1e6/(tau*v),'Hz']];
    });

  group = 'NE555';
  const ra=r('Charge RA'),rb=r('Discharge RB',47),cap=c('Timing C',100);
  const duty=['High duty cycle',60,'%'],width=['Pulse width',10,'ms'];
  const ln2=Math.LN2, ln3=Math.log(3);
  function wave(high,low) {
    return [['Frequency',1/(high+low),'Hz'],['High duty cycle',100*high/(high+low),'%'],
      ['High time',high*1000,'ms'],['Low time',low*1000,'ms'],['Period',(high+low)*1000,'ms']];
  }
  for (const diode of [false,true]) {
    add(diode?'pwm':'astable',diode?'Diode PWM':'Astable oscillator',
      diode?'Ideal steering diode bypasses RB during charging. Forward voltage affects real timing.':
      'Classic free-running circuit. The capacitor charges through RA + RB and discharges through RB.',
      [ra,rb,cap],diode?[String.raw`t_H=R_A C\ln 2`, String.raw`t_L=R_B C\ln 2`]:[String.raw`t_H=(R_A+R_B)C\ln 2`, String.raw`t_L=R_B C\ln 2`],
      (a,b,n)=>wave(ln2*rc(diode?a:a+b,n),ln2*rc(b,n)));
    add(diode?'design-pwm':'design-astable',diode?'PWM resistor design':'Astable resistor design',
      diode?'Independent charge and discharge paths with ideal steering diodes.':
      'Classic oscillator requires duty above 50%. For lower duty use PWM resistor design.',
      [freq,duty,cap],diode?[String.raw`R_A=\frac{D}{fC\ln 2}`, String.raw`R_B=\frac{1-D}{fC\ln 2}`]:
      [String.raw`R_A=\frac{2D-1}{fC\ln 2}`, String.raw`R_B=\frac{1-D}{fC\ln 2}`],
      (h,d,n)=>{
        check(d<100 && (diode || d>50),diode?'Duty must be below 100%.':'Duty must be above 50% and below 100%.');
        const total=1e6/(ln2*n*h);
        return [['Charge RA',total*(diode?d/100:(d-50)/50),'kΩ'],['Discharge RB',total*(100-d)/100,'kΩ']];
      });
  }
  add('mono','Monostable pulse','One-shot charging from zero to two-thirds of supply. Release trigger before timeout.',
    [r('Timing R',100),cap],[String.raw`t=RC\ln 3`],(a,n)=>[['Pulse width',ln3*rc(a,n)*1000,'ms']]);
  add('design-mono','Pulse resistor design','Calculate the timing resistor for a one-shot pulse.',
    [width,cap],[String.raw`R=\frac{t}{C\ln 3}`],(t,n)=>[['Timing resistor',t*1000/(n*ln3),'kΩ']]);
  add('design-cap','Pulse capacitor design','Calculate the timing capacitor for a one-shot pulse.',
    [width,r('Timing R',100)],[String.raw`C=\frac{t}{R\ln 3}`],(t,a)=>[['Timing capacitor',t*1000/(a*ln3),'nF']]);
  const supply=['Supply voltage',9,'V'];
  add('bistable','Bistable latch','With RESET held high and standard control voltage. Avoid simultaneous set and reset signals.',
    [supply,voltage('Trigger',2),voltage('Threshold',1)],[String.raw`\text{Set if }V_{\mathrm{trig}}<\frac{V_{\mathrm{CC}}}{3}`, String.raw`\text{Reset if }V_{\mathrm{thr}}>\frac{2V_{\mathrm{CC}}}{3}`],
    (v,t,h)=>{
      check(t>=0 && h>=0 && t<=v && h<=v,'Inputs must stay between ground and supply.');
      const set=t<v/3, reset=h>2*v/3;
      return [['Latch state',set&&reset?'Conflict':set?'Set':reset?'Reset':'Hold',''],
        ['Trigger level',v/3,'V'],['Threshold level',2*v/3,'V']];
    });
  add('vco','Voltage-controlled oscillator','Control pin sets the upper threshold. Lower threshold is half the control voltage.',
    [supply,['Control voltage',5,'V'],ra,rb,cap],
    [String.raw`t_H=(R_A+R_B)C\ln\left(\frac{V_{\mathrm{CC}}-V_{\mathrm{ctrl}}/2}{V_{\mathrm{CC}}-V_{\mathrm{ctrl}}}\right)`, String.raw`t_L=R_B C\ln 2`],
    (v,u,a,b,n)=>{
      check(u<v,'Control voltage must be below supply.');
      return wave(rc(a+b,n)*Math.log((v-u/2)/(v-u)),ln2*rc(b,n));
    });
  add('missing','Missing pulse detector','An external discharge switch restarts the timing capacitor with each pulse. Assumes negligible discharge time.',
    [freq,r('Timing R',12),cap],[String.raw`t_{\mathrm{timeout}}=RC\ln 3`, String.raw`t_{\mathrm{margin}}=t_{\mathrm{timeout}}-T`],
    (h,a,n)=>{
      const t=ln3*rc(a,n);
      return [['Timeout',t*1000,'ms'],['Timing margin',(t-1/h)*1000,'ms'],['Minimum input rate',1/t,'Hz']];
    });
  add('ramp','Linear ramp','A constant current charges the timing capacitor from zero to the upper threshold.',
    [supply,['Charging current',100,'µA'],cap],[String.raw`t=\frac{2V_{\mathrm{CC}}C}{3I}`],
    (v,i,n)=>[['Ramp duration',2*v*n/(3*i),'ms'],['Slope',i/n,'V/ms']]);

  add('symmetric','50% duty oscillator','Output drives the timing capacitor through R with discharge pin open. Assumes rail-to-rail output. Bipolar NE555 output swing can introduce significant duty error or prevent oscillation.',
    [r('Timing R'),cap],[String.raw`T=2RC\ln 2`],(a,b)=>wave(ln2*rc(a,b),ln2*rc(a,b)));
  add('divider555','Frequency divider','Non-retriggerable one-shot driven by short periodic negative pulses. Choose a timeout between successive triggers. Allow margin for trigger width and recovery.',
    [freq,['Division factor',3,'','whole'],cap],[String.raw`t=\frac{N-0.5}{f_{\mathrm{in}}}`, String.raw`R=\frac{t}{C\ln 3}`],
    (h,k,n)=>{
      check(Number.isInteger(k)&&k>=2,'Use a whole division factor of 2 or more.');
      const t=(k-0.5)/h;
      return [['Output frequency',h/k,'Hz'],['Timing resistor',t*1e6/(ln3*n),'kΩ'],['Pulse width',t*1000,'ms']];
    });
  add('control-pulse','Control voltage PWM','Externally triggered one-shot with the threshold set by the control pin. Trigger pulse must end before timeout.',
    [supply,['Control voltage',5,'V'],r('Timing R'),cap,['Trigger rate',500,'Hz']],
    [String.raw`t=-RC\ln\left(1-\frac{V_{\mathrm{ctrl}}}{V_{\mathrm{CC}}}\right)`, String.raw`D=tf`],
    (v,u,a,n,h)=>{
      check(u<v,'Control voltage must be below supply.');
      const t=-rc(a,n)*Math.log1p(-u/v);
      check(t*h<1,'Timeout reaches the next trigger. Reduce trigger rate or pulse width.');
      return [['Duty cycle',100*t*h,'%'],['Pulse width',1000*t,'ms']];
    });

  group = '3-pin regulators';
  const adj=['Adjust current',50,'µA','zero'],set=['Set resistor R1',240,'Ω'],
    reference=['Reference magnitude',1.25,'V'],load=['Load current',100,'mA','zero'],
    ground=['Ground current',5,'mA','zero'],drop=['Dropout',2,'V','zero'];
  for (const negative of [false,true]) {
    const name=negative?'LM337':'LM317 / LM350 / LM338',sign=negative?-1:1;
    const note='R1 connects OUT to ADJ and R2 connects ADJ to ground. Enter magnitudes. Check minimum load.';
    add(negative?'lm337':'lm317',name,note,
      [set,['Adjust resistor R2',720,'Ω','zero'],reference,adj],
      [String.raw`|V_{\mathrm{out}}|=V_{\mathrm{ref}}\left(1+\frac{R_2}{R_1}\right)+I_{\mathrm{adj}}R_2`],(a,b,v,i)=>
        [['Output voltage',sign*(v*(1+b/a)+i*b/1e6),'V'],['Divider current',1000*v/a,'mA'],
          ['R2 power',1000*b*(v/a+i/1e6)**2,'mW']]);
    add(negative?'design-337':'design-317',negative?'LM337 resistor design':'LM317 resistor design',note,
      [['Target magnitude',5,'V'],set,reference,adj],
      [String.raw`R_2=\frac{|V_{\mathrm{out}}|-V_{\mathrm{ref}}}{V_{\mathrm{ref}}/R_1+I_{\mathrm{adj}}}`],(o,a,v,i)=>{
        check(o>v,'Target must exceed the reference for a positive R2.');
        return [['Adjust resistor R2',(o-v)/(v/a+i/1e6),'Ω'],['Output voltage',sign*o,'V']];
      });
    add(negative?'79xx':'78xx',negative?'79xx negative regulator':'78xx positive regulator',
      'Enter voltage magnitudes and data sheet values at the intended load. Output is nominal only in regulation.',
      [['Input magnitude',12,'V'],['Rated output',5,'V'],load,ground,drop],
      [String.raw`P=(|V_{\mathrm{in}}|-|V_{\mathrm{out}}|)I_{\mathrm{load}}+|V_{\mathrm{in}}|I_{\mathrm{gnd}}`],(v,o,i,q,d)=>{
        const margin=v-o-d;
        const rows=[['Headroom after dropout',margin,'V'],['Minimum input',sign*(o+d),'V']];
        if(margin<0) return [['Regulation','Insufficient input',''],...rows];
        return [['Output voltage',sign*o,'V'],...rows,['Power loss',((v-o)*i+v*q)/1000,'W'],
          ['Efficiency',i?100*o*i/(v*(i+q)):0,'%']];
      });
  }
  add('ldo','Adjustable LDO','Standard feedback topology with R1 from OUT to FB and R2 from FB to ground. Assumes negligible bias.',
    [['Target output',3.3,'V'],['Reference',0.8,'V'],r('Lower R2')],
    [String.raw`R_1=R_2\left(\frac{V_{\mathrm{out}}}{V_{\mathrm{ref}}}-1\right)`],(o,v,b)=>{
      check(o>v,'Target must exceed the feedback reference.');
      return [['Upper R1',b*(o/v-1),'kΩ'],['Divider current',v/b,'mA']];
    });
  add('source','LM317 current source','R between OUT and ADJ. Includes adjust current flowing through the load.',
    [['Target current',20,'mA'],reference,adj,['Load voltage',3,'V','zero'],drop],
    [String.raw`R=\frac{V_{\mathrm{ref}}}{I_{\mathrm{load}}-I_{\mathrm{adj}}}`],(i,v,j,l,d)=>{
      check(i>j/1000,'Load must exceed adjust current.');
      return [['Sense resistor',1000*v/(i-j/1000),'Ω'],['Resistor power',v*(i-j/1000),'mW'],
        ['Minimum input',l+v+d,'V']];
    });
  add('lift','78xx ground lift','R1 from output to ground pin and R2 from ground pin to system ground.',
    [['Rated output',5,'V'],['Target output',9,'V'],['Upper R1',500,'Ω'],ground],
    [String.raw`R_2=\frac{V_{\mathrm{target}}-V_{\mathrm{rated}}}{V_{\mathrm{rated}}/R_1+I_{\mathrm{gnd}}}`],(v,o,a,i)=>{
      check(o>v,'Target must exceed rated output.');
      return [['Lower R2',(o-v)/(v/a+i/1000),'Ω'],['R1 power',1000*v*v/a,'mW']];
    });
  const ambient=['Ambient',25,'°C','signed'],max=['Junction limit',125,'°C','signed'];
  add('thermal','Junction temperature','Steady-state estimate using absolute voltages and effective junction-to-ambient thermal resistance.',
    [['Input',12,'V'],['Output',5,'V'],load,ground,ambient,['Thermal resistance',65,'°C/W'],max],
    [String.raw`T_j=T_a+P\theta_{\mathrm{JA}}`],(v,o,i,q,t,res,m)=>{
      check(v>=o,'Input must be at least the output magnitude.');
      const power=((v-o)*i+v*q)/1000, temp=t+power*res;
      return [['Junction temperature',temp,'°C'],['Thermal margin',m-temp,'°C'],['Power loss',power,'W'],
        ['Thermal status',temp>=m?'Limit reached':'Below limit','']];
    });
  add('sink','Heat sink sizing','Maximum sink-to-air thermal resistance at steady state. Choose a lower value for margin.',
    [['Power loss',3,'W'],ambient,max,['Junction to case',4,'°C/W'],['Interface',1,'°C/W','zero']],
    [String.raw`\theta_{\mathrm{SA}}=\frac{T_{\max}-T_a}{P}-\theta_{\mathrm{JC}}-\theta_{\mathrm{CS}}`],(p,t,m,j,s)=>{
      const value=(m-t)/p-j-s;
      check(value>0,'No passive sink meets this budget. Reduce dissipation or thermal resistance.');
      return [['Maximum θSA',value,'°C/W']];
    });
  add('tl431','TL431 shunt regulator','Adjustable shunt with R1 from cathode to REF and R2 from REF to anode. Verify minimum cathode current and stability for the selected device.',
    [['Target output',5,'V'],['Reference',2.495,'V'],r('Lower R2'),['Reference current',2,'µA','zero']],
    [String.raw`R_1=\frac{V_{\mathrm{out}}-V_{\mathrm{ref}}}{V_{\mathrm{ref}}/R_2+I_{\mathrm{ref}}}`],(o,v,b,i)=>{
      check(o>v,'Output must exceed the reference.');
      return [['Upper R1',(o-v)/(v/b+i/1000),'kΩ'],['Divider input current',v/b+i/1000,'mA']];
    });
  add('shunt-feed','Shunt series resistor','Choose a feed resistor that supplies the maximum load including divider current and the minimum shunt bias. Verify no-load dissipation at maximum input.',
    [['Minimum input',9,'V'],['Maximum input',12,'V'],['Output voltage',5,'V'],
      ['Maximum load',10,'mA'],['Minimum shunt bias',1,'mA']],
    [String.raw`R_{\max}=\frac{V_{\mathrm{in,min}}-V_{\mathrm{out}}}{I_{\mathrm{load,max}}+I_{\mathrm{bias}}}`],(v,h,o,i,j)=>{
      check(h>=v&&v>o,'Minimum input must exceed output and cannot exceed maximum input.');
      const a=(v-o)/(i+j);
      return [['Maximum feed resistor',a*1000,'Ω'],['Peak shunt power',o*(h-o)/a,'mW'],
        ['Peak resistor power',(h-o)**2/a,'mW']];
    });
  add('fixed-ldo','Fixed LDO headroom','Check a fixed low-dropout regulator such as the 1117 family at worst-case supply, load and temperature. Enter peak-to-peak ripple centered on the nominal input.',
    [['Nominal input',5,'V'],['Ripple',200,'mV','zero'],['Rated output',3.3,'V'],['Worst-case dropout',1.2,'V','zero']],
    [String.raw`V_{\mathrm{margin}}=V_{\mathrm{in}}-\frac{V_{\mathrm{ripple}}}{2}-V_{\mathrm{out}}-V_{\mathrm{drop}}`],(v,p,o,d)=>{
      const margin=v-p/2000-o-d;
      return [['Headroom',margin,'V'],['Minimum nominal input',o+d+p/2000,'V'],
        ['Regulation',margin<0?'Insufficient input':'Within budget','']];
    });

  function calculate(tool, inputs) {
    tool.fields.forEach(([label,,,kind],field)=>{
      const x=inputs[field];
      try {
        if(kind==='code') return check(typeof x==='string'&&x.trim(),'Enter the marking.');
        if(codes.isBand(kind)) return check(codes.colour(kind,x),'Choose a colour for '+label+'.');
        check(Number.isFinite(x),'Enter a number for '+label+'.');
        const zero=kind==='zero'||kind==='optional';
        if(kind!=='signed') check(zero?x>=0:x>0,label+(zero?' cannot be negative.':' must be positive.'));
      } catch(error) { throw Object.assign(error,{field}); }
    });
    const rows=tool.solve(...inputs);
    check(rows.every(([,value])=>typeof value==='string'||Number.isFinite(value)),'Result outside numeric range.');
    return rows;
  }
  const atVoltage=(v,a)=>[['Current',v/a,'mA'],['Power',v*v/a,'mW']];
  const realized={
    'ohm-vi':([v],[a])=>atVoltage(v,a),
    'ohm-pv':([,v],[a])=>atVoltage(v,a),
    'ohm-pi':([,i],[a])=>[['Voltage',i*a,'V'],['Power',i*i*a,'mW']],
    divider:([v,,a],[b])=>[['Output',v*b/(a+b),'V']],
    led:([v,f],[a])=>[['Current',1000*(v-f)/a,'mA'],['Power',1000*(v-f)**2/a,'mW']],
    'design-inv':([,g],[f])=>[['Gain',-f/g,'V/V']],
    'design-non':([,g],[f])=>[['Gain',1+f/g,'V/V']],
    'design-mono':([,n],[a])=>[['Pulse width',ln3*rc(a,n)*1000,'ms']],
    'design-astable':([,,n],[a,b])=>wave(ln2*rc(a+b,n),ln2*rc(b,n)).slice(0,2),
    'design-pwm':([,,n],[a,b])=>wave(ln2*rc(a,n),ln2*rc(b,n)).slice(0,2),
    source:([,v,j],[a])=>[['Current',v*1000/a+j/1000,'mA']],
    ldo:([,v,b],[a])=>[['Output',v*(1+a/b),'V']],
    tl431:([,v,b,i],[a])=>[['Output',v*(1+a/b)+i*a/1000,'V']],
    lift:([v,,a,i],[b])=>[['Output',v+b*(v/a+i/1000),'V']],
    'shunt-feed':([v,h,o],[a])=>[['Available at low input',1000*(v-o)/a,'mA'],
      ['Peak resistor power',1000*(h-o)**2/a,'mW']]
  };
  for(const n of [317,337]){
    realized['design-'+n]=([,a,v,i],[b])=>[[ 'Output',(n===317?1:-1)*(v*(1+b/a)+i*b/1e6),'V']];
  }
  return {catalog,calculate,realized};
})();
if (typeof module !== 'undefined') module.exports = circuits;
