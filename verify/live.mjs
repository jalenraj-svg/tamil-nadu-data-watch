import fs from 'node:fs';import os from 'node:os';
import {rules,checkDocument} from '../scripts/check-documents.mjs';
import {readPdf} from '../scripts/read-documents.mjs';
const S='https://tamil-nadu-data-watch.tndatawatch.workers.dev',t=rules();
const rows=JSON.parse(fs.readFileSync('public/checks/2026-12.json'));
for(const id of ['go-fin-e-216-2026','go-fin-e-145-2026']){
  const j=await (await fetch(S+'/api/record/'+id)).json(),r=j.record||j;
  const pdf=await fetch(S+'/api/priority/'+id+'.pdf');fs.writeFileSync('d.pdf',Buffer.from(await pdf.arrayBuffer()));
  const {pages,total}=await readPdf('d.pdf',fs.mkdtempSync(os.tmpdir()+'/c-'),[],Date.now()+120000,1,8,()=>false);
  const old=rows.find(x=>x.id===id);
  console.log('RESULT|'+JSON.stringify({id,rev:old.rev,on:'2026-12-31',...checkDocument({...r,recordType:r.recordType||'go',amount:r.amount??null},pages,t,total)}));
  console.log('RESULT|# '+JSON.stringify({keys:Object.keys(r),ref:r.ref,date:r.date,rev:r.rev}));
}
