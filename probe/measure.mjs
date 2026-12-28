// Temporary: how long, how large, how readable. Full files stay on the runner and are deleted with it.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {createHash} from 'node:crypto';import {execFile} from 'node:child_process';import {promisify} from 'node:util';
import {tidy,readPdf} from '../scripts/read-documents.mjs';
const SITE='https://tamil-nadu-data-watch.tndatawatch.workers.dev',UA={'User-Agent':'TamilNaduDataWatch/1.0 (public-interest records explorer)'},plan=JSON.parse(fs.readFileSync('probe/plan.json','utf8')),dir=fs.mkdtempSync(path.join(os.tmpdir(),'pdf-')),out='probe/'+plan.name+'.json';
const run=async(c,a,o={})=>(await promisify(execFile)(c,a.map(String),{encoding:'utf8',maxBuffer:64e6,timeout:120000,env:{...process.env,OMP_THREAD_LIMIT:'1'},...o})).stdout,sha=b=>createHash('sha256').update(b).digest('hex').slice(0,16),bin={encoding:'buffer'};
const save=x=>fs.writeFileSync(out,JSON.stringify(x,null,1)+'\n');
let list;const deadline=Date.now()+50*60000;
for(;;){const a=await fetch(SITE+plan.list,{headers:UA});console.log('list',a.status);if(a.ok){list=(await a.json()).results;break}if(Date.now()>deadline){save({error:'list '+a.status});process.exit()}await new Promise(r=>setTimeout(r,60000))}
fs.writeFileSync('probe/'+plan.name+'-list.json',JSON.stringify(list));
const skip=new Set(plan.skip||[]),pool=list.filter(r=>!skip.has(r.id)&&(!plan.host||r.source.includes(plan.host)));
// Every k-th entry, so that the sample is not only the largest amounts.
const step=Math.max(1,Math.floor(pool.length/plan.most)),sample=pool.filter((_,i)=>i%step===0).slice(0,plan.most),res=sample.map((r,i)=>({...r,i}));
let next=0,bad=0;const t0=Date.now();
for(const [n,at] of plan.phases){const end=Math.min(res.length,next+n);await Promise.all(Array.from({length:at},async()=>{while(next<end&&bad<4){const r=res[next++];r.at=at;const url=SITE+'/api/priority/'+encodeURIComponent(r.id)+'.pdf';
  try{const s=Date.now(),x=await fetch(url,{headers:UA,signal:AbortSignal.timeout(90000)});r.http=x.status;r.first=Date.now()-s;r.sizeHeader=x.headers.get('x-source-size');r.modified=x.headers.get('x-source-modified');r.colo=x.headers.get('cf-ray')?.slice(-3);
    const b=Buffer.from(await x.arrayBuffer());r.ms=Date.now()-s;r.bytes=b.length;if(x.status!==200){r.body=b.toString().slice(0,100);if(x.status>=500)bad++;continue}bad=0;fs.writeFileSync(path.join(dir,r.i+'.pdf'),b);r.sha=sha(b);r.head=b.subarray(0,8).toString('latin1');r.linear=/\/Linearized/.test(b.subarray(0,1024).toString('latin1'))}catch(e){r.error=e.name+' '+e.message;bad++}save(res)}}))}
console.log('fetched in',Date.now()-t0);
const todo=res.filter(r=>r.sha);let done=0;const p0=Date.now();
await Promise.all(Array.from({length:os.availableParallelism()},async()=>{for(let r;r=todo.shift();){const f=path.join(dir,r.i+'.pdf');try{
  const info=await run('pdfinfo',[f]);r.pages=+info.match(/Pages:\s+(\d+)/)[1];r.producer=info.match(/Producer:\s+(.*)/)?.[1];r.size=info.match(/Page size:\s+(.*)/)?.[1];r.rot=info.match(/Page rot:\s+(.*)/)?.[1];r.text=[];
  const full={};
  for(let n=1;n<=Math.min(3,r.pages);n++){const p={page:n},png=path.join(dir,r.i+'-'+n);r.text.push(p);
    p.layout=tidy(await run('pdftotext',['-layout','-f',n,'-l',n,f,'-'])).slice(0,6000);
    full[n]=sha(await run('pdftoppm',['-r','40','-gray','-f',n,'-l',n,f],bin).catch(()=>''));
    if(p.layout.replace(/\s/g,'').length<60||n===1){let s=Date.now();await run('pdftoppm',['-r','300','-gray','-png','-singlefile','-f',n,'-l',n,f,png]);p.render=Date.now()-s;
      const v=[['psm4','4','eng+tam','300']];if(n===1)v.push(['psm3','3','eng+tam','300'],['eng4','4','eng','300'],['r200','4','eng+tam','200']);p.ocr={};{s=Date.now();await run('pdftoppm',['-r','300','-gray','-singlefile','-f',n,'-l',n,f,png+'-g']);p.pgm300=Date.now()-s;s=Date.now();await run('pdftoppm',['-r','200','-gray','-singlefile','-f',n,'-l',n,f,png+'-h']);p.pgm200=Date.now()-s}
      for(const [k,psm,l,dpi] of v){if(dpi!=='300')await run('pdftoppm',['-r',dpi,'-gray','-png','-singlefile','-f',n,'-l',n,f,png+'-'+dpi]);s=Date.now();const t=await run('tesseract',[png+(dpi==='300'?'':'-'+dpi)+'.png','stdout','-l',l,'--psm',psm]).catch(e=>'FAILED '+e.message.slice(0,80));p.ocr[k]={ms:Date.now()-s,t:tidy(t).slice(0,5000)}}
      if(n===1)p.osd=(await run('tesseract',[png+'.png','stdout','--psm','0']).catch(e=>'FAILED '+String(e.stderr||e.message).slice(0,120))).replace(/\s+/g,' ')}}
  {const s=Date.now(),x=await readPdf(f,dir+'/'+(fs.mkdirSync(dir+'/w'+r.i),'w'+r.i),[],Date.now()+120000,1,3);r.reader={ms:Date.now()-s,pages:x.pages.map(p=>({...p,text:p.text.slice(0,6000)}))}}
  // What a cut-off download would still give: the first pages drawn from a prefix, compared with the whole file.
  r.cut={};const b=fs.readFileSync(f);for(const k of [0.1,0.25,0.5,0.75])if(b.length>400000){const c=path.join(dir,r.i+'-cut.pdf');fs.writeFileSync(c,b.subarray(0,Math.floor(b.length*k)));let ok='';for(const n of Object.keys(full))ok+=sha(await run('pdftoppm',['-r','40','-gray','-f',n,'-l',n,c],bin).catch(()=>'x'))===full[n]?n:'-';r.cut[k]=ok}
  }catch(e){r.readError=e.message.slice(0,200)}done++;save(res)}}));
console.log('read',done,'in',Date.now()-p0,'on',os.availableParallelism());save(res);
