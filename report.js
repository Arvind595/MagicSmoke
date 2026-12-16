'use strict';

// Collect everything synchronously so edits during rendering never mix two designs.
function reportSnapshot(tool,values,rows){
  const finder=tool.id==='series';
  const match=finder?preferred.match(values[0],prefs.series,prefs.rule):null;
  const inputs=tool.fields.map(([name,,unit],i)=>[name,($('#i'+i).value+' '+(finder?$('#unit').value:unit)).trim()]);
  const results=rows.map(([name,value,unit])=>[name,typeof value==='number'?(fmt(value)+' '+unit).trim():value]);
  if(match){
    inputs.push(['Preferred series',prefs.series],['Selection',labels[prefs.rule]]);
    results.splice(0,1,['Selected resistor',ohms(match.value)],['Signed error',errorText(match.error)],
      ['Next lower',ohms(match.below)],['Next higher',ohms(match.above)]);
  }
  const drawing=$('#drawing svg').cloneNode(true);
  const equations=equationExports(tool,values,match?.value);
  return {title:tool.title,group:tool.group,inputs,results,drawing,equations,
    caption:$('#drawing').dataset.caption||'',note:notes[tool.group]};
}

const calculatorReport=(()=>{
  const purple='#5543DB',ink='#1B2039',soft='#545E78',pale='#F4F5FC',line='#DADFF0';
  const svgStyles=`
    svg{stroke:${ink};stroke-width:2.75;stroke-linecap:round;stroke-linejoin:round;fill:none;
      font:600 19px Arial,sans-serif}
    .terminal,.device{fill:white}.joint{fill:${ink};stroke:none}
    .symbol,.terminal{stroke:${purple};stroke-width:3.3}
    text{fill:${ink};stroke:none}.reading{fill:${purple};font-weight:700}`;

  // Rasterize self-contained SVGs at print resolution, independent of screen DPI.
  async function image(svg,maxWidth,maxHeight,naturalWidth=maxWidth){
    const box=svg.viewBox.baseVal;
    const ratio=box.width/box.height;
    const w=Math.min(maxWidth,maxHeight*ratio,naturalWidth),h=w/ratio;
    const canvas=document.createElement('canvas');
    canvas.width=Math.ceil(w*4);canvas.height=Math.ceil(h*4);
    svg.setAttribute('width',canvas.width);
    svg.setAttribute('height',canvas.height);
    const img=new Image();
    const source=new XMLSerializer().serializeToString(svg);
    img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(source);
    await img.decode();
    canvas.getContext('2d').drawImage(img,0,0);
    return {canvas,w,h};
  }
  async function equation(tex){
    const node=MathJax.tex2svg(tex,{display:true});
    const svg=node.querySelector('svg');
    if(!svg||node.querySelector('[data-mjx-error]')) throw Error('Invalid report equation');
    svg.style.color=ink;
    return image(svg,492,64,svg.viewBox.baseVal.width*0.012);
  }

  return async function render(data){
    await MathJax.startup.promise;
    const doc=new jspdf.jsPDF({unit:'pt',format:'a4',compress:true,putOnlyUsedFonts:true});
    doc.setProperties({title:data.title+' | MagicSmoke',author:'MagicSmoke'});
    doc.addFileToVFS('Report.ttf',reportFont);
    doc.addFont('Report.ttf','Report','normal');
    doc.addFileToVFS('Bold.ttf',reportBold);
    doc.addFont('Bold.ttf','Report','bold');
    const width=doc.internal.pageSize.getWidth(),left=36,right=width-left,span=right-left;
    const text=(s,x,y,size,color=ink,bold=false,align='left',limit=span)=>{
      doc.setFont('Report',bold?'bold':'normal').setFontSize(size).setTextColor(color);
      const length=doc.getTextWidth(s);
      if(length>limit) doc.setFontSize(size*limit/length);
      doc.text(s,x,y,{align});
    };
    const box=(x,y,w,h,color,r=5)=>doc.setFillColor(color).roundedRect(x,y,w,h,r,r,'F');
    const divider=y=>doc.setDrawColor(line).setLineWidth(.6).line(left,y,right,y);
    const put=(pic,x,y)=>doc.addImage(pic.canvas,'PNG',x,y,pic.w,pic.h,undefined,'FAST');
    const paragraph=(s,y,size=9)=>{
      doc.setFont('Report','normal').setFontSize(size);
      for(const part of doc.splitTextToSize(s,span-2)){
        text(part,left,y,size,soft);
        y+=size+4;
      }
      return y;
    };
    function header(){
      box(left,30,22,22,purple);
      doc.setDrawColor('#FFFFFF').setLineWidth(1.9);
      for(const x of [44,49]) doc.lines([[-5,-6,6,-7,1,-13]],x,47);
      text('MagicSmoke',left+30,46,14,ink,true);
      text(data.group.toUpperCase()+'   /   V0.3',right,45,9,purple,true,'right');
      text(data.title,left,86,23,ink,true);
      divider(100);
    }
    function table(items,title,x,w,accent){
      text(title,x,124,10,accent,true);
      items.forEach(([key,value],i)=>{
        const y=136+i*23;
        if(i%2===0) box(x,y,w,22,pale,3);
        text(key,x+7,y+15,9.5,soft,false,'left',w*.55);
        text(value,x+w-7,y+15,10,accent,false,'right',w*.4);
      });
    }
    header();
    const col=(span-16)/2;
    table(data.inputs,'INPUTS',left,col,ink);
    table(data.results,'RESULTS',left+col+16,col,purple);
    let y=136+Math.max(data.inputs.length,data.results.length)*23+25;
    text('CIRCUIT SCHEMATIC',left,y,10,purple,true);
    y+=11;
    const style=document.createElementNS('http://www.w3.org/2000/svg','style');
    style.textContent=svgStyles;
    data.drawing.prepend(style);
    const drawing=await image(data.drawing,span-22,222);
    box(left,y,span,drawing.h+18,pale);
    put(drawing,(width-drawing.w)/2,y+9);
    y+=drawing.h+34;
    if(data.caption.includes('$')){
      const tex=data.caption.split('$').map((s,i)=>i%2?s:'\\text{'+s+'}').join('');
      const pic=await equation(tex);
      put(pic,left,y-5);
      y+=pic.h+6;
    }else if(data.caption) y=paragraph(data.caption,y)+4;
    y+=10;
    let heading=true;
    for(const entry of data.equations){
      const a=await equation(entry.symbolic),b=await equation(entry.numeric);
      const together=a.w+b.w+48<=span;
      const h=together?Math.max(a.h,b.h)+24:a.h+b.h+34;
      if(y+h+(heading?18:0)>776){
        doc.addPage();header();y=128;heading=true;
      }
      if(heading){
        text('EQUATIONS & SUBSTITUTIONS',left,y,10,purple,true);
        y+=13;
        heading=false;
      }
      divider(y);
      if(together){
        const start=(width-a.w-b.w-32)/2;
        put(a,start,y+(h-a.h)/2);
        text('→',start+a.w+16,y+h/2+4,13,purple,false,'center');
        put(b,start+a.w+32,y+(h-b.h)/2);
      }else{
        put(a,(width-a.w)/2,y+10);
        put(b,(width-b.w)/2,y+22+a.h);
      }
      y+=h;
    }
    const pages=doc.getNumberOfPages();
    for(let page=1;page<=pages;page++){
      doc.setPage(page);divider(783);
      text('MagicSmoke   /   '+page+' of '+pages,right,801,8,soft,false,'right');
      doc.setFont('Report','normal').setFontSize(8);
      doc.splitTextToSize(data.note,span-110).forEach((s,i)=>text(s,left,801+11*i,8,soft));
    }
    return doc;
  };
})();
