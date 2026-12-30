// Temporary: the official text of each order, for comparing stored readings. Never merged.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {readPdf} from '../scripts/read-documents.mjs';
const SITE='https://tamil-nadu-data-watch.tndatawatch.workers.dev',ids=JSON.parse(fs.readFileSync('verify/ids.json','utf8')),began=Date.now();
fs.mkdirSync('verify/text',{recursive:true});let ok=0,bad=[];
for(const id of ids){const out='verify/text/'+id+'.json';if(fs.existsSync(out)){ok++;continue}if(Date.now()-began>80*60000)break;
  const work=fs.mkdtempSync(path.join(os.tmpdir(),'v-'));
  try{const a=await fetch(SITE+'/api/priority/'+encodeURIComponent(id)+'.pdf',{signal:AbortSignal.timeout(90000)});if(!a.ok)throw Error('HTTP '+a.status);
    const b=Buffer.from(await a.arrayBuffer());if(b.subarray(0,5).toString()!=='%PDF-')throw Error('not a PDF');const f=path.join(work,'d.pdf');fs.writeFileSync(f,b);
    const r=await readPdf(f,work,[],Date.now()+4*60000,undefined,30);fs.writeFileSync(out,JSON.stringify({id,total:r.total,pages:r.pages.map(p=>({page:p.page,method:p.method,text:p.text}))}));ok++}
  catch(e){bad.push(id+': '+e.message.slice(0,60))}finally{fs.rmSync(work,{recursive:true,force:true})}}
console.log('RESULT|read '+ok+' of '+ids.length+', failed '+bad.length);for(const x of bad)console.log('RESULT|'+x);
