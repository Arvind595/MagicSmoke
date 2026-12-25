'use strict';

// One row per displayed equation. Lowercase letters refer to the calculator
// fields in order, in their displayed units. The finder adds the preferred value.
// A function returns the expression for the current inputs, or nothing when the equation does not apply to them.
const equationExports=(()=>{
  const codes=typeof module==='undefined'?markings:require('./markings');
  const cutoff=['1000000/(2*PI()*a*b)','Hz'];
  const gain=['1+d/c','V/V'];
  const lowTime=['b*c*LN(2)/1000','ms'];
  const discharge=['1000000*(1-b/100)/(a*c*LN(2))','kΩ'];
  const filter=[cutoff,gain], sk=[cutoff,gain,['1/(2-d/c)','']];
  const power=[['IF(a-b<e,"Insufficient input",((a-b)*c+a*d)/1000)','W']];
  const adjust=[['(a-c)/(c/b+d/1000000)','Ω']];
  // Positions that are not fitted stay out of the copied formula.
  const fitted=(inputs,term)=>[...'abcde'].filter((_,i)=>inputs[i]>0).map(term).join('+');
  const sum=inputs=>fitted(inputs,x=>x), reciprocal=inputs=>'1/('+fitted(inputs,x=>'1/'+x)+')';
  // 0.0254² converts mil² to mm². The thickness is in µm.
  const area=k=>'(a/('+k+'*b^0.44))^(1/0.725)', trace=k=>['0.64516/c*'+area(k),'mm'];
  const twoDigits='(10*a+b)*10^c', threeDigits='(100*a+10*b+c)*10^d';
  // Digits and power of ten of the closest bands for a value in kΩ.
  const bands=(count,expr)=>([value])=>substitute(expr,codes.encode(1000*value,count));
  const rule=(kind,index)=>([text])=>{ const [first]=codes[kind](text); return first?.rule===index?first.sum:undefined; };
  const templates={
    colour:[[twoDigits,'Ω'],[twoDigits+'*d/100','Ω']],
    'colour-3':[[twoDigits,'Ω'],[twoDigits+'*20/100','Ω']],
    'colour-5':[[threeDigits,'Ω'],[threeDigits+'*e/100','Ω']],
    'colour-6':[[threeDigits,'Ω'],[threeDigits+'*e/100','Ω']],
    'colour-value':[[bands(4,twoDigits),'Ω','4 bands'],[bands(5,threeDigits),'Ω','5 bands']],
    smd:[[rule('resistor',0),'Ω','Digits'],[rule('resistor',1),'Ω','Decimal point'],[rule('resistor',2),'Ω','EIA-96']],
    'cap-code':[[rule('capacitor',0),'pF','Digits'],[rule('capacitor',1),'pF','Letter or point']],
    ohm:[['a/b','mA'],['a^2/b','mW']],
    'ohm-vi':[['a/b','kΩ'],['a*b','mW']],
    'ohm-ir':[['a*b','V'],['a^2*b','mW']],
    'ohm-pv':[['a/b','mA'],['b^2/a','kΩ']],
    'ohm-pi':[['a/b','V'],['a/b^2','kΩ']],
    'ohm-pr':[['SQRT(a*b)','V'],['SQRT(a/b)','mA']],
    series:[['(b-a)/a*100','%']],
    'r-series':[[sum,'kΩ']],'r-parallel':[[reciprocal,'kΩ']],
    'divider-out':[['d+(a-d)*c/(b+c)','V'],['b*c/(b+c)','kΩ']],
    divider:[['c*b/(a-b)','kΩ']],
    'divider-3':[['e+(a-e)*(c+d)/(b+c+d)','V'],['e+(a-e)*d/(b+c+d)','V']],
    led:[['1000*(a-b)/c','Ω']],
    'c-series':[[reciprocal,'nF']],'c-parallel':[[sum,'nF']],
    xc:[['1000000000/(2*PI()*a*b)','Ω']],
    xl:[['2*PI()*a*b/1000','Ω']],
    lc:[['1000000/(2*PI()*SQRT(a*b/1000))','Hz'],['SQRT(1000*a/b)/c',''],['1000000*c/(2*PI()*a)','Hz']],
    rc:[['b+(a-b)*EXP(-e*1000/(c*d))','V'],['c*d/1000','ms']],
    trace:[trace(0.048),trace(0.024),['1000*a*d*(1+0.00393*(b+e-20))/(58*0.64516*'+area(0.048)+')','mV']],
    wire:[['2*e*c*b/d/1000','V'],['2*e*c*b^2/d/1000','W']],
    battery:[['a*c/100/b','h']],
    inverting:[['-c/b','V/V'],['-c/b*a','V']],
    'non-inverting':[['1+c/b','V/V'],['(1+c/b)*a','V']],
    'design-inv':[['a*b','kΩ']],
    'design-non':[['(a-1)*b','kΩ']],
    buffer:[['a','V'],['a/b','mA']],
    summer:[['-e*(a/b+c/d)','V']],
    average:[['(1+f/e)*(a*d+c*b)/(b+d)','V']],
    difference:[['e+(a-b)*d/c','V']],
    instrument:[['(1+2*c/d)*f/e','V/V']],
    tia:[['c-a*b/1000','V']],
    'v-to-i':[['a/b','mA'],['a+(a/b)*c','V']],
    integrator:[['e-a*d*1000/(b*c)','V']],
    differentiator:[['-c*b*a/1000','V']],
    'low-pass':filter,'high-pass':filter,'sk-low':sk,'sk-high':sk,
    bandpass:[['1000000/(2*PI()*SQRT(a*b*c*d))','Hz'],['1000000/(2*PI())*(1/(a*b)+1/(c*d))','Hz']],
    notch:[cutoff],
    allpass:[['-360/PI()*ATAN(2*PI()*c*a*b/1000000)','°']],
    comparator:[['IF(a=b,"Indeterminate",IF(a>b,d,c))','V']],
    'schmitt-inv':[['c+(b-c)*d/(e+d)','V','Rising'],['c+(a-c)*d/(e+d)','V','Falling']],
    'schmitt-non':[['c+(c-a)*d/e','V','Rising'],['c+(c-b)*d/e','V','Falling']],
    rectify:[['a/PI()','V'],['2*a/PI()','V']],
    wien:[cutoff,['1+2*c/c','V/V']],
    relaxation:[['2*a*b*LN(1+2*c/d)/1000','ms'],['c/(c+d)','']],
    log:[['-d*8.617333262E-5*(273.15+e)*LN(1+a*1E9/(b*c))','V']],
    antilog:[['-b*c*1E-9*(EXP(a/(d*8.617333262E-5*(273.15+e)))-1)','V']],
    window:[['IF(OR(a=b,a=c),"At threshold",IF(a<b,"Below",IF(a>c,"Above","Inside")))','State']],
    peak:[['a*EXP(-d*1000/(b*c))','V']],
    'phase-shift':[['1000000/(2*PI()*a*b*SQRT(6))','Hz'],['29*a','kΩ']],
    triangle:[['1000000*c/(4*d*a*b)','Hz']],
    bandwidth:[['a*1000000/b','Hz'],['c*1000000/(2*PI()*d)','Hz']],
    astable:[['(a+b)*c*LN(2)/1000','ms'],lowTime],
    pwm:[['a*c*LN(2)/1000','ms'],lowTime],
    'design-astable':[['1000000*(2*b/100-1)/(a*c*LN(2))','kΩ'],discharge],
    'design-pwm':[['1000000*(b/100)/(a*c*LN(2))','kΩ'],discharge],
    mono:[['a*b*LN(3)/1000','ms']],
    'design-mono':[['1000*a/(b*LN(3))','kΩ']],
    'design-cap':[['1000*a/(b*LN(3))','nF']],
    bistable:[['b<a/3','TRUE/FALSE'],['c>2*a/3','TRUE/FALSE']],
    vco:[['(c+d)*e*LN((a-b/2)/(a-b))/1000','ms'],['d*e*LN(2)/1000','ms']],
    missing:[['b*c*LN(3)/1000','ms'],['b*c*LN(3)/1000-1000/a','ms']],
    ramp:[['2*a*c/(3*b)','ms']],
    symmetric:[['2*a*b*LN(2)/1000','ms']],
    divider555:[['1000*(b-0.5)/a','ms'],['1000000*(b-0.5)/(a*c*LN(3))','kΩ']],
    'control-pulse':[['-c*d*LN(1-b/a)/1000','ms'],['-c*d*LN(1-b/a)*e/10000','%']],
    lm317:[['c*(1+b/a)+d*b/1000000','V']],
    lm337:[['-(c*(1+b/a)+d*b/1000000)','V']],
    'design-317':adjust,'design-337':adjust,'78xx':power,'79xx':power,
    ldo:[['c*(a/b-1)','kΩ']],
    source:[['1000*b/(a-c/1000)','Ω']],
    lift:[['(b-a)/(a/c+d/1000)','Ω']],
    thermal:[['e+((a-b)*c+a*d)*f/1000','°C']],
    sink:[['(c-b)/a-d-e','°C/W']],
    tl431:[['(a-b)/(b/c+d/1000)','kΩ']],
    'shunt-feed':[['1000*(a-c)/(d+e)','Ω']],
    'fixed-ldo':[['a-b/2000-c-d','V']]
  };

  // Only interpolate finite numeric literals. Preserve quoted Excel text.
  function substitute(expr,inputs){
    return expr.replace(/"[^"]*"|[a-z]/g,token=>{
      if(token.startsWith('"')) return token;
      const n=inputs[token.charCodeAt(0)-97];
      if(!Number.isFinite(n)) throw RangeError('Missing numeric input');
      const literal=String(n).replace('e','E');
      return n<0?'('+literal+')':literal;
    });
  }

  // Use the same scaled arithmetic for both numeric export formats.
  function numericTex(id,index,symbolic,expr,inputs,unit){
    const math=source=>source.replace(/\^\(([^()]+)\)|\^([\d.]+)/g,(_,group,n)=>'^{'+(group||n)+'}')
      .replace(/(\d+(?:\.\d+)?)E([+-]?\d+)/g,'{$1\\times 10^{$2}}')
      .replaceAll('PI()','\\pi ').replaceAll('LN','\\ln ').replaceAll('ATAN','\\arctan ')
      .replaceAll('SQRT','\\operatorname{sqrt}').replaceAll('EXP','\\exp ')
      .replaceAll('*','\\cdot ').replaceAll('/','\\div ')
      .replaceAll('(','\\left(').replaceAll(')','\\right)');
    const sub=s=>math(substitute(s,inputs));
    if(id==='window') return sub('b<a<c');
    if(id==='comparator') return 'V_{\\mathrm{out}}=\\begin{cases}'+sub('d')+' & '+sub('a>b')+
      '\\\\'+sub('c')+' & '+sub('a<b')+'\\\\\\text{indeterminate} & '+sub('a=b')+'\\end{cases}';
    if(id==='bistable') return (index?'\\text{Reset if }':'\\text{Set if }')+math(expr);
    if(id==='78xx'||id==='79xx'){
      if(inputs[0]-inputs[1]<inputs[4]) return sub('a-b<e')+'\\quad\\text{Insufficient input}';
      expr=expr.slice(expr.lastIndexOf(',')+1,-1);
    }
    let lhs=symbolic.split('=')[0];
    if(id==='lm337') lhs='V_{\\mathrm{out}}';
    if(id.startsWith('schmitt-')) lhs=index?'V_{\\mathrm{fall}}':'V_{\\mathrm{rise}}';
    const units={'Ω':'\\Omega','kΩ':'\\mathrm{k}\\Omega','%':'\\%','°':'{}^\\circ'};
    const suffix=unit&&unit!=='V/V'?'\\,['+(units[unit]||'\\mathrm{'+unit+'}')+']':'';
    return lhs+suffix+'='+math(expr);
  }
  function exportsFor(tool,values,standard){
    const inputs=values&&[...values,standard];
    return templates[tool.id].map(([expr,unit,label],index)=>{
      let symbolic=tool.formula[index];
      if(tool.id.startsWith('schmitt-')){
        const high=tool.id==='schmitt-inv'?index===0:index===1;
        symbolic=tool.formula[0].replace('{th}',index?'{fall}':'{rise}')
          .replace('V_{\\mathrm{out}}',high?'V_H':'V_L');
      }
      const chosen=values&&typeof expr==='function'?expr(inputs):expr;
      if(!values||!chosen) return {symbolic,unit,label};
      const code=substitute(chosen,inputs);
      return {symbolic,unit,label,excel:'='+code,
        numeric:numericTex(tool.id,index,symbolic,code,inputs,unit)};
    });
  };
  exportsFor.expressions=id=>templates[id].map(row=>row[0]);
  return exportsFor;
})();
if(typeof module!=='undefined') module.exports=equationExports;
