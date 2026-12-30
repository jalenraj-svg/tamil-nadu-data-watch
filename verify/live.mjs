import fs from 'node:fs';import {execFileSync} from 'node:child_process';
const S='https://tamil-nadu-data-watch.tndatawatch.workers.dev';
for(const id of ['go-fin-e-216-2026','go-fin-e-145-2026','go-trans-e-124-2024','go-envfor-e-71-ms-2024','go-hfw-e-289-2024','go-env-e-139-ms-2024','go-schedu-t-213-2025']){
  const r=await fetch(S+'/api/priority/'+id+'.pdf');console.log('RESULT|== '+id+' '+r.status);if(!r.ok)continue;
  fs.writeFileSync('d.pdf',Buffer.from(await r.arrayBuffer()));
  let t='';try{t=execFileSync('pdftotext',['-l','1','-layout','d.pdf','-']).toString()}catch{}
  if(t.trim().length<100){execFileSync('pdftoppm',['-r','200','-png','-f','1','-l','1','d.pdf','pg']);const f=fs.readdirSync('.').find(x=>/^pg.*png$/.test(x));t=execFileSync('tesseract',[f,'-','-l','eng+tam']).toString();fs.rmSync(f);console.log('RESULT|(recognised)')}
  for(const l of t.split('\n').filter(x=>x.trim()).slice(0,22))console.log('RESULT|'+l.trim().slice(0,160));
}
