'use strict';

// A resistor of 300 by 88 units with its colour bands. The standard resistor finder shows it on its own.
// Linked bands belong to an input and have a pointer for the one that is being edited.
function bandedResistor(fills,linked=false){
  const places={3:[78,113,142],4:[78,113,142,211],5:[78,110,137,164,211],6:[78,107,131,155,187,216]}[fills.length];
  const body='<path d="M54 33Q54 14 73 14H90Q99 14 109 19H191Q201 14 210 14H227Q246 14 246 33V55Q246 74 227 74H210Q201 74 191 69H109Q99 74 90 74H73Q54 74 54 55Z" fill="';
  const shine='url(#resistor-shine)';
  return `<defs><linearGradient id="resistor-shine" x2="0" y2="1"><stop stop-color="#221b1c" stop-opacity=".16"/><stop offset=".28" stop-color="#fff" stop-opacity=".38"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#321b1d" stop-opacity=".38"/></linearGradient></defs>
    <g stroke="none"><rect y="40" width="300" height="8" rx="4" fill="#c1c8d9"/><rect y="40" width="300" height="8" rx="4" fill="${shine}"/>
    ${body}${fills.length>4?'#88c2de':'#efcc96'}"/>${fills.map((fill,i)=>{
      const x=places[i], end=x<100||x>205;
      return `<rect class="band"${linked?` data-input="${i}"`:''} x="${x}" y="${end?14:19}" width="13" height="${end?60:50}" style="fill:${fill}" stroke="#000" stroke-opacity=".3" stroke-width=".7"/>`;
    }).join('')}<g pointer-events="none">${body}${shine}"/></g>
    ${linked?places.map((x,i)=>`<path class="pointer" data-input="${i}" d="M${x-2} 88l8.500-10 8.500 10Z" display="none"/>`).join(''):''}</g>`;
}

// Each drawing uses the same validated inputs and result rows as the calculator.
// Dimensions are SVG user units. Inputs, output parts and net names stay separate.
function schematic(tool,values,rows,{fmt,standard,series,format=(x,u)=>typeof x==='number'?(fmt(x)+(u?' '+u:'')):x}){
  const id=tool.id, codes=typeof module==='undefined'?markings:require('./markings');
  let width=640,height=300,ink='',caption='';
  const used=new Set();
  const entered=i=>format(values[i],tool.fields[i][2]);
  // A trailing private-use character carries the input index through to label().
  function input(i){
    used.add(i);
    return entered(i)+String.fromCharCode(0xe000+i);
  }
  const result=(i=0)=>format(rows[i][1],rows[i][2]);
  const path=d=>{ink+='<path d="'+d+'"/>';};
  const dot=(x,y)=>{ink+=`<circle cx="${x}" cy="${y}" r="4.5" class="joint"/>`;};
  const wire=(x,y,d)=>path('M'+x+' '+y+d);
  function label(x,y,text,anchor='middle',value=false){
    if(!text) return;
    const code=text.charCodeAt(text.length-1)-0xe000, live=code>=0&&code<256;
    if(live) text=text.slice(0,-1);
    const edge=anchor==='start'?width-x:anchor==='end'?x:2*Math.min(x,width-x);
    const limit=Math.min(100,edge-10);
    const fit=value&&text.length>8?' textLength="'+limit+'" lengthAdjust="spacingAndGlyphs"':'';
    ink+=`<text${fit} x="${x}" y="${y}" text-anchor="${anchor}" class="${value?'reading':'name'}"${live?` data-input="${code}"`:''}>${text}</text>`;
  }
  function pair(x,y,name,v,align){
    label(x,y,name,align);
    label(x,y+24,v,align,true);
  }
  function pin(x,y,name,v,align='middle',below=false){
    ink+=`<circle cx="${x}" cy="${y}" r="5" class="terminal"/>`;
    pair(x,y+(below?27:v?-39:-17),name,v,align);
  }
  function ground(x,y){
    wire(x,y,'v10m-15 0h30m-24 7h18m-12 7h6');
  }
  function box(x,y,w,h,name){
    ink+=`<rect class="device" x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/>`;
    label(x+w/2,y+h/2+6,name);
  }
  const symbols={
    R:'M-27 0h5l4-10 9 20 9-20 9 20 9-20 4 10h5',
    C:'M-27 0h21m0-17v34m12-34v34m0-17h21',
    D:'M-27 0h16m0-14v28L11 0Z M11-14v28m0-14h16',
    LED:'M-27 0h16m0-14v28L11 0Z M11-14v28m0-14h16 M-10-23l12-12h-7m7 0v7m2 5 12-12h-7m7 0v7',
    I:'M-27 0h7a20 20 0 1 0 40 0a20 20 0 1 0-40 0m40 0h7M-11 0h22l-7-6m7 6-7 6',
    L:'M-27 0h3a6 6 0 0 1 12 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0h3',
    // Sources stand upright, so their signs and sine wave are drawn a quarter turn back.
    DC:'M-27 0h5a22 22 0 1 0 44 0a22 22 0 1 0-44 0m44 0h5M-15 0h10m-5-5v10M10-5v10',
    AC:'M-27 0h5a22 22 0 1 0 44 0a22 22 0 1 0-44 0m44 0h5M0 12Q-12 6 0 0T0-12',
    switch:'M-27 0h9l31-20M18 0h9',
  };
  function part(x,y,type,angle){
    ink+=`<g transform="translate(${x} ${y}) rotate(${angle})" class="symbol"><path d="${symbols[type]}"/></g>`;
  }
  function h(a,b,y,name,v,type='R',side=-1){
    const m=(a+b)/2;
    wire(a,y,'H'+(m-27)+'M'+(m+27)+' '+y+'H'+b);
    part(m,y,type,0);
    pair(m,y+(side===1?36:v?-48:-25),name,v);
  }
  function vert(x,a,b,name,v,type='R',side=1){
    const m=(a+b)/2;
    wire(x,a,'V'+(m-27)+'M'+x+' '+(m+27)+'V'+b);
    part(x,m,type,90);
    pair(x+side*({LED:46,DC:36,AC:36}[type]||28),m+(v?-5:6),name,v,side===1?'start':'end');
  }
  // Op-amp input pins at y ± 30, output at (x + 110, y).
  function amp(x,y,positiveTop=false){
    ink+=`<path class="device" d="M${x} ${y-60}v120l110-60Z"/>`;
    label(x+17,y-24,positiveTop?'+':'−');
    label(x+17,y+36,positiveTop?'−':'+');
  }
  // Source on the left and one part on the right. The space between them is free for a result.
  function loop(source,name,v,type,part,value){
    height=280;
    wire(170,70,'H470M170 250H470');
    vert(170,70,250,name,v,source,-1);vert(470,70,250,part,value,type);
  }
  // Fitted parts between terminals A and B. Empty positions are left out and keep the other names unchanged.
  function network(type,parallel){
    const fitted=values.flatMap((x,i)=>x>0?[i]:[]), last=fitted.length-1;
    if(!parallel){
      const step=520/fitted.length;
      height=196;
      pin(40,94,'A','','middle',true);pin(560,94,'B','','middle',true);
      fitted.forEach((i,n)=>h(40+n*step,40+(n+1)*step,94,type+(i+1),input(i),type));
      pair(300,150,'Total',result());
      return;
    }
    width=Math.max(640,240+148*last);height=302;
    const step=(width-240)/last, end=100+last*step;
    wire(40,60,'H'+end+'M40 220H'+end);
    pin(40,60,'A');pin(40,220,'B','','middle',true);
    fitted.forEach((i,n)=>{
      const x=100+n*step;
      vert(x,60,220,type+(i+1),input(i),type);
      if(n<last){dot(x,60);dot(x,220);}
    });
    pair(width/2,260,'Total',result());
  }
  // ---- Components with a marking. They show the part itself, so the printed text also stays in the overview. ----
  const heading=(x,y,text)=>{ink+=`<text x="${x}" y="${y}" text-anchor="middle" class="reading">${text}</text>`;};
  function resistorWith(bands,y,linked){
    const kinds=codes.layouts[bands.length];
    ink+=`<g transform="translate(20 ${y}) scale(1.7)">${bandedResistor(bands.map((x,i)=>codes.colour(kinds[i],x).fill),linked)}</g>`;
  }
  // While its marking is edited, a part gets an outline. A line below the text would look like a bar of the code.
  const outlined='class="case" data-input="0"';
  function printed(x,y,room,fill,lines){
    const size=Math.min(54,62/lines.length**0.5,...lines.map(line=>room/(0.6*line.length)));
    lines.forEach((line,i)=>{
      ink+=`<text class="print" data-input="0" x="${x}" y="${(y+size*(0.36+1.05*(i-(lines.length-1)/2))).toFixed(1)}" text-anchor="middle" style="fill:${fill};font-size:${size.toFixed(1)}px">${line}</text>`;
    });
  }
  function marked(){
    width=550;
    if(id!=='colour-value') values.forEach((_,i)=>used.add(i));
    if(id==='colour-value'){
      height=372;
      const [four,five]=[[4,5],[5,1]].map(([count,tolerance])=>[...codes.encode(values[0]*1000,count),tolerance]);
      resistorWith(four,6);heading(275,172,'4 bands, '+result(0));
      resistorWith(five,190);heading(275,356,'5 bands, '+result(2));
      if(five[3]===-3) caption='Yageo precision resistors have a grey band instead of pink.';
    }else if(tool.choice){
      height=200;
      resistorWith(values,6,true);
      heading(275,187,result(0)+' '+rows[1][1]);
      const at=codes.layouts[values.length].indexOf('power'), power=values[at];
      if(values[at+1]===0.01) caption='Grey stands for ±0.01% since IEC 60062:2016. Older resistors and many makers use it for ±0.05%.';
      else if(power===8||power===9) caption='On precision resistors from Yageo a '+(power===8?'grey':'white')+' multiplier stands for ×'+(power===8?0.001:0.0001)+
        ', here '+format(codes.resistance(Object.assign([...values],{[at]:power===8?-3:-4})),'Ω')+'.';
    }else if(id==='smd'){
      height=190;
      const [{value,letter}]=codes.resistor(values[0]);
      ink+=`<g stroke="#7f8798" stroke-width="1.500"><rect x="145" y="22" width="260" height="108" rx="5" fill="#c3c8d6"/><rect ${outlined} x="183" y="16" width="184" height="120" rx="3" fill="#23252b"/></g>`;
      printed(275,76,170,'#fff',[value+letter]);
      heading(275,177,result(0));
    }else{
      height=236;
      // The first reading decides on the part: a tantalum chip, an electrolytic can or a ceramic capacitor.
      const [{chip,can}]=codes.capacitor(values[0]);
      const text=values[0].trim(), [,code,volts]=/^(.*[\sA-Zµ])(\d[\d.]*\s*k?V)$/i.exec(text)||[,text], lines=volts?[code.trim(),volts]:[code];
      if(chip){
        ink+=`<g stroke="#8a5a1c" stroke-width="1.500"><path d="M150 82h250v36H150z" fill="#c3c8d6"/><rect ${outlined} x="172" y="28" width="206" height="120" rx="5" fill="#e8ab4b"/><path d="M187 28h24v120h-24z" fill="#7a3f14" stroke="none"/></g>`;
        printed(293,88,140,'#3a1d06',lines);
      }else if(can){
        ink+=`<g stroke="#7f8798" stroke-width="1.500"><path ${outlined} d="M205 24h140v140H219l-14-14z" fill="#23252b"/><circle cx="275" cy="94" r="64" fill="#d5d9e4"/><path d="M231 47.500a64 64 0 0 0 0 93Z" fill="#23252b" stroke="none"/></g>`;
        printed(287,94,92,'#20222a',lines);
      }else{
        ink+=`<path d="M237 130h6v62h-6ZM307 130h6v62h-6Z" fill="#9aa1b5" stroke="none"/><ellipse ${outlined} cx="275" cy="82" rx="118" ry="66" fill="#e2a457" stroke="#a96a22" stroke-width="1.500"/>`;
        printed(275,82,170,'#3a1d06',lines);
      }
      const spread=rows.find(([name])=>name==='Tolerance');
      heading(275,223,result(0)+(spread?' '+spread[1]:chip||can?', '+format(rows.find(([name])=>name==='Rated voltage')?.[1],'V'):''));
    }
  }
  // Resistors between two rails with an output at every inner node.
  function ladder(taps){
    const step=taps.length>1?98:119, low=values.length-1, bottom=62+step*(taps.length+1);
    pin(245,62,'Upper rail',input(0),'end');
    for(let n=0;n<=taps.length;n++) vert(245,62+n*step,62+(n+1)*step,'R'+(n+1),input(n+1),'R',-1);
    taps.forEach((name,n)=>{
      const y=62+(n+1)*step;
      wire(245,y,'H485');dot(245,y);pin(485,y,name,result(n));
    });
    height=bottom+60;
    if(values[low]) pin(245,bottom,'Lower rail',input(low),'end',true);
    else {ground(245,bottom);label(275,bottom+25,input(low),'start',true);}
  }
  function resistors(){
    if(id==='series'){
      height=168;
      h(120,520,94,'R · '+series,standard);
      pin(120,94,'A');pin(520,94,'B');
      return;
    }
    if(tool.choice?.of==='ohm'){
      // Whichever pair is known, the drawing shows all four quantities.
      const quantity=name=>{
        const i=tool.fields.findIndex(field=>field[0]===name);
        return i<0?result(rows.findIndex(row=>row[0]===name)):input(i);
      };
      loop('DC','V',quantity('Voltage'),'R','R',quantity('Resistance'));
      wire(325,63,'l10 7-10 7');pair(320,23,'I',quantity('Current'));
      pair(442,155,'P',quantity('Power'),'end');
      return;
    }
    if(id==='r-series'||id==='r-parallel') return network('R',id==='r-parallel');
    if(id==='divider-out') return ladder(['Vout']);
    if(id==='divider-3') return ladder(['Upper tap','Lower tap']);
    height=354;
    pin(245,62,'Supply',input(0),'end');
    if(id==='divider'){
      vert(245,62,180,'R1',input(2),'R',-1);
      vert(245,180,300,'R2',result(),'R',-1);
      wire(245,180,'H485');dot(245,180);pin(485,180,'Vout',input(1));
    }else{
      vert(245,62,180,'R',result());
      vert(245,180,300,'LED',input(1),'LED');
      label(195,184,'↓ '+input(2),'end',true);
    }
    ground(245,300);
  }

  function reactive(){
    if(id==='c-series'||id==='c-parallel') return network('C',id==='c-parallel');
    if(id==='xc'||id==='xl'){
      const part=id==='xc'?'C':'L';
      loop('AC','f',input(0),part,part,input(1));
      pair(320,155,'X'+part,result());
    }else if(id==='lc'){
      height=290;
      vert(170,95,260,'C',input(1),'C',-1);
      h(170,470,95,'L',input(0),'L');
      vert(470,95,260,'R',input(2));
      wire(170,260,'H470');
      pair(320,172,'f₀',result());
    }else{
      height=290;
      pin(40,100,'Final',input(1),'start');wire(40,100,'H183M237 100H303');
      part(210,100,'switch',0);pair(210,41,'t',input(4));
      h(290,410,100,'R',input(2));
      wire(410,100,'H565');dot(420,100);pin(565,100,'VC',result(),'end');
      vert(420,100,245,'C',input(3),'C');ground(420,245);
      pair(392,168,'Start',input(0),'end');
      caption='The switch has been closed for the time t.';
    }
  }
  // A cut through copper is hatched.
  function copper(x,y,w,t){
    let d='M'+x+' '+y+'h'+w+'v'+t+'h'+(-w)+'Z';
    for(let i=t;i<w;i+=16) d+='M'+(x+i)+' '+y+'l'+(-t)+' '+t;
    ink+='<path class="symbol" d="'+d+'"/>';
  }
  function wiring(){
    if(id==='trace'){
      // The inner trace is 2.6 times as wide, like the calculated one.
      height=292;
      ink+='<rect class="device" x="60" y="126" width="520" height="146" rx="5"/>';
      copper(255,102,130,24);copper(151,176,338,24);
      pair(320,56,'Outer',result());pair(320,227,'Inner',result(2));
      pair(238,88,'I',input(0),'end');pair(402,88,'Copper',input(2),'start');
      caption='Cross-section of the board, not to scale.';
    }else if(id==='wire'){
      height=316;
      vert(150,95,245,'Supply',input(0),'DC',-1);
      h(150,470,95,'Length',input(2));h(150,470,245,'Size',input(3),'R',1);
      box(410,138,120,64,'Load');wire(470,95,'V138M470 202V245');
      wire(425,88,'l10 7-10 7');pair(430,47,'I',input(1));
      pair(290,163,'Drop',result());pair(542,163,'Vload',result(2),'start');
    }else{
      height=262;
      // One bar in the battery stands for 20% of the capacity.
      const x=70,y=82,bars=Math.round(values[2]/20);
      ink+=`<path class="device" d="M${x} ${y}h170v34h14v32h-14v34h-170Z"/>`;
      for(let i=0;i<bars;i++) ink+=`<path class="symbol" d="M${x+22+i*32} ${y+20}v60"/>`;
      pair(x+85,34,'Capacity',input(0));pair(x+85,y+127,'Usable',input(2));
      wire(x+184,132,'H400M'+x+' 132H40V212');ground(40,212);
      wire(365,125,'l10 7-10 7');pair(337,84,'I',input(1));
      box(400,98,110,68,'Load');wire(455,166,'V212');ground(455,212);
      pair(524,125,'Runtime',result(),'start');
    }
  }

  function amplifier(){
    // Common feedback layout. Top pin is inverting unless explicitly swapped.
    function feedback(v,name='Rf',type='R',y=70){
      wire(275,150,'V'+y);wire(475,180,'V'+y);
      h(275,475,y,name,v,type);
      dot(275,150);dot(475,180);
    }
    function upper(v,name='Rin',src=input(0),type='R'){
      pin(54,150,'Vin',src,'start',Boolean(src));
      h(54,275,150,name,v,type);
      wire(275,150,'H330');
    }
    function lower(src,name='Vin'){
      wire(205,210,'H330');pin(205,210,name,src,'end',true);
    }
    function zero(){
      wire(330,210,'H275V245');ground(275,245);
    }
    function output(v,positiveTop=false){
      amp(330,180,positiveTop);
      wire(440,180,'H600');pin(600,180,'Vout',v,'end');
    }
    function divider(g,f,name='Rg',load='Rf'){
      feedback(f,load);
      h(54,275,150,name,g);wire(275,150,'H330');ground(54,150);
    }
    if(['inverting','design-inv','integrator','differentiator','log','antilog'].includes(id)){
      const design=id==='design-inv';
      output(design?'':result());
      if(id==='differentiator') upper(input(1),'Cin',input(0),'C');
      else if(id==='antilog') upper('','D1',input(0),'D');
      else upper(input(1),'Rin',design?'':input(0));
      if(id==='integrator') feedback(input(2),'Cf','C');
      else if(id==='log') feedback('','D1','D');
      else feedback(design?result():input(id==='antilog'?1:2));
      zero();
    }else if(['non-inverting','design-non','v-to-i','bandwidth'].includes(id)){
      const design=id==='design-non', current=id==='v-to-i', bw=id==='bandwidth';
      output(bw?input(3):design?'':result(current?1:0));
      lower(design||bw?'':input(0));
      if(bw&&values[1]===1){ wire(330,150,'H275V70H475V180');dot(475,180); }
      else if(bw){
        divider('',fmt(values[1]-1)+' × Rg');
        caption='Feedback ratio sets noise gain. Choose Rg for the application.';
      }else divider(input(1),design?result():input(2),current?'Rs':'Rg',current?'Load':'Rf');
    }else if(id==='buffer'||id==='peak'){
      const peak=id==='peak';
      height=390;
      amp(270,160);wire(270,130,'H220V50H505V160');dot(505,160);
      if(peak) h(380,505,160,'D1','','D');
      else wire(380,160,'H505');
      wire(505,160,'H616');pin(616,160,'Vout',result(),'end',true);
      wire(270,190,'H58');pin(58,190,'Vin',input(0),'start');
      vert(505,peak?238:160,335,peak?'R':'Load',input(1),'R',-1);ground(505,335);
      if(peak){
        wire(505,160,'V238H260');dot(505,238);
        vert(260,238,335,'C',input(2),'C',-1);ground(260,335);
      }
    }else if(id==='tia'){
      output(result());feedback(input(1));
      wire(330,150,'H54');pin(54,150,'Iin →',input(0),'start');
      lower(input(2),'Vref');
    }else if(id==='difference'){
      output(result());feedback(input(3),'R2');
      h(45,275,150,'R1',input(2));wire(275,150,'H330');
      pin(45,150,'V−',input(1),'start',true);
      h(45,275,260,'R3',input(2));wire(275,260,'V210H330');
      pin(45,260,'V+',input(0),'start',true);
      vert(275,260,370,'R4',input(3));dot(275,260);
      pin(275,370,'Vref',input(4),'end',true);
      height=435;
    }else if(id==='summer'||id==='average'){
      const avg=id==='average';
      height=avg?467:350;
      output(result());
      if(avg) divider(input(4),input(5));
      else {feedback(input(4));zero();}
      const y=avg?260:150;
      for(let j=0;j<2;j++){
        const line=y+j*132;
        pin(38,line,'V'+(j+1),input(2*j),'start',true);
        h(38,240,line,'R'+(j+1),input(2*j+1));
      }
      wire(240,y+132,'V'+y+(avg?'V210H330':'H330'));
      dot(240,y);
    }else if(id==='comparator'){
      output(result());
      wire(330,150,'H132');pin(132,150,'V−',input(1));
      wire(330,210,'H132');pin(132,210,'V+',input(0),'middle',true);
    }else if(id.startsWith('schmitt')){
      const inv=id==='schmitt-inv';
      output('',true);feedback(input(4));
      h(54,275,150,'R1',input(3));wire(275,150,'H330');
      pin(54,150,inv?'Vref':'Vin',inv?input(2):'','start');
      lower(inv?'':input(2),inv?'Vin':'Vref');
    }else if(id==='bandpass'){
      height=399;
      amp(360,274);
      wire(470,274,'H605');pin(605,274,'Vout','', 'end');
      wire(310,244,'H360M310 244V70M500 274V70');
      dot(310,244);dot(500,274);dot(310,164);dot(500,164);
      h(310,500,70,'Cf',input(3),'C');h(310,500,164,'Rf',input(2));
      pin(30,244,'Vin');h(30,170,244,'Cin',input(1),'C',1);
      h(170,310,244,'Rin',input(0));
      wire(360,304,'H310V344');ground(310,344);
    }else if(['low-pass','high-pass','sk-low','sk-high'].includes(id)){
      height=432;
      const low=id==='low-pass'||id==='sk-low', sk=id.startsWith('sk');
      const seriesPart=(a,b,n)=>h(a,b,258,(low?'R':'C')+n,input(low?0:1),low?'R':'C');
      output('');divider(input(2),input(3));
      pin(32,258,'Vin','','middle',true);
      wire(330,210,'H300V258');dot(300,258);
      if(sk){
        seriesPart(32,160,1);seriesPart(160,300,2);
        wire(160,258,'V365');dot(160,258);
        h(160,475,365,low?'C1':'R1',input(low?1:0),low?'C':'R',1);
        wire(475,365,'V180');
        vert(300,258,322,low?'C2':'R2',input(low?1:0),low?'C':'R');
        ground(300,322);
      }else{
        seriesPart(32,300,'');
        vert(300,258,369,low?'C':'R',input(low?1:0),low?'C':'R');ground(300,369);
      }
    }else if(id==='allpass'){
      height=392;
      output('');feedback('','R₀');upper('','R₀','');
      wire(54,150,'V252');dot(54,150);h(54,275,252,'R',input(0));
      wire(275,252,'V210H330');dot(275,252);
      vert(275,252,344,'C',input(1),'C');ground(275,344);
      caption='The two R₀ resistors must match.';
    }else if(id==='wien'||id==='relaxation'){
      const wien=id==='wien';
      height=455;
      output('',!wien);divider(input(2),wien?result(1):input(3));
      wire(330,210,'H207V305');dot(207,305);
      wire(475,180,'V305');
      if(wien){
        h(207,341,305,'C1',input(1),'C');h(341,475,305,'R1',input(0));
        wire(207,305,'H64');vert(64,305,402,'R2',input(0));ground(64,402);
      }else h(207,475,305,'R',input(0));
      vert(207,305,402,wien?'C2':'C',input(1),'C',wien?1:-1);ground(207,402);
    }else complexAmp();
  }
  function complexAmp(){
    if(id==='instrument'){
      width=940;height=578;
      amp(170,140,true);amp(170,430);
      wire(170,110,'H60');pin(60,110,'V−',input(1),'start');
      wire(170,460,'H60');pin(60,460,'V+',input(0),'start',true);
      wire(170,170,'H132V228');wire(170,400,'H132V340');
      vert(132,228,340,'Rg',input(3),'R',-1);
      for(const [i,y] of [140,430].entries()){
        const line=i?340:228;
        h(132,340,line,'','');
        pair(354,line-5,'R'+(i+1),input(2),'start');
        dot(132,line);wire(340,line,'V'+y);dot(340,y);
        wire(280,y,'H340');h(340,560,y,'R3',input(4));
      }
      amp(630,285);wire(560,140,'V255H630M560 430V315H630');
      wire(560,140,'V72');h(560,800,72,'R4',input(5));
      wire(800,72,'V285M740 285H875');dot(560,140);dot(800,285);
      pin(875,285,'Vout',result(),'end',true);
      vert(560,430,515,'R4',input(5));dot(560,430);
      pin(560,515,'Vref',input(6),'end',true);
    }else if(id==='notch'){
      width=785;height=423;
      pin(40,214,'Vin');wire(40,214,'H95');dot(95,214);
      wire(95,90,'V334M473 90V334');
      for(const [i,y] of [90,334].entries()){
        const type=i?'C':'R';
        h(95,284,y,type+'1',input(i),type);
        h(284,473,y,type+'2',input(i),type);dot(284,y);
      }
      vert(284,90,178,'2C',result(2),'C');ground(284,178);
      vert(284,334,383,'R / 2',result(1));ground(284,383);
      amp(547,184);wire(473,214,'H547');dot(473,214);
      wire(547,154,'H510V64H687V184M657 184H750');dot(687,184);
      pin(750,184,'Vout','','end',true);
    }else if(id==='phase-shift'){
      width=800;height=388;
      amp(536,180);
      wire(646,180,'H765');pin(765,180,'Vout','','end');
      wire(480,150,'H536M480 150V70');dot(480,150);
      h(480,677,70,'Rf',result(1));wire(677,70,'V318');dot(677,180);
      wire(536,210,'H480V242');ground(480,242);
      wire(677,318,'H30V150');
      for(let i=0;i<3;i++){
        const x=30+i*116;
        h(x,x+116,150,'C'+(i+1),input(1),'C');
        if(i<2){
          dot(x+116,150);
          vert(x+116,150,258,'R'+(i+1),input(0),'R',-1);
          ground(x+116,258);
        }
      }
      h(378,480,150,'R3',input(0));
    }else if(id==='window'){
      width=730;height=425;
      amp(290,115,true);amp(290,315);
      wire(290,85,'H95V345H290');dot(95,215);wire(95,215,'H40');
      pin(40,215,'Vin',input(0),'start');
      wire(290,145,'H195');pin(195,145,'Low',input(1),'middle',true);
      wire(290,285,'H195');pin(195,285,'High',input(2));
      wire(400,115,'H458V189H508M400 315H458V241H508');
      box(508,168,86,94,'AND');wire(594,215,'H688');pin(688,215,'Out',result(),'end');
    }else if(id==='rectify'){
      // Positive superdiode followed by a unity-ratio subtractor.
      width=830;height=423;
      amp(132,145);wire(132,115,'H105V42H365V145');
      wire(132,175,'H41');pin(41,175,'Vin pk',input(0),'start');
      wire(85,175,'V342');dot(85,175);
      h(242,365,145,'D1','','D');dot(365,145);
      wire(365,145,'V246H594');dot(365,246);
      pin(421,246,'Half','');dot(421,246);
      vert(365,246,296,'RL','');ground(365,296);
      amp(594,216);wire(704,216,'H788');pin(788,216,'Full','','end',true);
      wire(85,342,'H400');h(400,542,342,'R','');
      wire(542,342,'V186H594M542 186V80');dot(542,186);
      h(542,737,80,'R','');wire(737,80,'V216');dot(737,216);
      caption='Equal $R$ values give $V_{\\mathrm{full}}=2V_{\\mathrm{half}}-V_{\\mathrm{in}}$. $R_L$ discharges the half-wave node.';
    }else if(id==='triangle'){
      width=806;height=412;
      amp(232,170);amp(575,200,true);
      wire(232,200,'H198V237');ground(198,237);
      wire(575,230,'H540V268');ground(540,268);
      h(40,175,140,'R',input(0));wire(175,140,'H232M175 140V70');dot(175,140);
      h(175,381,70,'C',input(1),'C');wire(381,70,'V170M342 170H381');dot(381,170);
      wire(381,170,'V247');pin(381,247,'Triangle','±'+input(3),'middle',true);
      h(381,538,170,'Rin','');wire(538,170,'H575M538 170V70');dot(538,170);
      h(538,727,70,'Rf','');wire(727,70,'V357H40V140M685 200H727');
      dot(727,200);pin(727,357,'Square','±'+input(2),'end',true);
      height=430;
      caption='Set $R_{\\mathrm{in}}/R_f='+fmt(values[3]/values[2])+'$ for the specified switching thresholds.';
    }else throw Error('Unknown amplifier circuit');
  }
  function timer(){
    width=730;height=494;
    const pwm=id==='pwm'||id==='design-pwm';
    const astable=pwm||['astable','design-astable','vco'].includes(id);
    const control=id==='vco'||id==='control-pulse';
    const symmetric=id==='symmetric', latch=id==='bistable';
    const design=id.startsWith('design-');
    const supply=control||latch||id==='ramp';
    box(350,108,203,252,'NE555');
    label(390,135,'8 VCC');label(494,135,'4 RESET');
    label(372,340,'2 TRIG','start');label(372,268,'6 THR','start');
    label(372,174,'7 DIS','start');label(538,207,'OUT 3','end');
    label(466,344,'1');label(534,344,'5');
    // The two lower pins leave through the bottom of the package.
    wire(390,108,'V63H494V108');wire(442,63,'V38');dot(442,63);
    pin(442,38,'VCC');if(supply)label(487,33,input(0),'start',true);
    wire(452,360,'V419');ground(452,419);label(430,396,'GND','end');
    wire(520,360,'V420');pin(520,420,'CTRL',control?input(1):'','start',true);
    wire(553,229,'H679');pin(679,229,symmetric?'OUT 3':'Out',latch?result():'','end');
    if(symmetric||latch){
      wire(350,168,'H318');label(303,174,'NC','end');
    }else{
      wire(390,63,'H136');dot(390,63);
      wire(136,168,'H350');dot(136,168);
      let top,cap;
      if(astable){
        top=design?result():input(control?2:0);
        cap=input(control?4:2);
        vert(136,168,262,'RB',design?result(1):input(control?3:1),'R',-1);
        if(pwm){
          vert(231,168,262,'D1','','D');dot(231,168);dot(231,262);
        }
      }else{
        switch(id){
          case 'mono':top=input(0);cap=input(1);break;
          case 'design-mono':top=result();cap=input(1);break;
          case 'design-cap':top=input(1);cap=result();break;
          case 'divider555':top=result(1);cap=input(2);break;
          case 'control-pulse':top=input(2);cap=input(3);break;
          case 'ramp':top=input(1);cap=input(2);break;
          case 'missing':top=input(1);cap=input(2);break;
          default:throw Error('Unknown timer circuit');
        }
        wire(136,168,'V262');
      }
      const ramp=id==='ramp';
      vert(136,63,168,ramp?'I':astable?'RA':'R',top,ramp?'I':'R',-1);
      vert(136,262,416,'C',cap,'C',id==='missing'?1:-1);ground(136,416);
    }
    if(latch){
      wire(350,262,'H166');pin(166,262,'Threshold',input(2),'end');
      wire(350,334,'H166');pin(166,334,'Trigger',input(1),'end',true);
    }else{
      if(symmetric){
        vert(136,262,416,'C',input(1),'C',-1);ground(136,416);
        pin(136,116,'OUT 3');
        vert(136,116,262,'R',input(0),'R',-1);
        caption='Both OUT 3 labels connect to the same pin.';
      }
      wire(136,262,'H350');dot(136,262);
      if(astable||symmetric){
        wire(278,262,'V334H350');dot(278,262);
      }else{
        wire(350,334,'H260');pin(260,334,'Trigger',control?input(4):id==='divider555'?input(0):'','start',id!=='missing');
        if(id==='missing'){
          wire(136,262,'H52');vert(52,262,416,'S1','','switch');ground(52,416);
          caption='Each negative trigger briefly closes S1 to discharge C. The switch opens before the next timing interval.';
        }else if(id==='ramp'){
          pin(136,262);label(120,269,'Ramp','end');
          caption='Measure the ramp across C. Each short trigger starts a new charge cycle.';
        }
      }
    }
    if(!control) caption+=(caption?' ':'')+'CTRL uses the internal divider.';
  }

  function regulator(){
    const neg=id==='lm337'||id==='design-337'||id==='79xx';
    const signed=i=>(neg?'−':'')+input(i);
    const adj=['lm317','lm337','design-317','design-337','lift','ldo'].includes(id);
    const design=id.startsWith('design-');
    height=411;
    if(id==='sink'){
      width=750;height=246;
      pin(55,118,'Tj limit',input(2),'start');
      h(55,250,118,'θJC',input(3),'R',1);
      h(250,470,118,'θCS',input(4));
      h(470,695,118,'θSA max',result(),'R',1);
      pin(695,118,'Ambient',input(1),'end');
      dot(250,118);dot(470,118);
      caption='Thermal equivalent from junction to case, interface, heat sink and ambient.';
      return;
    }
    if(id==='tl431'||id==='shunt-feed'){
      const tl=id==='tl431';
      width=690;height=425;
      pin(44,95,tl?'Vin':'Vin min',tl?'':input(0),'start',true);
      h(44,360,95,'Feed',tl?'':result());
      wire(360,95,'H626');dot(360,95);
      pin(626,95,'Vout',input(tl?0:2),'end');
      if(tl){
        vert(360,95,237,'R1',result(),'R',-1);
        vert(360,237,375,'R2',input(2),'R',-1);ground(360,375);
        wire(360,237,'H468');dot(360,237);
        box(468,177,156,120,'TL431');
        wire(546,95,'V177M546 297V375');dot(546,95);ground(546,375);
        label(546,200,'K');label(546,286,'A');label(482,266,'REF','start');
      }else{
        box(287,175,146,91,'Shunt');wire(360,95,'V175M360 266V365');ground(360,365);
        vert(556,95,365,'Load',input(3),'I',-1);dot(556,95);ground(556,365);
      }
      return;
    }
    const fixed=['78xx','79xx','thermal','fixed-ldo'].includes(id);
    const src=id==='source';
    if(!adj&&!fixed&&!src) throw Error('Unknown regulator circuit');
    const name=src?'LM317':id==='lift'?'78xx':id==='ldo'?'Adj. LDO':
      id==='fixed-ldo'?'LDO':id==='thermal'?'Regulator':adj?(neg?'LM337':'LM317'):id;
    box(151,55,211,117,name);
    label(161,89,'IN','start');label(350,89,'OUT','end');
    label(256,158,id==='ldo'?'FB':fixed||id==='lift'?'GND':'ADJ');
    wire(151,112,'H49');
    pin(49,112,'Vin',fixed?signed(0):'','start');
    wire(362,112,'H466');
    if(src){
      vert(466,112,246,'Rs',result());
      wire(256,172,'V246H466');dot(466,246);
      box(399,287,134,62,'Load');wire(466,246,'V287M466 349V367');ground(466,367);
      label(382,325,input(3),'end',true);label(515,256,'↓ '+input(0),'start',true);
      return;
    }
    wire(466,112,'H598');dot(466,112);
    if(adj){
      const lift=id==='lift', ldo=id==='ldo';
      pin(598,112,'Vout',lift?input(1):ldo?input(0):result(design?1:0),'end');
      vert(466,112,246,'R1',ldo?result():input(lift?2:design?1:0));
      wire(256,172,'V246H466');dot(466,246);
      vert(466,246,362,'R2',ldo?input(2):design||lift?result():input(1));
      ground(466,362);
      if(name==='LM317')caption='The same divider applies to LM350 and LM338.';
    }else{
      const ldo=id==='fixed-ldo';
      pin(598,112,'Vout',signed(ldo?2:1),'end');
      wire(256,172,'V317');ground(256,317);
      if(!ldo)label(233,241,'Iq '+input(3),'end',true);
      box(399,204,134,74,'Load');wire(466,112,'V204M466 278V317');ground(466,317);
      if(!ldo)label(466,374,'Iload '+input(2),'middle',true);
      caption=id==='thermal'?'The thermal model uses the effective junction-to-ambient resistance.':'Vout is nominal. Check dropout and operating limits in the results.';
    }
  }

  if(tool.component) marked();
  else if(tool.group==='Resistors') resistors();
  else if(tool.group==='Capacitors & inductors') reactive();
  else if(tool.group==='Wiring & batteries') wiring();
  else if(tool.group==='Op-amps') amplifier();
  else if(tool.group==='NE555') timer();
  else regulator();
  const extra=tool.fields.flatMap(([name,,,kind],i)=>used.has(i)||(kind==='optional'&&!values[i])?[]:[[name,entered(i),i]]);
  const svg=`<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${tool.title}${tool.component?'':' schematic'}" xmlns="http://www.w3.org/2000/svg">
    <title>${tool.title}</title><desc>${tool.note}</desc>${ink}</svg>`;
  return {svg,caption,extra};
}
if(typeof module!=='undefined') module.exports=schematic;
