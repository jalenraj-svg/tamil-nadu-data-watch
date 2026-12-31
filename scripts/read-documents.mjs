// Reads the original PDFs of the day's priority announcements, then of the largest recent sanctions, page by page. No AI.
// node scripts/read-documents.mjs [limit]
// Text layer first; scanned pages go through OCR. A document already read is skipped without a download.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {pathToFileURL} from 'node:url';
const SITE='https://tamil-nadu-data-watch.tndatawatch.workers.dev',DIR='data/documents',MAX_PAGES=40;
// The workflow has 40 minutes, and installing and publishing need some of them: no document is started after 20, and one document gets at most 6.
const RUN_TIME=20*60000,DOC_TIME=6*60000,STEP_TIME=90000;
// The site does not publish personal contact or identity details, so the saved text drops them too.
export function redact(text){return text.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,'[email removed]').replace(/(?<![\d,.])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\d,])/g,'[phone removed]').replace(/(?<!\d)\d{4}[ -]?\d{4}[ -]?\d{4}(?!\d)/g,'[number removed]').replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g,'[number removed]')}
// Text recognition puts invisible joiners into Tamil words ("எண்\u200c.10"); they carry no meaning and would hide the word from a search.
export const tidy=t=>redact(t.replace(/[\f\u200B-\u200D\uFEFF]/g,'').replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim());
// Keep existing addresses. Slugging and shortening can give two different IDs one filename.
export function fileFor(id,dir=DIR,entries=[]){
  const base=id.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,100);
  const own=entries.find(e=>e.id===id)?.file;
  const suffix=createHash('sha256').update(id).digest('hex').slice(0,16);
  const first=base+'.json',other=base+'-'+suffix+'.json';
  const available=name=>{
    if(name==='index.json'||entries.some(e=>e.file===name&&e.id!==id))return false;
    const f=path.join(dir,name);
    return !fs.existsSync(f)||JSON.parse(fs.readFileSync(f,'utf8')).id===id;
  };
  for(const name of (own===other||fs.existsSync(path.join(dir,other))?[other,first]:[first,other]))
    if(available(name))return path.join(dir,name);
  throw Error('No free document filename for '+id);
}
export const alreadyRead=(saved,record,rev)=>!!saved&&saved.source===record.source&&saved.rev===rev;
// The file behind an unchanged link is asked for its size and date at most once a week. A figure the server does not give decides nothing.
export const checkDue=(saved,today)=>Date.parse(today)-Date.parse(saved.checked_on||saved.read_on||0)>=7*86400000;
export const fileFacts=h=>({size:+h.get('x-source-size')||null,modified:h.get('x-source-modified')||null});
// 'same', 'changed', or 'unknown' when nothing can be compared.
export function compareFile(saved,now){const pairs=[[saved.size,now.size],[saved.modified,now.modified]].filter(([a,b])=>a&&b);return !now.size&&!now.modified?'unknown':!pairs.length||pairs.some(([a,b])=>a!==b)?'changed':'same'}
// The site passes on files up to 15 MB at once. A larger one, up to 60 MB, is put together from parts; without parts the refusal (413) stands.
const PART=14e6,LARGEST=60e6;
export async function fetchPdf(url,ms=60000){
  const get=range=>fetch(url,{headers:range?{range}:{},signal:AbortSignal.timeout(ms)}),whole=await get();if(whole.status!==413)return whole;
  const parts=[];let at=0,stamp;
  for(;;){const p=await get('bytes='+at+'-'+(at+PART-1)),{size,modified}=fileFacts(p.headers);if(p.status!==206||!size||size>LARGEST||at&&modified!==stamp)return whole;
    stamp=modified;const b=Buffer.from(await p.arrayBuffer());parts.push(b);at+=b.length;if(!b.length)return whole;if(at>=size)return new Response(Buffer.concat(parts),{headers:p.headers})}
}
const run=async(cmd,args)=>(await promisify(execFile)(cmd,args.map(String),{encoding:'utf8',maxBuffer:64e6,timeout:STEP_TIME,killSignal:'SIGKILL',env:{...process.env,OMP_THREAD_LIMIT:'1'}})).stdout;
// New facts go before the text, so the head of a saved file stays readable.
export const withText=({text,...rest},add)=>({...rest,...add,text});
// Several pages at once, one processor each, which is faster than one page on all of them. "have" holds pages read on an earlier night.
// A page that cannot be read is named as such and does not stop the others. Pages left when the time is up are read next time.
// With "enough", pages are read one after another only until it says so: most facts of an order stand on its first page.
export async function readPdf(file,work,have=[],until=Infinity,workers=os.availableParallelism(),most=MAX_PAGES,enough=null){
  const total=+(await run('pdfinfo',[file])).match(/Pages:\s+(\d+)/)[1],pages=have.filter(p=>p.method!=='failed'),known=new Set(pages.map(p=>p.page)),todo=[];
  for(let n=1;n<=Math.min(total,most);n++)if(!known.has(n))todo.push(n);
  await Promise.all(Array.from({length:enough?1:Math.min(workers,todo.length)},async()=>{for(let n;!(enough&&pages.length&&enough(pages))&&Date.now()<until&&(n=todo.shift());)pages.push(await readPage(file,work,n))}));
  return {total,pages:pages.sort((a,b)=>a.page-b.page),more:todo.length};
}
const solid=t=>t.replace(/\s/g,'').length,wordsIn=t=>(t.match(/[A-Za-z]{3,}|[\u0B80-\u0BFF]{3,}/g)||[]).length;
// A text layer in an old Tamil font comes out as Latin letters without meaning. Real text has Tamil letters or common English words.
export function garbled(t){const tamil=(t.match(/[\u0B80-\u0BFF]/g)||[]).length,odd=(t.match(/[\uFFFD\uE000-\uF8FF]/g)||[]).length,latin=(t.match(/[A-Za-z]/g)||[]).length;
  return odd>solid(t)*.05||latin>=200&&tamil<latin*.05&&(t.match(/\b(?:the|of|and|to|for|in|no|dated?|government|department|orders?)\b/gi)||[]).length<5}
// An order's number at the beginning of a line, in English or Tamil. Used only to choose between two readings of one page.
const HEAD=/^[^\p{L}\p{N}\n]*(?:G\s?\.?\s?[O0]|அரசாணை)[^\n]{0,30}\d/imu;
async function recognise(file,base,n,dpi,layout){
  await run('pdftoppm',['-r',dpi,'-gray','-singlefile','-f',n,'-l',n,file,base]);
  return tidy(await run('tesseract',[base+'.pgm','stdout','-l','eng+tam','--psm',layout]))}
async function readPage(file,work,n){
  const base=path.join(work,'p'+n);let method='text';
  try{
    const layer=async how=>tidy(await run('pdftotext',[how,'-f',n,'-l',n,file,'-']));let text=await layer('-layout');
    if(solid(text)<60||garbled(text)){method='ocr';text=await recognise(file,base,n,300,4);
      // Few words: the page may lie on its side or stand in columns. Then the direction and the layout are found out first.
      if(wordsIn(text)<25)try{const again=await recognise(file,base,n,300,1);if(wordsIn(again)>wordsIn(text))text=again}catch{}}
    // Columns side by side can push the number into the middle of a line; read in the file's own order it begins one.
    else if(n===1&&!HEAD.test(text)){const raw=await layer('-raw');if(HEAD.test(raw)&&solid(raw)>=solid(text)*.9)text=raw}
    return {page:n,method,text};
  }catch{return {page:n,method:'failed',text:''}}finally{fs.rmSync(base+'.pgm',{force:true})}
}
// Figures, order numbers and dates exactly as they stand on a page, for a person to check. The site never shows them.
// Nothing is worked out: an amount that cannot be read safely, or whose unit is garbled, has no value, and none is called the total.
export function findCandidates(pages,{MONEY,rupees}){
  const amounts=[],numbers=[],dates=[],add=(list,most,x)=>{if(list.length<most&&!list.some(y=>y.page===x.page&&y.text===x.text))list.push(x)},one=t=>t.replace(/\s+/g,' ').trim();
  for(const {page,method,text} of pages){
    for(const m of text.matchAll(new RegExp(MONEY.source,'gi'))){const garbled=!m[2]&&/^\s*(?:கோ|இல|லட|cr|la[kc])/i.test(text.slice(m.index+m[0].length)),value=garbled?null:rupees(m[1],m[2],text.slice(m.index+m[0].length));if(m[2]||garbled||value>=1000)add(amounts,60,{text:one(m[0]),value,page,method,near:one(text.slice(Math.max(0,m.index-60),m.index+m[0].length+40))})}
    for(const m of text.matchAll(/(?<![a-z])G\s?\.?\s?[O0]\s?\.?\s?\(?\s?(?:M\.?s|R\.?t|[1-4]?\s?D|P)?\.?\s?\)?\s?\.?\s?No\s?\.?\s?\d+/gi))add(numbers,20,{text:one(m[0]),page,method});
    for(const m of text.matchAll(/(?:dated?|நாள்)\s*[:.]?\s*(\d{1,2})[.\/-](\d{1,2})[.\/-]((?:19|20)\d\d)(?!\d)/gi)){const d=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');if(new Date(d+'T00:00:00Z').toJSON()?.slice(0,10)===d)add(dates,20,{text:one(m[0]),value:d,page,method})}
  }
  return {status:'for review, not confirmed',amounts,numbers,dates};
}
export async function main(limit,began=Date.now(),wait=20000){
  const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('src/shared.js','utf8')+fs.readFileSync('src/server/amounts.js','utf8')+';globalThis.s={revision,MONEY,rupees}',ctx);const {revision}=ctx.s;
  const answer=await fetch(SITE+'/api/priority');if(!answer.ok)throw Error('Priority list HTTP '+answer.status);
  // The limit counts documents fetched, not those already read.
  const found=await answer.json(),seen=new Set(),list=[...found.results,...found.sanctions||[]].filter(r=>r.source&&!seen.has(r.id)&&seen.add(r.id)),tally={read:0,skipped:0,failed:0,left:0};let fetched=0,silent=0;fs.mkdirSync(DIR,{recursive:true});
  for(const r of list){
    const file=fileFor(r.id),rev=r.rev||revision(r);let saved=null;try{saved=JSON.parse(fs.readFileSync(file,'utf8'))}catch{}
    const today=new Date().toISOString().slice(0,10),save=x=>fs.writeFileSync(file,JSON.stringify(x,null,1)+'\n');
    if(alreadyRead(saved,r,rev)&&!saved.more){
      if(!saved.candidates){const c=findCandidates(saved.text,ctx.s);if(c.amounts.length||c.numbers.length||c.dates.length)save(saved=withText(saved,{candidates:c}))}
      let state='unknown';if(checkDue(saved,today))try{const h=await fetch(SITE+'/api/priority/'+encodeURIComponent(r.id)+'.pdf?rev='+encodeURIComponent(rev),{method:'HEAD',signal:AbortSignal.timeout(30000)});if(h.ok)state=compareFile(saved,fileFacts(h.headers))}catch{}
      if(state==='same')save(withText(saved,{checked_on:today}));if(state!=='changed'){tally.skipped++;continue}
    }
    // Three documents in a row without an answer: the source is down, so the rest waits for tomorrow.
    if(fetched>=limit||silent>=3||Date.now()-began>RUN_TIME){tally.left++;continue}
    fetched++;const work=fs.mkdtempSync(path.join(os.tmpdir(),'doc-'));
    try{
      let pdf;silent++;for(let t=0;t<3;t++){if(t)await new Promise(ok=>setTimeout(ok,wait*t));try{pdf=await fetchPdf(SITE+'/api/priority/'+encodeURIComponent(r.id)+'.pdf?rev='+encodeURIComponent(rev));if(pdf.status<500)break}catch(e){if(t===2)throw e}}if(pdf?.status<500)silent=0;if(!pdf?.ok){if(!silent)fetched--;throw Error('HTTP '+pdf?.status)} // refused at once: another document takes its place
     
      const body=Buffer.from(await pdf.arrayBuffer());if(body.subarray(0,5).toString()!=='%PDF-')throw Error('not a PDF');
      const sha256=createHash('sha256').update(body).digest('hex'),facts={size:body.length,modified:fileFacts(pdf.headers).modified};
      if(saved?.sha256===sha256&&!saved.more){save(withText(saved,{ref:r.ref,date:r.date,source:r.source,rev,...facts,checked_on:today,...(saved.rev!==rev?{read_on:today}:{})}));tally.skipped++;continue}
      const local=path.join(work,'d.pdf');fs.writeFileSync(local,body);const again=saved?.sha256===sha256,{total,pages,more}=await readPdf(local,work,again?saved.text:[],Date.now()+DOC_TIME),good=pages.filter(p=>p.method!=='failed').length;if(!good&&pages.length)throw Error('no page could be read');
      if(saved&&!again)console.log('::warning::Document changed, check its published facts again: '+r.id);
      save({id:r.id,ref:r.ref,date:r.date,source:r.source,rev,sha256,...facts,...(again?saved.previous_sha256?{previous_sha256:saved.previous_sha256}:{}:saved?{previous_sha256:saved.sha256}:{}),pages:total,read:good,...(more?{more}:{}),read_on:today,note:'Machine-read text. OCR can misread figures: check the page before using one.',candidates:findCandidates(pages,ctx.s),text:pages});tally.read++;
    }catch(e){tally.failed++;console.log('::warning::Not read: '+r.id+' ('+e.message.slice(0,120)+')')}
    finally{fs.rmSync(work,{recursive:true,force:true})}
  }
  console.log(`Documents read ${tally.read}, unchanged ${tally.skipped}, failed ${tally.failed}, left for later ${tally.left}`);
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)await main(Math.min(15,+process.argv[2]||15));
