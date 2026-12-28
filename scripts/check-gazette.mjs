// Compares Extraordinary Gazette records with their own PDFs, straight from the Gazette's site. Fixed rules, no AI, no database, no Worker time
// apart from the list itself. One PDF may hold several records; it is fetched once.
// node scripts/check-gazette.mjs <year[,year]> [--part=1/2] [--sample=20] [--minutes=50] [--gap=1000] [--out=dir] [--texts=dir] [--why=file]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {pathToFileURL} from 'node:url';
import {checkDocument,rules} from './check-documents.mjs';
import {tidy} from './read-documents.mjs';
const SITE='https://tamil-nadu-data-watch.tndatawatch.workers.dev',HOST='https://stationeryprinting.tn.gov.in/',AGENT='TamilNaduDataWatch/1.0 (public-interest records explorer)';
const MOST_PAGES=60,OCR_PAGES=2,MOST_BYTES=40e6,sleep=ms=>new Promise(ok=>setTimeout(ok,ms)),hash=s=>createHash('sha256').update(s).digest('hex');
const run=async(cmd,args)=>(await promisify(execFile)(cmd,args.map(String),{encoding:'utf8',maxBuffer:64e6,timeout:60000,killSignal:'SIGKILL',env:{...process.env,OMP_THREAD_LIMIT:'1'}})).stdout;
export async function listYear(year){
  const out=[];for(let after=0;;){
    const r=await fetch(`${SITE}/api/records?group=gazette&kind=extraordinary&from=${year}-01-02&to=${year}-12-31&export=1&limit=500&after=${after}`,{headers:{'User-Agent':AGENT},signal:AbortSignal.timeout(60000)});
    if(!r.ok)throw Error('List HTTP '+r.status);const x=await r.json();out.push(...x.results);if(x.results.length<500||!(x.after>after))return out;after=x.after}}
// The whole text layer in one step. Only a file without one goes through text recognition, and then only its first pages.
export async function readGazette(file,work){
  const text=await run('pdftotext',['-layout','-l',MOST_PAGES,file,'-']),pages=text.split('\f').slice(0,-1).map((t,i)=>({page:i+1,method:'text',text:tidy(t)}));
  if(!pages.length)throw Error('no pages');
  for(const p of pages.slice(0,OCR_PAGES))if(p.text.replace(/\s/g,'').length<60){const base=path.join(work,'p'+p.page);await run('pdftoppm',['-r','300','-gray','-png','-singlefile','-f',p.page,'-l',p.page,file,base]);p.method='ocr';p.text=tidy(await run('tesseract',[base+'.png','stdout','-l','eng+tam','--psm','4']))}
  return pages.filter(p=>p.text)}
const squeeze=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
// For the measurement only: whether the notification number that the list gives stands in the document.
function notice(r,pages){const m=(r.goReference||'').match(/Notification\s*No\.?\s*([IVX]+[^\s.]*?\/(?:19|20)\d\d)/i);return !m||!pages?null:squeeze(pages.map(p=>p.text).join(' ')).includes(squeeze(m[1]))}
export async function main(argv,began=Date.now()){
  const opt=Object.fromEntries(argv.slice(1).map(a=>a.replace(/^--/,'').split('='))),[part,parts]=(opt.part||'1/1').split('/').map(Number),until=began+(+opt.minutes||50)*60000,gap=Math.max(1000,+opt.gap||1000),t=rules(),today=new Date(Date.now()+19800000).toISOString().slice(0,10),stats={},whys=[];
  let next=0,bad=0,stop='';
  for(const year of argv[0].split(',')){
    const list=await listYear(year),bySource=new Map();for(const r of list)if(r.source?.startsWith(HOST)&&/\.pdf$/i.test(r.source))bySource.set(r.source,[...bySource.get(r.source)||[],r]);
    let sources=[...bySource.keys()].sort().filter(s=>parseInt(hash(s).slice(0,8),16)%parts===part-1);if(+opt.sample){const step=Math.max(1,sources.length/+opt.sample);sources=Array.from({length:Math.min(+opt.sample,sources.length)},(_,i)=>sources[Math.floor(i*step)])}
    const rows=[],n={listed:list.length,files:sources.length,fetched:0,bytes:0,read_ms:0,fetch_ms:0,ocr:0,left:0,official:0,partial:0,conflict:0,unread:0};stats[year]=n;
    for(const source of sources){
      if(stop||Date.now()>until){n.left++;continue}
      const saved=opt.texts&&path.join(opt.texts,hash(source).slice(0,24)+'.json');let pages=null,why='';try{pages=JSON.parse(fs.readFileSync(saved,'utf8'))}catch{}
      if(!pages){const work=fs.mkdtempSync(path.join(os.tmpdir(),'gaz-'));
        try{
          await sleep(Math.max(0,next-Date.now()));next=Date.now()+gap;const t0=Date.now();
          const pdf=await fetch(source,{headers:{'User-Agent':AGENT},signal:AbortSignal.timeout(60000)});n.fetched++;
          if([401,403,429].includes(pdf.status)){stop='refused with HTTP '+pdf.status;throw Error('HTTP '+pdf.status)}
          if(pdf.status>=500)bad++;else bad=0;if(!pdf.ok)throw Error('HTTP '+pdf.status);if(+pdf.headers.get('content-length')>MOST_BYTES){await pdf.body.cancel();throw Error('too large')}
          const body=Buffer.from(await pdf.arrayBuffer()),t1=Date.now();n.fetch_ms+=t1-t0;n.bytes+=body.length;if(body.subarray(0,1024).indexOf('%PDF-')<0)throw Error('not a PDF');
          const file=path.join(work,'d.pdf');fs.writeFileSync(file,body);pages=await readGazette(file,work);n.read_ms+=Date.now()-t1;if(saved){fs.mkdirSync(opt.texts,{recursive:true});fs.writeFileSync(saved,JSON.stringify(pages))}
        }catch(e){why=String(e.cause?.code||e.message).slice(0,60);if(!/^HTTP|PDF|large|pages/.test(why))bad++;if(bad>=5)stop='five failures in a row'}finally{fs.rmSync(work,{recursive:true,force:true})}}
      if(pages?.some(p=>p.method==='ocr'))n.ocr++;
      for(const r of bySource.get(source)){const c=pages?checkDocument(r,pages,t):{s:'unread',why};n[c.s]++;rows.push({id:r.id,rev:r.rev,on:today,...c});
        if(opt.why&&c.s!=='official')whys.push({id:r.id,ref:r.ref,title:r.title,go:r.goReference,date:r.date,issue:r.issueNumber,source,...c,notice:notice(r,pages),pages:pages?.length,top:pages?.[0]?.text.slice(0,c.s==='conflict'?1300:700)})}}
    if(opt.out){fs.mkdirSync(opt.out,{recursive:true});fs.writeFileSync(path.join(opt.out,year+'-'+part+'.json'),'[\n'+rows.map(x=>JSON.stringify(x)).join(',\n')+'\n]\n')}
    console.log(year,JSON.stringify(n),stop)}
  if(opt.why)fs.writeFileSync(opt.why,JSON.stringify({stop,seconds:Math.round((Date.now()-began)/1000),stats,rows:whys},null,1));
  // A refusal or a site that is down: the workflow asks it nothing more today.
  if(stop)process.exitCode=3;return stats}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)await main(process.argv.slice(2));
