'use strict';

const calculatorBook=(()=>{
  const node=typeof module!=='undefined';
  const tools=node?require('./circuits'):circuits;
  const preferredValues=node?require('./series'):preferred;
  const equations=node?require('./exports'):equationExports;
  const codes=node?require('./markings'):markings;
  const inputStart=5, resultStart=14;
  const allowsZero=kind=>kind==='zero'||kind==='optional';

  // Lowercase tokens refer to input cells, @n to the nth result (zero-based).
  function compile(expr){
    return expr.replace(/"[^"]*"|@\d+|[a-z]/g,t=>{
      if(t.startsWith('"')) return t;
      return 'B'+(t.startsWith('@')?resultStart+Number(t.slice(1)):inputStart+t.charCodeAt(0)-97);
    });
  }
  function expressions(id){
    const eq=equations.expressions(id);
    const [x,y,z]=eq;
    const gain='20*LOG10(ABS(@1))';
    switch(id){
      case 'r-series':case 'c-parallel':return ['a+b+c+d+e'];
      case 'r-parallel':case 'c-series':return ['1/(1/a+1/b+IF(c>0,1/c,0)+IF(d>0,1/d,0)+IF(e>0,1/e,0))'];
      case 'divider-out':return [x,'(a-d)/(b+c)',y,'(a-d)^2/(b+c)'];
      case 'divider-3':return [x,y,'(a-e)/(b+c+d)','(a-e)^2/(b+c+d)'];
      case 'lc':return [x,y,z,'SQRT(1000*a/b)'];
      case 'rc':return [x,'(b-@0)/c',y,'100*(1-EXP(-e*1000/(c*d)))','@2*LN(100)'];
      case 'trace':{
        const drop=width=>'1000*a*d*(1+0.00393*(b+e-20))/(58*'+width+'*c)';
        return [x,'@0/0.0254',y,'@2/0.0254',drop('@0'),drop('@2')];
      }
      case 'wire':return [x,'100*@0/a','a-@0','@0/b',y];
      case 'battery':return [x,'@0/24','a*c/100','b/a'];
      case 'divider':return [x,'(a-b)/c'];
      case 'led':return [x,'(a-b)*c'];
      case 'inverting':case 'non-inverting':return [y,x,gain];
      case 'buffer':return [x,'IF(ISNUMBER(a),1,0)',gain,y];
      case 'summer':return [x,'-e/b','-e/d'];
      case 'average':return [x,'1+f/e',gain];
      case 'difference':return [x,'d/c',gain];
      case 'instrument':return ['g+(a-b)*@1',x,gain];
      case 'tia':return [x,'-b'];
      case 'integrator':return [x,'-a*1000000/(b*c)'];
      case 'low-pass':return [x,y,'@1/SQRT(1+(e/@0)^2)'];
      case 'high-pass':return [x,y,'@1/SQRT(1+(@0/e)^2)'];
      case 'sk-low':case 'sk-high':return [x,z,y];
      case 'bandpass':return [x,y,'c/a*(a*b)/(a*b+c*d)'];
      case 'notch':return [x,'a/2','2*b'];
      case 'allpass':return [x,'1000000/(2*PI()*a*b)'];
      case 'comparator':return [x,'a-b'];
      case 'schmitt-inv':case 'schmitt-non':return [x,y,'@0-@1'];
      case 'rectify':return [y,x,'a/SQRT(2)','a/2'];
      case 'wien':return [x,'2*c'];
      case 'relaxation':return ['1000/('+x+')','e*('+y+')'];
      case 'log':case 'antilog':return [x,'0.08617333262*(273.15+e)'];
      case 'window':return [x,'c-b'];
      case 'peak':return [x,'a-@0'];
      case 'triangle':return [x,'c*1000000/(a*b)'];
      case 'astable':case 'pwm':case 'vco':case 'symmetric':
        return ['1000/@4','100*@2/@4',id==='symmetric'?x+'/2':x,id==='symmetric'?'@2':y,'@2+@3'];
      case 'bistable':return ['IF(b<a/3,IF(c>2*a/3,"Conflict","Set"),IF(c>2*a/3,"Reset","Hold"))','a/3','2*a/3'];
      case 'missing':return [x,y,'1000/@0'];
      case 'ramp':return [x,'b/c'];
      case 'divider555':return ['a/b',y,x];
      case 'control-pulse':return [y,x];
      case 'lm317':case 'lm337':return [x,'1000*c/a','1000*b*(c/a+d/1000000)^2'];
      case 'design-317':case 'design-337':return [x,id==='design-337'?'-a':'a'];
      case '78xx':case '79xx':{
        const sign=id==='79xx'?'-':'';
        return ['IF(@1<0,"Insufficient input",'+sign+'b)','a-b-e',sign+'(b+e)',x,
          'IF(@1<0,"Insufficient input",IF(c=0,0,100*b*c/(a*(c+d))))'];
      }
      case 'ldo':return [x,'b/c'];
      case 'source':return [x,'b*(a-c/1000)','d+b+e'];
      case 'lift':return [x,'1000*a*a/c'];
      case 'thermal':return [x,'g-@0','((a-b)*c+a*d)/1000','IF(@0>=g,"Limit reached","Below limit")'];
      case 'tl431':return [x,'b/c+d/1000'];
      case 'shunt-feed':return [x,'1000*c*(b-c)/@0','1000*(b-c)^2/@0'];
      case 'fixed-ldo':return [x,'c+d+b/2000','IF(@0<0,"Insufficient input","Within budget")'];
      default:return eq;
    }
  }

  function finder(book,sheet,target,series,rule){
    // Normalize the target to one decade. Extra boundary entries allow adjacent
    // values to cross decades even if the selected value is already rounded up.
    const list=preferredValues.decade(series);
    const table=book.addWorksheet('Preferred');
    [list.at(-1)/10,...list,10,list[1]*10].forEach(n=>table.addRow([n]));
    table.state='hidden';
    const range='Preferred!$A$1:$A$'+(list.length+3);
    const helpers=['10^INT(LOG10(B5))','B5/E1','MATCH(E2*(1+1E-13),'+range+',1)',
      'INDEX('+range+',E3)','INDEX('+range+',E3+1)',
      rule==='down'?'E3':rule==='up'?'E3+IF(E2>E4*(1+1E-13),1,0)':'E3+IF(E5-E2<E2-E4-E2*1E-13,1,0)'];
    helpers.forEach((formula,i)=>sheet.getCell('E'+(i+1)).value={formula});
    sheet.getColumn(5).hidden=true;
    const m=preferredValues.match(target,series,rule);
    const pick=offset=>'INDEX('+range+',E6'+offset+')*E1';
    return [[series+' · '+rule,m.value,'Ω',pick('')],['Error',m.error,'%','100*(B14-B5)/B5'],
      ['Next lower',m.below,'Ω',pick('-1')],['Next higher',m.above,'Ω',pick('+1')]];
  }

  // Decoders have their own cells. Inputs are [label, value, unit, list], rows are [label, unit, formula], and helpers
  // are formulas for the hidden column E. The hidden sheet Codes holds the tables: colours in A to E, tolerance letters
  // in G to I and voltage letters in K and L.
  const capacitorLetters=Object.keys(codes.letters);
  const area=(from,to,{length})=>'Codes!$'+from+'$1:$'+to+'$'+length;
  const colours=area('A','E',codes.palette), names=area('A','A',codes.palette), powers=area('C','C',codes.palette);
  const letterTable=area('G','I',capacitorLetters), voltageTable=area('K','L',Object.keys(codes.factors));
  function codeSheet(book){
    const sheet=book.addWorksheet('Codes'), put=(column,rows)=>rows.forEach((row,i)=>row.forEach((x,j)=>
      sheet.getCell(i+1,column+j).value=x??'–'));
    put(1,codes.palette.map(({name,digit,power,tolerance,drift})=>[name,digit,power,tolerance,drift]));
    put(7,Object.entries(codes.letters).map(([letter,[plus,minus=plus]])=>[letter,plus,minus]));
    put(11,Object.entries(codes.factors));
    sheet.state='hidden';
  }
  function decoder(tool,values){
    if(codes.isBand(tool.fields[0][3])) return bandCells(tool.fields,values);
    if(tool.id==='smd') return resistorCells(codes.resistor(values[0])[0]);
    if(tool.id==='cap-code') return capacitorCells(codes.capacitor(values[0])[0]);
    if(tool.id==='colour-value') return valueCells(tool.fields[0],values[0]);
  }
  function bandCells(fields,values){
    const kinds=fields.map(([,,,kind])=>kind), at=kinds.indexOf('power'), last=kinds.length-1;
    const look=(i,kind)=>'VLOOKUP(B'+(inputStart+i)+','+colours+','+{digit:2,power:3,tolerance:4,drift:5}[kind]+',FALSE)';
    // cell gives the input that takes the place of a band. A colour without a meaning there is a text and fails.
    const read=cell=>'('+kinds.slice(0,at).map((kind,i)=>10**(at-1-i)+'*'+look(cell(i),kind)).join('+')+')*10^'+look(cell(at),'power')+
      kinds.slice(at+1).map((kind,i)=>'+0*'+look(cell(at+1+i),kind)).join('');
    const tolerance=last>at?look(at+1,'tolerance'):'20';
    return {
      inputs:fields.map(([label,,,kind],i)=>[label,codes.colour(kind,values[i]).name,'',codes.palette.filter(entry=>entry[kind]!==undefined).map(({name})=>name)]),
      helpers:[],
      rows:[['Resistance','Ω',read(i=>i)],['Tolerance','','"±"&'+tolerance+'&"%"'],
        ['Minimum','Ω','B14*(1-'+tolerance+'/100)'],['Maximum','Ω','B14*(1+'+tolerance+'/100)'],
        ...last>at+1?[['Temperature coefficient','','"±"&'+look(last,'drift')+'&" ppm/K"']]:[],
        ['From the other end','Ω','IFERROR('+read(i=>last-i)+',"not possible")']],
      hints:['Choose another colour from the list in a blue cell.','A single black band marks a link with 0 Ω.']
    };
  }
  // Excel also takes "4.", "+4" or "-4" for a number. Only digits without leading zeros pass.
  const digits='AND(VALUE(E1)>=0,TEXT(VALUE(E1),"0")=E1)';
  // The first of several letters in a cell, or 0.
  const position=(letters,cell)=>[...letters].reduceRight((rest,letter)=>'IFERROR(FIND("'+letter+'",'+cell+'),'+rest+')','0');
  function resistorCells({value,letter}){
    return {
      inputs:[['Marking',value,''],['Tolerance letter',letter,'optional',['B','C','D','F','G','J','K','M']]],
      // Text, length, place and kind of the letter, then its value as RKM code, as digits, as EIA-96 code and in milliohms.
      helpers:['UPPER(SUBSTITUTE(SUBSTITUTE(TRIM(B5)," ",""),"m","L"))','LEN(E1)',position('RLKMG','E1'),'IF(E3>0,MID(E1,E3,1),"")',
        'IFERROR(IF(AND(E3>0,OR(LEFT(E1,1)<>"0",E3=2)),VALUE(SUBSTITUTE(E1,E4,""))/10^(E2-E3)*10^(3*FIND(E4,"LRKMG")-6),""),"")',
        'IFERROR(IF(SUBSTITUTE(E1,"0","")="",0,IF(AND(E3=0,'+digits+',OR(E2=3,E2=4)),LEFT(E1,E2-1)*10^RIGHT(E1,1),"")),"")',
        'IFERROR(IF(AND(E2=3,TEXT(VALUE(LEFT(E1,2)),"00")=LEFT(E1,2),VALUE(LEFT(E1,2))>0,VALUE(LEFT(E1,2))<97),ROUND(10^(2+(LEFT(E1,2)-1)/96),0)*10^(FIND(SUBSTITUTE(SUBSTITUTE(SUBSTITUTE(RIGHT(E1,1),"S","Y"),"R","X"),"H","B"),"ZYXABCDEF")-4),""),"")',
        'IFERROR(IF(AND(OR(E2=2,AND(E2=3,LEFT(E1,1)="0")),TEXT(VALUE(RIGHT(E1,2)),"00")=RIGHT(E1,2),VALUE(RIGHT(E1,2))>0),RIGHT(E1,2)/1000,""),"")'],
      rows:[['Resistance','Ω','IF(E1="","Check inputs",IF(E6<>"",E6,IF(E5<>"",E5,IF(E7<>"",E7,IF(E8<>"",E8,"Check inputs")))))'],
        ['Tolerance','','IF(B14="Check inputs",B14,IF(B6<>"","±"&VLOOKUP(B6,'+letterTable+',2,FALSE)&"%",IF(OR(B14=0,E8<>""),"none",IF(OR(E2>3,AND(E5="",E6="")),"±1%","±5%"))))'],
        ['As EIA-96 code','Ω','IF(AND(E5<>"",E7<>""),E7,"none")'],
        ['With R and S swapped','Ω','IF(E7="","none",IF(RIGHT(E1,1)="R",E7/10,IF(RIGHT(E1,1)="S",E7*10,"none")))']],
      hints:['Type another marking, such as 1002, 4R7, 01C or 010. L or a small m stands for mΩ.','Without a letter the tolerance is the usual one for the marking.']
    };
  }
  function capacitorCells({value,letter,volts}){
    const limit=(column,sign)=>'IF(B6="","none",IF(E7,E6'+sign+'E'+column+',E6*(1'+sign+'E'+column+'/100))/1000)';
    return {
      inputs:[['Value marking',value,''],['Tolerance letter',letter,'optional',capacitorLetters],['Rated voltage or code',volts??'','optional']],
      // Text, length, place and kind of the letter, place of the point, value in pF, whether the tolerance is in pF, plus and minus.
      helpers:['LOWER(SUBSTITUTE(SUBSTITUTE(SUBSTITUTE(SUBSTITUTE(TRIM(B5)," ",""),"µ","u"),"μ","u"),",","."))','LEN(E1)',position('rpnumf','E1'),
        'IF(E3>0,MID(E1,E3,1),"")',position('.','E1'),
        'IF(E3>0,VALUE(SUBSTITUTE(E1,E4,""))/10^(E2-E3)*CHOOSE(FIND(E4,"rpnumf"),1,1,1000,1000000,1000000000,1000000000000),'+
          'IF(E5>0,VALUE(SUBSTITUTE(E1,".",""))/10^(E2-E5)*1000000,IF(NOT('+digits+'),"Check inputs",IF(E2<3,VALUE(E1),'+
          'IF(E2=3,LEFT(E1,2)*10^(RIGHT(E1,1)-IF(VALUE(RIGHT(E1,1))>7,10,0)),"Check inputs")))))',
        'IF(B6="",FALSE,AND(E6<10,ISNUMBER(FIND(B6,"'+codes.absolute+'"))))',
        'IF(B6="",0,VLOOKUP(B6,'+letterTable+',2,FALSE))','IF(B6="",0,VLOOKUP(B6,'+letterTable+',3,FALSE))'],
      rows:[['Capacitance','nF','E6/1000'],
        ['Tolerance','','IF(B6="","none",IF(E8=E9,"±"&E8,"+"&E8&" −"&E9)&IF(E7," pF","%"))'],
        ['Minimum','nF',limit(9,'-')],['Maximum','nF',limit(8,'+')],
        ['Rated voltage','V','IF(B7="","none",IF(ISNUMBER(B7),B7,10^LEFT(B7,1)*VLOOKUP(RIGHT(B7,1),'+voltageTable+',2,FALSE)))']],
      hints:['Type another value marking without its tolerance letter, such as 104, 4n7 or .047.','The voltage is a number or a code such as 2A.']
    };
  }
  function valueCells([label,,unit],value){
    const helpers=['B5*1000'], name=(index,first)=>(first?'':'LOWER(')+'INDEX('+names+','+index+')'+(first?'':')');
    const rows=[[2,'gold'],[3,'brown']].flatMap(([digits,tolerance])=>{
      // Power of ten and digits before rounding up to the next power, then after it.
      const n=helpers.length+1, [power,number,carried,bands]=[n,n+1,n+2,n+3].map(i=>'E'+i), full=10**digits;
      helpers.push('MAX(-3,INT(LOG10(E1)+0.000000000001)-'+(digits-1)+')','ROUND(E1/10^'+power+',0)',power+'+IF('+number+'='+full+',1,0)','IF('+number+'='+full+','+full/10+','+number+')');
      const places=digits>2?['INT('+bands+'/100)','MOD(INT('+bands+'/10),10)','MOD('+bands+',10)']:['INT('+bands+'/10)','MOD('+bands+',10)'];
      return [['With '+(digits+2)+' bands','Ω','IF(AND('+bands+'>0,'+carried+'<=9),'+bands+'*10^'+carried+',"Check inputs")'],
        [(digits+2)+'-band colours','',[...places.map((place,i)=>name(place+'+1',!i)),name('MATCH('+carried+','+powers+',0)'),'"'+tolerance+'"'].join('&", "&')]];
    });
    return {inputs:[[label,value,unit]],helpers,rows,hints:['Use the listed units.','Four bands with gold for 5%, five bands with brown for 1%.']};
  }

  function build(tool,values,{series='E24',rule='nearest'}={}){
    const results=tools.calculate(tool,values), special=tool.component&&decoder(tool,values);
    const lib=node?require('./vendor/exceljs/exceljs.min.js'):ExcelJS;
    const book=new lib.Workbook();
    book.creator='MagicSmoke';
    book.calcProperties.fullCalcOnLoad=true;
    const sheet=book.addWorksheet('Calculator',{views:[{showGridLines:false}],pageSetup:{fitToPage:true,fitToWidth:1,fitToHeight:1}});
    sheet.columns=[{width:35},{width:tool.id==='colour-value'?40:28},{width:16}];
    const fill=color=>({type:'pattern',pattern:'solid',fgColor:{argb:'FF'+color}});
    function row(n,items,background,foreground,bold=false){
      const line=sheet.getRow(n);
      line.height=25;
      items.forEach((item,i)=>{
        const cell=line.getCell(i+1);
        cell.value=item;
        cell.fill=fill(background);
        cell.font={name:'Calibri',size:11,bold,color:{argb:'FF'+foreground}};
        cell.alignment={vertical:'middle',indent:1,horizontal:i===1?'right':'left'};
      });
    }
    function title(n,text,bg,fg){
      sheet.mergeCells('A'+n+':C'+n);
      row(n,[text],bg,fg,true);
    }
    title(1,'MagicSmoke   /   '+tool.title,'28244F','FFFFFF');
    title(2,'Edit the blue cells. Results update automatically.','EFEDFF','4434A8');
    row(4,['INPUT','VALUE','UNIT'],'5543DB','FFFFFF',true);
    const inputs=special?special.inputs:tool.fields.map(([name,,unit],i)=>[name,values[i],unit]);
    inputs.forEach(([name,value,unit,list],i)=>{
      row(inputStart+i,[name,value,unit],'F6F7FC','253049');
      const cell=sheet.getCell('B'+(inputStart+i)), kind=tool.fields[i]?.[3];
      cell.fill=fill('DCEEFF');
      cell.font={bold:true,color:{argb:'FF135597'}};
      // Text keeps markings such as 000 and 1002 as they are.
      if(typeof value==='string'&&unit!=='optional') cell.numFmt='@';
      if(list) cell.dataValidation={type:'list',allowBlank:unit==='optional',formulae:['"'+list.join(',')+'"'],showErrorMessage:true,error:'Choose from the list for '+name+'.'};
      else if(typeof value==='number'&&unit!=='optional'&&kind!=='signed') cell.dataValidation={type:'decimal',operator:allowsZero(kind)?'greaterThanOrEqual':'greaterThan',
        formulae:[0],showErrorMessage:true,error:'Check the allowed range for '+name+'.'};
    });
    row(13,['RESULT','CALCULATED','UNIT'],'28244F','FFFFFF',true);
    let rows;
    if(special){
      codeSheet(book);
      special.helpers.forEach((formula,i)=>sheet.getCell('E'+(i+1)).value={formula});
      sheet.getColumn(5).hidden=true;
      const known=Object.fromEntries(results.map(([name,value])=>[name.replace(/^Usual t/,'T'),value]));
      rows=special.rows.map(([name,unit,formula])=>[name,known[name]??'none',unit,formula]);
    }else if(tool.id==='series') rows=finder(book,sheet,values[0],series,rule);
    else {
      const expr=expressions(tool.id);
      if(['78xx','79xx'].includes(tool.id)&&results.length===3){
        results[0]=['Output voltage','Insufficient input','V'];
        results.push(['Power loss','Insufficient input','W'],['Efficiency','Insufficient input','%']);
      }
      if(expr.length!==results.length) throw Error('Incomplete result list');
      rows=results.map(([name,result,unit],i)=>[name,result,unit,compile(expr[i])]);
    }
    // Data validation can be bypassed by pasting. Guard result formulas too.
    const constraints={
      'divider-out':'b+c>0','divider-3':'b+c+d>0',trace:'1+0.00393*(b+e-20)>0',wire:'2*e*c*b/d/1000<a',battery:'c<=100',
      divider:'a>b',led:'a>b','design-non':'a>1','sk-low':'d<2*c','sk-high':'d<2*c',
      comparator:'c<d','schmitt-inv':'a<b','schmitt-non':'a<b',log:'e>-273.15',antilog:'e>-273.15',
      window:'b<c',triangle:'d<c',bandwidth:'b>=1','design-astable':'b>50,b<100','design-pwm':'b<100',
      bistable:'b>=0,c>=0,b<=a,c<=a',vco:'b<a',divider555:'b=INT(b),b>=2',
      'control-pulse':'b<a,-c*d*LN(1-b/a)*e<1000000','design-317':'a>c','design-337':'a>c',
      ldo:'a>b',source:'a>c/1000',lift:'b>a',thermal:'a>=b',sink:'(c-b)/a>d+e',
      tl431:'a>b','shunt-feed':'b>=a,a>c'
    };
    // Optional parts come last and may be cleared. An empty cell counts as zero.
    const required=tool.fields.filter(([,,,kind])=>kind!=='optional').length;
    const checks=['COUNT(B5:B'+(inputStart+required-1)+')='+required];
    tool.fields.forEach(([,,,kind],i)=>{
      if(kind!=='signed') checks.push('B'+(inputStart+i)+(allowsZero(kind)?'>=0':'>0'));
    });
    if(constraints[tool.id]) checks.push(compile(constraints[tool.id]));
    rows.forEach(([label,result,unit,expr],i)=>{
      const formula='IFERROR('+(special?expr:'IF(AND('+checks.join(',')+'),'+expr+',"Check inputs")')+',"Check inputs")';
      row(resultStart+i,[label,{formula,result},unit],i%2?'F6F7FC':'EFEDFF','362D8D',true);
    });
    const hints=special?.hints||['Use the listed units. Percentage fields use 0 to 100.','Keep inputs within the operating limits of the calculator.'];
    hints.forEach((hint,i)=>title(20+i,hint,'F6F7FC','45526A'));
    return book;
  }
  return {build};
})();
if(typeof module!=='undefined') module.exports=calculatorBook;
