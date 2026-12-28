// Compares official records with their own PDFs: number, date, amount and subject. Fixed rules, no AI.
// node scripts/check-documents.mjs [limit]. Results go to public/checks/YYYY-MM.json, one line each; the site's "checks" job reads them.
// A link that opens proves nothing here: only facts found in the document's own text count.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {pathToFileURL} from 'node:url';
import {server,shared} from './assemble.mjs';
import {readPdf,fileFor} from './read-documents.mjs';
const SITE='https://tamil-nadu-data-watch.tndatawatch.workers.dev',DIR='public/checks',PAGES=3,RUN_TIME=18*60000,DOC_TIME=2*60000,AT_ONCE=2;
export function rules(){const c=vm.createContext({URL,URLSearchParams,TextEncoder,btoa,atob,console});vm.runInContext('const PAGE="";'+shared()+server().replace(/export default/,'globalThis.w=')+';globalThis.t={goKey,MONEY,rupees,titleWords,gazetteKey}',c);return c.t}
const MONTHS=['january','february','march','april','may','june','july','august','september','october','november','december'],two=n=>String(n).padStart(2,'0');
const isoOf=(d,m,y)=>{const s=y+'-'+two(m)+'-'+two(d);return new Date(s+'T00:00:00Z').toJSON()?.slice(0,10)===s?s:null};
// All dates in a text with their place, written 14.12.2026, 14/12/2026, December 22, 2026 or 22nd December 2026.
export function datesIn(t){const out=[],add=(i,v)=>v&&out.push({i,v});
  for(const m of t.matchAll(/(?<!\d)(\d{1,2})\s?[.\/-]\s?(\d{1,2})\s?[.\/-]\s?((?:19|20)\d\d)(?!\d)/g))add(m.index,isoOf(m[1],m[2],m[3]));
  for(const m of t.matchAll(new RegExp('('+MONTHS.join('|')+')\\s+(\\d{1,2})\\s*,\\s*((?:19|20)\\d\\d)|(\\d{1,2})(?:st|nd|rd|th)?\\s+('+MONTHS.join('|')+')\\s*,?\\s*((?:19|20)\\d\\d)','gi')))add(m.index,m[1]?isoOf(m[2],MONTHS.indexOf(m[1].toLowerCase())+1,m[3]):isoOf(m[4],MONTHS.indexOf(m[5].toLowerCase())+1,m[6]));
  return out.sort((a,b)=>a.i-b.i)}
// Order numbers that begin a line, as in the document's own heading and its page headers. Text recognition often reads the letter O as a zero.
const HEADING=/^[^\p{L}\p{N}]*(G\s?\.?\s?[O0]{1,2}\s?\.?\s?\(?\s?(?:M\.?\s?s|R\.?\s?t|[1-4]?\s?D|P)?\.?\s?\)?\s?\.?\s?N[o0]s?\s?[.:]?\s?\d+|அரசாணை\s*\(\s*(?:நிலை|நி|[1-4]?\s?டி)\s*\)[\s.]*எண்[\s.:]*\d+)/gimu;
const clean=s=>s.replace(/^G\s?\.?\s?[O0]{1,2}/i,'G.O').replace(/N0/,'No').replace(/\s+/g,' ').trim();
const headings=(text,year,t)=>[...text.matchAll(HEADING)].map(m=>{const at=m.index+m[0].length,text2=clean(m[1]);return {ref:text2,key:t.goKey(text2,year),date:datesIn(text.slice(at,at+160))[0]?.v||null}}).filter(h=>h.key);
const letters=s=>String(s).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,'');
const share=(words,there)=>{let n=0;for(const w of words)if(there.has(w))n++;return words.size?n/words.size:0};
// Heading of a Gazette issue: "No. 538] CHENNAI, TUESDAY, DECEMBER 22, 2026", also "FRIDAY 11, JUNE, 2021" or "No. 161 CHENNAI". A Tamil supplement is
// "No. 154A]" and names day and month in Tamil, in Unicode or in the letters of an old Tamil font. Headings have misprints ("DECMBER", a day of the week
// that does not fit), so they can always confirm the list, but contradict it only when "certain": number in its bracket, month spelt right, weekday fitting.
const TAMIL_MONTHS=[['ஜனவரி','üùõK'],['பிப்ரவரி','HŠóõK'],['மார்ச்','ñ£˜„'],['ஏப்ரல்','ãŠó™'],['மே','«ñ'],['ஜூன்','ü¨¡'],['ஜூலை','ü¨¬ô'],['ஆகஸ்ட்','Ýèv†'],['செப்டம்பர்','ªêŠì‹ð˜'],['அக்டோபர்','Ü‚«ì£ð˜'],['நவம்பர்','ïõ‹ð˜'],['டிசம்பர்','®ê‹ð˜']];
const WEEKDAYS=[['sunday','ஞாயிறு','ஞாயிற்று'],['monday','திங்கள்','திங்கட்','Fƒè†'],['tuesday','செவ்வாய்','ªêšõ£Œ'],['wednesday','புதன்','¹î¡'],['thursday','வியாழ','Mò£ö'],['friday','வெள்ளி','ªõœO'],['saturday','சனி']];
const CITY='(?:CHENNA[IT]|ªê¡¬ù|சென்னை)',apart=(a,b)=>{let row=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const last=row;row=[i];for(let j=1;j<=b.length;j++)row[j]=Math.min(last[j]+1,row[j-1]+1,last[j-1]+(a[i-1]===b[j-1]?0:1))}return row[b.length]};
function monthOf(word){const w=word.toLowerCase().replace(/[^\p{L}\p{M}]+$/u,''),i=MONTHS.indexOf(w),ta=TAMIL_MONTHS.findIndex(x=>x.includes(word));if(i>=0||ta>=0)return {m:Math.max(i,ta)+1,exact:true};const near=w.length>4?MONTHS.flatMap((x,n)=>x.length>4&&apart(w,x)<3?[n+1]:[]):[];return near.length===1?{m:near[0]}:null}
export function gazetteHeading(text){
  const top=text.slice(0,1500).replace(/\u200c/g,'').replace(/(\p{M})\1+/gu,'$1'),m=top.match(new RegExp('(?:^|\\s|No[.,]?)(\\d[\\d ]{0,5}?)\\s*-?\\s*[A-Z]?\\s*([\\])|])?l?\\s*(?:0\\d+\\s*)?'+CITY,'i'))||top.match(/\bNo[.,]?\s*(\d[\d ]{0,5}?)\s*-?\s*[A-Z]?\s*([\])|])/),out={no:m?+m[1].replace(/ /g,''):null,sure:!!m?.[2]&&!/ /.test(m[1]),date:null,certain:false};
  const at=m?m.index:top.search(new RegExp(CITY,'i')),line=at<0?'':top.slice(at,at+170);
  for(const d of line.matchAll(/(\S+)\s+(\d{1,2})\s*[.,]?\s*((?:19|20)\d\d)(?!\d)|(\d{1,2})\s*,?\s+(\S+?)\s*,?\s+((?:19|20)\d\d)(?!\d)/g)){
    const month=monthOf(d[1]||d[5]),v=month&&isoOf(d[2]||d[4],month.m,d[3]||d[6]);if(!v)continue;
    const before=line.slice(0,d.index+d[0].length).toLowerCase(),day=WEEKDAYS[new Date(v+'T00:00:00Z').getUTCDay()];out.date=v;out.certain=!!month.exact&&day.some(w=>before.includes(w.toLowerCase()));break}
  if(!out.date)out.date=datesIn(top)[0]?.v||null;
  return out}
// The list often calls an entry only "Acts (English)" and names the Act beside it: then that name and its number must both be in the document.
// The words must stand together, on one page or two that follow each other, because a long issue holds nearly every word somewhere.
export function gazetteSubject(r,pages,t){
  const kind=/^(?:Tamil Nadu Legislative Assembly Secretariat\s*--)?\s*(?:L\.?A\.?\s*)?(?:Tamil Nadu\s+|Central\s+)?(?:Acts?|Bills?|Ordinan?ces?)\s*\((?:Eng?lish|Tamil)\)[\s.]*$/i.test(r.title),said=kind?r.goReference||'':r.title,numbers=kind?[...said.matchAll(/No\s*\.?\s*(\d+)\s*(?:of|to|\/)\s*((?:19|20)\d\d)/gi)]:[];
  if(kind&&(!numbers.length||!numbers.every(m=>pages.some(p=>new RegExp('(?<!\\d)'+m[1]+'\\s*(?:of|to|\\/)\\s*'+m[2]+'(?!\\d)','i').test(p.text)))))return false;
  const words=t.titleWords(said.replace(/\b(?:L\.?\s*A\.?\s*)?(?:Act|Bill|Ordinance)?\s*\.?\s*No\s*\.?\s*\d+\s*(?:of|to)\s*\d{4}/gi,' '));if(kind&&!words.size)return true;
  return pages.some((p,i)=>share(words,t.titleWords(p.text+'\n'+(pages[i+1]?.text||'')))>=.6)}
// ok: the document says the same. differs: it clearly says something else. missing: not found, which proves nothing. none: the record states no such fact.
export function checkDocument(r,pages,t){
  const read=pages.filter(p=>p.method!=='failed'&&p.text),first=read.find(p=>p.page===1),out={ref:'missing',date:'missing',amount:r.amount==null?'none':'missing',subject:'missing'};
  if(!first)return {s:'unread',f:out};
  const year=r.date.slice(0,4),all=read.map(p=>p.text).join('\n'),top=first.text.split(/\n\s*(?:Read|ORDER|படிக்க\S*|பார்வை|ஆணை)\s*[:;]?\s*\n?/)[0].slice(0,4000),ocr=read.some(p=>p.method==='ocr'),extra={};
  const sure=n=>!ocr||n>=2; // one recognised page can be misread; the same reading on two pages is taken as what is printed
  if(r.edition==='extraordinary'){
    const h=gazetteHeading(first.text),certain=h.certain&&!ocr;
    if(h.no)out.ref=h.no===r.issueNumber?'ok':certain&&h.sure?'differs':'missing';if(h.date)out.date=h.date===r.date?'ok':certain?'differs':'missing';
    if(out.ref==='differs')extra.docRef='Extraordinary Gazette '+h.no;if(out.date==='differs')extra.docDate=h.date;
  }else if(r.recordType==='letter'){
    const n=letters(r.ref).replace(/^\p{L}+/u,'');if(n.length>=4&&letters(top).includes(n))out.ref='ok';if(datesIn(top).some(x=>x.v===r.date))out.date='ok';
  }else{
    const key=t.goKey(r.ref,year),own=headings(first.text,year,t),h=own.find(x=>x.key===key)||own[0],again=read.flatMap(p=>headings(p.text,year,t));
    if(key&&h){const [s,n]=key.split('-'),[s2,n2]=h.key.split('-'),seen=again.filter(x=>x.key===h.key).length;
      out.ref=n===n2&&(s===s2||s==='x'||s2==='x')?'ok':sure(seen)?'differs':'missing';if(out.ref==='differs')extra.docRef=h.ref;
      if(h.date){const same=again.filter(x=>x.key===h.key&&x.date===h.date).length;out.date=h.date===r.date||r.date.length===4&&h.date.startsWith(r.date)?'ok':sure(same)?'differs':'missing';if(out.date==='differs')extra.docDate=h.date}}
  }
  if(r.amount!=null)for(const m of all.matchAll(new RegExp(t.MONEY.source,'gi'))){const v=t.rupees(m[1],m[2]);if(v!=null&&Math.abs(v-r.amount)<1){out.amount='ok';break}}
  if(r.edition==='extraordinary'){if(gazetteSubject(r,read,t))out.subject='ok'}
  else if(share(t.titleWords(r.title),t.titleWords(all))>=.6)out.subject='ok';
  const f=Object.values(out),s=f.includes('differs')?'conflict':f.every(x=>x==='ok'||x==='none')?'official':out.ref==='ok'||out.date==='ok'&&out.subject==='ok'?'partial':'unread';
  return {s,f:out,m:ocr?'ocr':'text',...extra};
}
export async function main(limit,began=Date.now()){
  const t=rules(),today=new Date(Date.now()+19800000).toISOString().slice(0,10),file=path.join(DIR,today.slice(0,7)+'.json');fs.mkdirSync(DIR,{recursive:true});
  let rows=[];try{rows=JSON.parse(fs.readFileSync(file,'utf8'))}catch{}
  const answer=await fetch(SITE+'/api/documents-to-check');if(answer.status===503||answer.status===404){console.log('No list of documents yet');return}if(!answer.ok)throw Error('List HTTP '+answer.status);
  // The same version of a record is not compared twice, unless it could not be read before.
  const done=new Set(rows.filter(x=>x.s!=='unread'||x.on===today).map(x=>x.id+x.rev)),list=(await answer.json()).results.filter(r=>!done.has(r.id+r.rev)).slice(0,limit),tally={};let silent=0,left=0;
  const save=()=>fs.writeFileSync(file,'[\n'+rows.map(x=>JSON.stringify(x)).join(',\n')+'\n]\n');
  await Promise.all(Array.from({length:AT_ONCE},async()=>{for(let r;r=list.shift();){
    if(silent>=6||Date.now()-began>RUN_TIME){left++;continue}
    const work=fs.mkdtempSync(path.join(os.tmpdir(),'chk-'));let result;
    try{
      let pages=null;try{const s=JSON.parse(fs.readFileSync(fileFor(r.id),'utf8'));if(s.rev===r.rev&&s.source===r.source)pages=s.text}catch{}
      if(!pages){
        silent++;const pdf=await fetch(SITE+'/api/priority/'+encodeURIComponent(r.id)+'.pdf',{signal:AbortSignal.timeout(60000)});if(pdf.status<500)silent=0;if(!pdf.ok)throw Error('HTTP '+pdf.status);
        const body=Buffer.from(await pdf.arrayBuffer());silent=0;if(body.subarray(0,5).toString()!=='%PDF-')throw Error('not a PDF');
        const local=path.join(work,'d.pdf');fs.writeFileSync(local,body);pages=(await readPdf(local,work,[],Date.now()+DOC_TIME,2,PAGES)).pages}
      result=checkDocument(r,pages,t);
    }catch(e){result={s:'unread',why:e.message.slice(0,60)}}
    finally{fs.rmSync(work,{recursive:true,force:true})}
    tally[result.s]=(tally[result.s]||0)+1;rows=rows.filter(x=>x.id!==r.id);rows.push({id:r.id,rev:r.rev,on:today,...result});save()}}));
  console.log('Compared with the document:',JSON.stringify({...tally,left}));
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)await main(Math.min(150,+process.argv[2]||120));
