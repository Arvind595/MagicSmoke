'use strict';
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const read=name=>readFileSync(join(__dirname,name),'utf8');
const html=read('index.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('style.css')+'</style>')
  .replace(/<script defer src="([\w.-]+)"><\/script>/g,(_,file)=>'<script>\n'+read(file)+'</script>');
// Inline scripts need the document to be parsed first.
const scripts=html.match(/<script>[\s\S]*?<\/script>/g);
process.stdout.write(html.replace(/<script>[\s\S]*?<\/script>/g,'')
  .replace('</body>',()=>scripts.join('\n')+'\n</body>'));
