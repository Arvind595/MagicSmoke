'use strict';
const {readFileSync}=require('node:fs');
const {join,dirname}=require('node:path');
const read=name=>readFileSync(join(__dirname,name),'utf8');
function stylesheet(file){
  return read(file).replace(/url\((fonts\/[\w-]+\.woff2)\)/g,(_,font)=>{
    const data=readFileSync(join(__dirname,dirname(file),font)).toString('base64');
    return 'url(data:font/woff2;base64,'+data+')';
  });
}
const scripts=[];
const html=read('index.html')
  .replace(/<link rel="(manifest|apple-touch-icon)"[^>]+>/g,'')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,file)=>'<style>\n'+stylesheet(file)+'</style>')
  .replace(/<script defer src="([^"]+)"><\/script>/g,(_,file)=>{
    scripts.push('<script>\n'+read(file).replace(/<\/script/gi,'<\\/script')+'\n</script>');
    return '';
  });
const license='<!-- KaTeX\n'+read('vendor/katex/LICENSE')+'\nExcelJS\n'+read('vendor/exceljs/LICENSE')+
  ['MathJax','jsPDF','DejaVu'].map(name=>'\n'+name+'\n'+read('vendor/pdf/'+name+'-LICENSE')).join('')+'-->';
process.stdout.write(html.replace('</body>',()=>license+'\n'+scripts.join('\n')+'\n</body>'));
