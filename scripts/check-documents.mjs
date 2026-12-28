// Compares official records with their own PDFs: number, date, amount and subject. Fixed rules, no AI.
// node scripts/check-documents.mjs [most a day], or "today" for the number already compared today. Results go to public/checks/YYYY-MM.json, one line each; the site's "checks" job reads them.
// A link that opens proves nothing here: only facts found in the document's own text count.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {pathToFileURL} from 'node:url';
import {server,shared} from './assemble.mjs';
import {readPdf,fileFor,fetchPdf} from './read-documents.mjs';
import {datesIn,datedLine,headings} from './headings.mjs';
export {datesIn};
const SITE='https://tamil-nadu-data-watch.tndatawatch.workers.dev',DIR='public/checks',PAGES=3,DOC_TIME=2*60000,DAY_MOST=600;
// Measured on 28 December 2026: a document takes 2 seconds to fetch and 4 seconds of one processor for each page read. The source is asked by two
// readers at a time, each at most once every two seconds; the processors read meanwhile, so more machines would only wait for the source.
const AT_ONCE=2,PAUSE=2000;
export function rules(){const c=vm.createContext({URL,URLSearchParams,TextEncoder,btoa,atob,console});vm.runInContext('const PAGE="";'+shared()+server().replace(/export default/,'globalThis.w=')+';globalThis.t={goKey,MONEY,rupees,titleWords}',c);return c.t}
const letters=s=>String(s).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,'');
// ok: the document says the same. differs: it clearly says something else. missing: not found, which proves nothing. none: the record states no such fact.
export function checkDocument(r,pages,t){
  const read=pages.filter(p=>p.method!=='failed'&&p.text),first=read.find(p=>p.page===1),out={ref:'missing',date:'missing',amount:r.amount==null?'none':'missing',subject:'missing'};
  if(!first)return {s:'unread',f:out};
  const year=r.date.slice(0,4),all=read.map(p=>p.text).join('\n'),top=first.text.split(/\n\s*(?:Read|ORDER|படிக்க\S*|பார்வை|ஆணை)\s*[:;]?\s*\n?/)[0].slice(0,4000),ocr=read.some(p=>p.method==='ocr'),extra={};
  const sure=n=>!ocr||n>=2; // one recognised page can be misread; the same reading on two pages is taken as what is printed
  if(r.edition==='extraordinary'){
    const no=first.text.match(/\bNo\.?\s*(\d+)\s*[\])|]/)?.[1],d=datesIn(first.text.slice(0,1500))[0]?.v;
    if(no)out.ref=+no===r.issueNumber?'ok':ocr?'missing':'differs';if(d)out.date=d===r.date?'ok':ocr?'missing':'differs';
  }else if(r.recordType==='letter'){
    const n=letters(r.ref).replace(/^\p{L}+/u,'');if(n.length>=4&&letters(top).includes(n))out.ref='ok';if(datesIn(top).some(x=>x.v===r.date))out.date='ok';
  }else{
    const key=t.goKey(r.ref,year),heads=headings(first.text,year,t),own=heads.filter(x=>!x.unsure),h=own.find(x=>x.key===key)||own[0],again=read.flatMap(p=>headings(p.text,year,t)).filter(x=>!x.unsure);
    // Only the series could not be read: number and date agree, which confirms the date and leaves the reference open.
    if(key&&h?.key!==key&&heads.some(x=>x.unsure&&x.key.split('-')[1]===key.split('-')[1]&&x.date===r.date))out.date='ok';
    else if(key&&h){const [s,n]=key.split('-'),[s2,n2]=h.key.split('-'),seen=again.filter(x=>x.key===h.key).length;
      out.ref=n===n2&&(s===s2||s==='x'||s2==='x')?'ok':sure(seen)?'differs':'missing';if(out.ref==='differs')extra.docRef=h.ref;
      if(h.date){const same=again.filter(x=>x.key===h.key&&x.date===h.date).length;out.date=h.date===r.date||r.date.length===4&&h.date.startsWith(r.date)?'ok':sure(same)?'differs':'missing';if(out.date==='differs')extra.docDate=h.date}
      else if(out.ref==='ok'&&datedLine(top)===r.date)out.date='ok'}
  }
  if(r.amount!=null)for(const m of all.matchAll(new RegExp(t.MONEY.source,'gi'))){const v=t.rupees(m[1],m[2]);if(v!=null&&Math.abs(v-r.amount)<1){out.amount='ok';break}}
  const words=t.titleWords(r.title),there=t.titleWords(all);let n=0;for(const w of words)if(there.has(w))n++;if(words.size&&n/words.size>=.6)out.subject='ok';
  const f=Object.values(out),s=f.includes('differs')?'conflict':f.every(x=>x==='ok'||x==='none')?'official':out.ref==='ok'||out.date==='ok'&&out.subject==='ok'?'partial':'unread';
  return {s,f:out,m:ocr?'ocr':'text',...extra};
}
// How many documents were really compared on a day; a day on which the source was down does not count.
export const madeOn=(rows,day)=>rows.filter(x=>x.on===day&&x.s!=='unread').length;
const indianDay=()=>new Date(Date.now()+19800000).toISOString().slice(0,10),fileOf=(day,dir=DIR)=>path.join(dir,day.slice(0,7)+'.json'),stored=f=>{try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch{return []}};
// One document. The pages are read one after another until all facts are found: most orders state them on the first page.
async function compare(r,t,ask,work){
  try{const s=JSON.parse(fs.readFileSync(fileFor(r.id),'utf8'));if(s.rev===r.rev&&s.source===r.source)return checkDocument(r,s.text,t)}catch{}
  const pdf=await ask(SITE+'/api/priority/'+encodeURIComponent(r.id)+'.pdf');if(!pdf.ok)throw Object.assign(Error('HTTP '+pdf.status),{again:pdf.status>=500&&pdf.status!==503});
  if(pdf.body.subarray(0,5).toString()!=='%PDF-')throw Error('not a PDF');
  const local=path.join(work,'d.pdf');fs.writeFileSync(local,pdf.body);
  const b=Date.now(),pages=(await readPdf(local,work,[],Date.now()+DOC_TIME,1,PAGES,pages=>checkDocument(r,pages,t).s==='official')).pages,res=checkDocument(r,pages,t);
  fs.mkdirSync('probe/texts',{recursive:true});fs.appendFileSync('probe/pages.txt',[r.id,pages.length,Date.now()-b,pdf.body.length,res.s].join('\t')+'\n');if(res.s!=='official')fs.writeFileSync('probe/texts/'+fileFor(r.id).split('/').pop(),JSON.stringify({r,res,pages},null,1));return res}
export async function main(limit,minutes=40,{pause=PAUSE,readers=os.availableParallelism()+AT_ONCE,dir=DIR}={}){
  const began=Date.now(),t=rules(),today=indianDay(),file=fileOf(today,dir);fs.mkdirSync(dir,{recursive:true});let rows=stored(file);
  const answer=await fetch(SITE+'/api/documents-to-check');if(answer.status===503||answer.status===404){console.log('No list of documents yet');return}if(!answer.ok)throw Error('List HTTP '+answer.status);
  // The same version of a record is not compared twice, unless it could not be read before. The limit is for the whole day, however many runs it has.
  const done=new Set(rows.filter(x=>x.s!=='unread'||x.on===today).map(x=>x.id+x.rev)),list=(await answer.json()).results.filter(r=>!done.has(r.id+r.rev)).slice(0,Math.max(0,limit-rows.filter(x=>x.on===today).length)),tally={},stats={fetched:0,failed:0,fetchMs:0,bytes:0},retried=new Set();let silent=0,refused=0,left=0,stop=false;
  // Two refusals in a row, or six documents without an answer, end the night. A place at the source is free again only when its pause is over.
  const places=Array.from({length:AT_ONCE},()=>Promise.resolve());let turn=0;
  const ask=url=>{const i=turn++%AT_ONCE,mine=places[i].then(async()=>{if(stop)throw Object.assign(Error('stopped'),{stopped:true});const s=Date.now();
      try{const x=await fetchPdf(url),body=Buffer.from(await x.arrayBuffer());refused=x.status===503||x.status===429?refused+1:0;silent=x.status<500?0:silent+1;x.ok?stats.fetched++:stats.failed++;stats.bytes+=body.length;return {ok:x.ok,status:x.status,body,wait:pause-(Date.now()-s)}}
      catch(e){silent++;stats.failed++;throw Object.assign(e,{again:true})}finally{stats.fetchMs+=Date.now()-s;if(silent>=6||refused>=2)stop=true}});
    places[i]=mine.then(x=>new Promise(ok=>setTimeout(ok,Math.max(0,x.wait))),()=>new Promise(ok=>setTimeout(ok,pause)));return mine};
  const save=()=>fs.writeFileSync(file,'[\n'+rows.map(x=>JSON.stringify(x)).join(',\n')+'\n]\n');
  await Promise.all(Array.from({length:readers},async()=>{for(let r;r=list.shift();){
    if(stop||Date.now()-began>minutes*60000){left++;continue}
    const work=fs.mkdtempSync(path.join(os.tmpdir(),'chk-'));let result;
    try{result=await compare(r,t,ask,work)}catch(e){
      if(e.stopped){left++;continue}
      // A source that did not answer is asked once more, after all the others.
      if(e.again&&!retried.has(r.id)){retried.add(r.id);list.push(r);continue}
      result={s:'unread',why:e.message.slice(0,60)}}
    finally{fs.rmSync(work,{recursive:true,force:true})}
    tally[result.s]=(tally[result.s]||0)+1;rows=rows.filter(x=>x.id!==r.id);rows.push({id:r.id,rev:r.rev,on:today,...result});save()}}));
  console.log('Compared with the document:',JSON.stringify({...tally,left,...stats,seconds:Math.round((Date.now()-began)/1000)}));
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
  if(process.argv[2]==='today')console.log(madeOn(stored(fileOf(indianDay())),indianDay()));
  else await main(Math.min(DAY_MOST,+process.argv[2]||DAY_MOST),+process.env.CHECK_MINUTES||40)}
