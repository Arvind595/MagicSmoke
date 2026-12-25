'use strict';

const calculatorBook=(()=>{
  const node=typeof module!=='undefined';
  const tools=node?require('./circuits'):circuits;
  const preferredValues=node?require('./series'):preferred;
  const equations=node?require('./exports'):equationExports;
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

  function build(tool,values,{series='E24',rule='nearest'}={}){
    const results=tools.calculate(tool,values);
    const lib=node?require('./vendor/exceljs/exceljs.min.js'):ExcelJS;
    const book=new lib.Workbook();
    book.creator='MagicSmoke';
    book.calcProperties.fullCalcOnLoad=true;
    const sheet=book.addWorksheet('Calculator',{views:[{showGridLines:false}],pageSetup:{fitToPage:true,fitToWidth:1,fitToHeight:1}});
    sheet.columns=[{width:35},{width:28},{width:16}];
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
    tool.fields.forEach(([name,,unit,kind],i)=>{
      row(inputStart+i,[name,values[i],unit],'F6F7FC','253049');
      const cell=sheet.getCell('B'+(inputStart+i));
      cell.fill=fill('DCEEFF');
      cell.font={bold:true,color:{argb:'FF135597'}};
      if(kind!=='signed') cell.dataValidation={type:'decimal',operator:allowsZero(kind)?'greaterThanOrEqual':'greaterThan',
        formulae:[0],showErrorMessage:true,error:'Check the allowed range for '+name+'.'};
    });
    row(13,['RESULT','CALCULATED','UNIT'],'28244F','FFFFFF',true);
    let rows;
    if(tool.id==='series') rows=finder(book,sheet,values[0],series,rule);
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
      const formula='IFERROR(IF(AND('+checks.join(',')+'),'+expr+',"Check inputs"),"Check inputs")';
      row(resultStart+i,[label,{formula,result},unit],i%2?'F6F7FC':'EFEDFF','362D8D',true);
    });
    title(20,'Use the listed units. Percentage fields use 0 to 100.','F6F7FC','45526A');
    title(21,'Keep inputs within the operating limits of the calculator.','F6F7FC','45526A');
    return book;
  }
  return {build};
})();
if(typeof module!=='undefined') module.exports=calculatorBook;
