// Compares Extraordinary Gazette entries with their own PDFs, straight from the Gazette's site. Fixed rules, no AI, no database, no Worker time
// apart from the list itself. One PDF may hold several entries; it is fetched once. Results are static files, public/checks/gazette/YYYY.txt.
// node scripts/check-gazette.mjs <new | year[,year]> [--files=150] [--minutes=15] [--gap=1000] [--static=dir] [--texts=dir] [--why=file]
// Only entries that are new or changed are read; a link that did not open is tried again after 14 days, a document that
// was read is not read again. Every result is saved at once, so a run that is cut off goes on where it stopped. "new" is this year and one earlier
// year in turn, so corrected lists and repaired links are found too. After a change of the rules, delete a year's file to compare it again.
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
const MOST_PAGES=60,OCR_PAGES=2,MOST_BYTES=40e6,FIRST=2009,AGAIN=14,sleep=ms=>new Promise(ok=>setTimeout(ok,ms)),hash=s=>createHash('sha256').update(s).digest('hex');
const run=async(cmd,args)=>(await promisify(execFile)(cmd,args.map(String),{encoding:'utf8',maxBuffer:64e6,timeout:60000,killSignal:'SIGKILL',env:{...process.env,OMP_THREAD_LIMIT:'1'}})).stdout;
export async function listYear(year){
  const out=[];for(let after=0;;){
    const r=await fetch(`${SITE}/api/records?group=gazette&kind=extraordinary&from=${year}-01-01&to=${year}-12-31&export=1&limit=500&after=${after}`,{headers:{'User-Agent':AGENT},signal:AbortSignal.timeout(60000)});
    if(!r.ok)throw Error('List HTTP '+r.status);const x=await r.json();out.push(...x.results);if(x.results.length<500||!(x.after>after))return out;after=x.after}}
// The whole text layer in one step. Only a file without one, or with letters that mean nothing outside its own font, goes through text recognition, and then only its first pages.
const legible=text=>/gazette|chennai|அரசிதழ்|சென்னை|ÜóCî›|ªê¡¬ù/i.test(text);
export async function readGazette(file,work){
  const text=await run('pdftotext',['-layout','-l',MOST_PAGES,file,'-']),pages=text.split('\f').slice(0,-1).map((t,i)=>({page:i+1,method:'text',text:tidy(t)}));
  if(!pages.length)throw Error('no pages');
  const bad=!legible(pages[0].text);for(const p of pages.slice(0,OCR_PAGES))if(bad||p.text.replace(/\s/g,'').length<60){const base=path.join(work,'p'+p.page);await run('pdftoppm',['-r','300','-gray','-png','-singlefile','-f',p.page,'-l',p.page,file,base]);p.method='ocr';p.text=tidy(await run('tesseract',[base+'.png','stdout','-l','eng+tam','--psm','4']))}
  return pages.filter(p=>p.text)}
// One line for each entry; src/server/gazette-checks.js reads them.
const LETTER={ok:'o',differs:'d',missing:'m',none:'n'},FACTS=['ref','date','amount','subject'],plain=v=>String(v??'').replace(/[|\s]+/g,' ').trim();
export const lineOf=(id,key,on,c)=>[id,key,on,...(c.s==='unread'?['-',plain(c.why)||'not legible']:[c.m==='ocr'?'o':'t',FACTS.map(k=>LETTER[c.f[k]]).join(''),...(c.docDate||c.docRef?[c.docDate||'']:[]),...(c.docRef?[plain(c.docRef)]:[])])].join('|');
export function stateOf(line){const f=line.split('|')[4]||'';return !/^[odmn]{4}$/.test(f)?'unread':f.includes('d')?'conflict':f.includes('m')?'partial':'official'}
const linesOf=file=>{try{return new Map(fs.readFileSync(file,'utf8').split('\n').filter(Boolean).map(l=>[l.slice(0,l.indexOf('|')),l]))}catch{return new Map()}};
const write=(file,text)=>{let old=null;try{old=fs.readFileSync(file,'utf8')}catch{}if(old!==text)fs.writeFileSync(file,text)};
export function writeIndex(dir){const years={},total={official:0,partial:0,conflict:0,unread:0};
  for(const f of fs.readdirSync(dir).filter(f=>/^\d{4}\.txt$/.test(f)).sort()){const n=years[f.slice(0,4)]={official:0,partial:0,conflict:0,unread:0};for(const l of linesOf(path.join(dir,f)).values()){const s=stateOf(l);n[s]++;total[s]++}}
  write(path.join(dir,'index.json'),JSON.stringify({total,years})+'\n');return total}
export function yearsFor(word,today){if(word!=='new')return word.split(',');const y=+today.slice(0,4),older=y-FIRST;return [String(y),...(older?[String(y-1-Math.floor(Date.parse(today)/864e5)%older)]:[])]}
const daysBetween=(a,b)=>(Date.parse(b)-Date.parse(a))/864e5;
export async function main(argv,began=Date.now()){
  const opt=Object.fromEntries(argv.slice(1).map(a=>a.replace(/^--/,'').split('='))),dir=opt.static||'public/checks/gazette',until=began+(+opt.minutes||15)*60000,gap=Math.max(1000,+opt.gap||1000),t=rules(),today=new Date(Date.now()+19800000).toISOString().slice(0,10),stats={},whys=[];
  let next=0,bad=0,stop='',files=+opt.files||150;fs.mkdirSync(dir,{recursive:true});
  for(const year of yearsFor(argv[0]||'new',today)){
    const file=path.join(dir,year+'.txt'),lines=linesOf(file),list=await listYear(year),bySource=new Map(),n={listed:list.length,due:0,fetched:0,bytes:0,ocr:0,left:0,official:0,partial:0,conflict:0,unread:0};stats[year]=n;
    for(const r of list){if(!r.source?.startsWith(HOST)||!/\.pdf$/i.test(r.source))continue;r.key=t.gazetteKey(r);
      const old=lines.get(r.id)?.split('|');if(old?.[1]===r.key&&(old[3]!=='-'||!/^HTTP|^not a PDF/.test(old[4])||daysBetween(old[2],today)<AGAIN))continue;n.due++;bySource.set(r.source,[...bySource.get(r.source)||[],r])}
    // A new year has no entries yet. An empty file is not a published result, so none is written.
    const save=()=>lines.size&&write(file,[...lines].sort((a,b)=>a[0]<b[0]?-1:1).map(x=>x[1]+'\n').join(''));
    for(const source of [...bySource.keys()].sort()){
      if(stop||Date.now()>until||files<=0){n.left++;continue}
      const saved=opt.texts&&path.join(opt.texts,hash(source).slice(0,24)+'.json');let pages=null,why='';try{pages=JSON.parse(fs.readFileSync(saved,'utf8'));if(pages[0].method==='text'&&!legible(pages[0].text))pages=null}catch{}
      if(!pages){files--;const work=fs.mkdtempSync(path.join(os.tmpdir(),'gaz-'));
        try{
          await sleep(Math.max(0,next-Date.now()));next=Date.now()+gap;
          const pdf=await fetch(source,{headers:{'User-Agent':AGENT},signal:AbortSignal.timeout(60000)});n.fetched++;
          if([401,403,429].includes(pdf.status)){stop='refused with HTTP '+pdf.status;throw Error('HTTP '+pdf.status)}
          if(pdf.status>=500)bad++;else bad=0;if(!pdf.ok)throw Error('HTTP '+pdf.status);if(+pdf.headers.get('content-length')>MOST_BYTES){await pdf.body.cancel();throw Error('too large')}
          const body=Buffer.from(await pdf.arrayBuffer());n.bytes+=body.length;if(body.subarray(0,1024).indexOf('%PDF-')<0)throw Error('not a PDF');
          const local=path.join(work,'d.pdf');fs.writeFileSync(local,body);pages=await readGazette(local,work);if(saved){fs.mkdirSync(opt.texts,{recursive:true});fs.writeFileSync(saved,JSON.stringify(pages))}
        }catch(e){why=String(e.cause?.code||e.message).slice(0,60);if(!/^HTTP|PDF|large|pages/.test(why))bad++;if(bad>=5)stop='five failures in a row'}finally{fs.rmSync(work,{recursive:true,force:true})}}
      // Without an answer from the site nothing is known about the document: it stays due.
      if(!pages&&(stop||/^HTTP 5/.test(why)||!/^HTTP|PDF|large|pages/.test(why))){n.left++;continue}
      if(pages?.some(p=>p.method==='ocr'))n.ocr++;
      for(const r of bySource.get(source)){const c=pages?checkDocument(r,pages,t):{s:'unread',why};n[c.s]++;lines.set(r.id,lineOf(r.id,r.key,today,c));
        if(opt.why&&c.s!=='official')whys.push({id:r.id,ref:r.ref,title:r.title,go:r.goReference,date:r.date,issue:r.issueNumber,source,...c,pages:pages?.length,top:pages?.[0]?.text.slice(0,1300)})}save()}
    save();
    console.log(year,JSON.stringify(n),stop)}
  console.log('All years:',JSON.stringify(writeIndex(dir)));
  if(opt.why)fs.writeFileSync(opt.why,JSON.stringify({stop,seconds:Math.round((Date.now()-began)/1000),stats,rows:whys},null,1));
  // A refusal or a site that is down: the workflow asks it nothing more today.
  if(stop)process.exitCode=3;return stats}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)await main(process.argv.slice(2));
