// Compares official records with their own PDFs: number, date, amount and subject. Fixed rules, no AI.
// node scripts/check-documents.mjs [most a day], or "waiting" for the numbers compared today and still waiting. Results go to public/checks/YYYY-MM.json, one line each; the site's "checks" job reads them.
// A link that opens proves nothing here: only facts found in the document's own text count.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {pathToFileURL} from 'node:url';
import {server,shared} from './assemble.mjs';
import {readPdf,fileFor,fetchPdf} from './read-documents.mjs';
import {comparisonKey,readChecks as stored} from './merge-checks.mjs';
import {publishText} from './read-texts.mjs';
import {datesIn,datedLine,headings,MONTHS,isoOf} from './headings.mjs';
export {datesIn};
const SITE='https://tamil-nadu-data-watch.tndatawatch.workers.dev',DIR='public/checks',PAGES=3,DOC_TIME=2*60000,DAY_MOST=2400;
// Measured on 28 December 2026: a document takes 2 seconds to fetch and 4 seconds of one processor for each page read. The source is asked by two
// readers at a time, each at most once every two seconds; the processors read meanwhile, so more machines would only wait for the source.
const AT_ONCE=2,PAUSE=2000;
export function rules(){const c=vm.createContext({URL,URLSearchParams,TextEncoder,btoa,atob,console});vm.runInContext('const PAGE="";'+shared()+server().replace(/export default/,'globalThis.w=')+';globalThis.t={goKey,MONEY,rupees,titleWords,subjectFinancial,gazetteKey}',c);return c.t}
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
// A missing list amount can be filled only by an explicit grant in the operative order, not a prior
// sanction, proposal, unit rate, ceiling, estimate, allocation table or a reference to another G.O.
// A scanned figure additionally needs agreement with its amount in words, or the same explicit
// grant on a second page. A disagreement or multiple different grants is left for human review.
const SMALL='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '),
  TENS='twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
export function wordsAmount(text){
  // Indian financial documents may spell a four-digit crore figure as "one thousand fifty crore".
  const large=text.toLowerCase().match(/^([a-z\s-]*\bthousand\b[a-z\s-]*)\s+crores?\b(.*)$/);
  if(large&&!/\b(?:crores?|lakhs?|lacs?|million)\b/.test(large[1])){
    const cr=wordsAmount(large[1]),tail=large[2].trim().replace(/^and\s+/,'');const remainder=tail?wordsAmount(tail):0;
    if(cr>=1000&&remainder!=null&&remainder<1e7&&Number.isSafeInteger(cr*1e7+remainder))return cr*1e7+remainder;
    return null;
  }
  const parts=text.toLowerCase().replace(/-/g,' ').trim().split(/\s+/).filter(w=>w!=='and');
  let sum=0,group=0,previous=Infinity,unit=false,hundred=false;
  for(const w of parts){
    const n=SMALL.indexOf(w),ten=TENS.indexOf(w),scale={crore:1e7,crores:1e7,lakh:1e5,lakhs:1e5,lac:1e5,lacs:1e5,thousand:1e3,million:1e6}[w];
    if(n>=0){if(n===0||unit||group%100>=20&&group%10!==0||group%100>0&&group%100<20||group%100>=20&&n>=10)return null;group+=n;unit=true}
    else if(ten>=0){if(group%100||unit)return null;group+=(ten+2)*10}
    else if(w==='hundred'){if(hundred||group<1||group>9)return null;group*=100;unit=false;hundred=true}
    else if(scale){if(scale>=previous||!group)return null;sum+=group*scale;group=0;previous=scale;unit=false;hundred=false}
    else return null;
  }
  const value=sum+group;return Number.isSafeInteger(value)&&value>0?value:null;
}
const GRANT=/\b(?:(?:hereby\s+(?:accords?|accorded|grants?|granted))\s+|(?:the\s+)?government(?:\s*,\s*after[^,.]{1,100},\s+(?:(?:has|have)\s+)?(?:accords?|accorded|grants?|granted)|\s+(?:accords|grants))\s+)(?:necessary\s+)?(?:(?:administrative\s+(?:and\s+financial\s+)?|financial\s+(?:and\s+administrative\s+)?)sanction|sanction)\b|\b(?:(?:administrative\s+(?:and\s+financial\s+)?|financial\s+(?:and\s+administrative\s+)?)sanction)\s+is\s+hereby\s+accorded\b|\bfinancial\s+sanction\s+is\s+accorded\b/gi;
const ORDER=/^\s*(?:ORDER|ஆணை)\s*(?:[:.]\s*|$)/im;
const NOT_GRANT=/\b(?:requested?|propos(?:al|ed)|recommend(?:ed|ation)?|previously|earlier|already|not|subject to|if|would|may|estimated?|estimate|ceiling|up to|maximum|per\s+(?:unit|person|head|beneficiary|month|year|day)|each|revised|release|releases|released|releasing|instalment|installment|vide|in the .*?read above)\b/i;
export function documentFinancial(pages,total,t,identity){
  const good=pages.filter(p=>p.method!=='failed'&&p.text?.trim()).sort((a,b)=>a.page-b.page),state={status:'partial',pagesChecked:good.length,...(Number.isInteger(total)?{pagesTotal:total}:{})};
  if(!identity)return {...state,status:'review'};
  const all=[];let begun=false,ambiguous=false;
  for(const p of good){
    let text=p.text;const start=text.match(ORDER);if(start){begun=true;text=text.slice(start.index+start[0].length)}
    if(!begun)continue;
    text=text.replace(/\s+/g,' ');
    for(const g of text.matchAll(GRANT)){
      // Keep the sentence before the grant in view to reject retrospective / conditional references.
      const before=text.slice(Math.max(0,g.index-180),g.index).split(/(?<=[.!?;])\s+/).at(-1);
      const paired=/^financial\s+sanction\s+is\s+accorded$/i.test(g[0]);
      // A passive grant is accepted only as the continuation of a current explicit administrative grant.
      if(paired&&!/\band\s*$/i.test(before))continue;
      if(paired&&!all.some(a=>a.page===p.page&&a.type==='administrative'))continue;
      const examined=/\bgovernment\s*,?\s+after\s+(?:careful\s+)?(?:examination|consideration)\s+of\s+the\s+proposal\b/i.test(before)&&/^hereby/i.test(g[0]);
      if(NOT_GRANT.test(examined?before.replace(/\bproposal\b/i,''):before))continue;
      const tail=text.slice(g.index+g[0].length,g.index+g[0].length+340);
      const money=tail.match(new RegExp(t.MONEY.source,'i'));if(!money)continue;
      const lead=tail.slice(0,money.index),end=tail.slice(money.index+money[0].length);
      // No crossing a sentence or a paragraph number to match an unrelated amount.
      if(lead.length>280||/[.!?;]\s+(?:[A-Z]|\d)/.test(lead)||NOT_GRANT.test(lead)||!/(?:^\s*(?:of|for)\s+(?:a\s+)?(?:sum\s+of\s+|amount\s+of\s+)?$|\b(?:at|of|for|to)\s+(?:a\s+)?(?:(?:total|project)\s+)*(?:cost|sum|amount|claim)\s+of\s*$|\b(?:cost|sum|amount|claim)\s+of\s*$)/i.test(lead))continue;
      if(!/^(?:Rs|₹|ரூ)/i.test(money[0])||/^\s*(?:\/-\s*|[-/]\s*)?(?:for\s+(?:each|release)|per\b|each\b|x\s*\d|to\s+Rs|to\s+₹|[\d,]+\d)/i.test(end)){ambiguous=true;continue}
      const value=t.rupees(money[1],money[2],end);if(!Number.isSafeInteger(value)||value<=0||!money[2]&&/^\s*(?:cr|la[kc]|கோ|இல|லட)/i.test(end)){ambiguous=true;continue}
      const inWords=end.match(/^\s*(?:\/-\s*|\/\s*|-\s*)?\(\s*(?:Rupees\s+)?([a-z\s-]+?)\s+only\s*\)/i);
      const agrees=inWords?wordsAmount(inWords[1])===value:false;
      if(inWords&&!agrees){ambiguous=true;continue}
      // If another figure follows as a second grant, the other grant is handled independently.
      // The first figure is not a total if it is immediately followed by an additive amount.
      if(/^\s*(?:\/-\s*)?(?:and|plus|along with)\s+(?:Rs|₹|ரூ)/i.test(end)){ambiguous=true;continue}
      const type=/administrative\s+and\s+financial|financial\s+and\s+administrative/i.test(g[0])?'administrative-financial':/financial/i.test(g[0])?'financial':/administrative/i.test(g[0])?'administrative':'sanction';
      all.push({value,page:p.page,method:p.method,kind:'sanction',type,evidence:money[0].trim(),agrees});
    }
  }
  const values=new Set(all.map(a=>a.value));if(ambiguous)return {...state,status:'review'};
  if(values.size>1){
    // Do not sum different grants. A single distinct financial sanction and a single
    // administrative approval are two complementary facts, not two separate costs.
    const admin=all.filter(a=>a.type==='administrative'),fin=all.filter(a=>a.type==='financial');
    const verified=group=>group.length&&new Set(group.map(a=>a.value)).size===1&&(group.find(a=>a.method==='text'||a.agrees)||new Set(group.map(a=>a.page)).size>=2&&group[0]);
    const a=verified(admin),f=verified(fin);
    if(a&&f&&a.value!==f.value&&all.every(x=>x.type==='administrative'||x.type==='financial')){
      const {agrees,...fact}=f;return {...state,status:'found',...fact,kind:'financial-sanction',items:[{kind:'financial-sanction',value:f.value,page:f.page,method:f.method},{kind:'administrative-sanction',value:a.value,page:a.page,method:a.method}]};
    }
    return {...state,status:'review'};
  }
  if(values.size===1){
    const a=all.find(x=>x.method==='text'||x.agrees)||all[0];
    if(a.method==='text'||a.agrees||new Set(all.map(x=>x.page)).size>=2){
      const {agrees,...fact}=a;return {...state,status:'found',...fact};
    }
    return {...state,status:'review'};
  }
  // This is a bounded pass: even a completed OCR pass may miss a figure. Never assert that the
  // document contains no amount simply because the parser did not find an explicit sanction.
  return {...state,status:total&&good.length===total?'not_found':'partial'};
}
// ok: the document says the same. differs: it clearly says something else. missing: not found, which proves nothing. none: the record states no such fact.
export function checkDocument(r,pages,t,total){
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
    const key=t.goKey(r.ref,year),heads=headings(first.text,year,t),own=heads.filter(x=>!x.unsure),h=own.find(x=>x.key===key)||own[0],again=read.flatMap(p=>headings(p.text,year,t)).filter(x=>!x.unsure);
    // Only the series could not be read: number and date agree, which confirms the date and leaves the reference open.
    if(key&&h?.key!==key&&heads.some(x=>x.unsure&&x.key.split('-')[1]===key.split('-')[1]&&x.date===r.date))out.date='ok';
    else if(key&&h){const [s,n]=key.split('-'),[s2,n2]=h.key.split('-'),seen=again.filter(x=>x.key===h.key).length;
      out.ref=n===n2&&(s===s2||s==='x'||s2==='x')?'ok':sure(seen)?'differs':'missing';if(out.ref==='differs')extra.docRef=h.ref;
      if(h.date){const same=again.filter(x=>x.key===h.key&&x.date===h.date).length;out.date=h.date===r.date||r.date.length===4&&h.date.startsWith(r.date)?'ok':sure(same)?'differs':'missing';if(out.date==='differs')extra.docDate=h.date}
      else if(out.ref==='ok'&&datedLine(top)===r.date)out.date='ok'}
  }
  if(r.amount!=null)for(const m of all.matchAll(new RegExp(t.MONEY.source,'gi'))){const v=t.rupees(m[1],m[2],all.slice(m.index+m[0].length));if(v!=null&&Math.abs(v-r.amount)<1){out.amount='ok';break}}
  if(r.edition==='extraordinary'){if(gazetteSubject(r,read,t))out.subject='ok'}
  else if(share(t.titleWords(r.title),t.titleWords(all))>=.6)out.subject='ok';
  if(r.recordType==='go'&&r.amount==null){
    const own=headings(first.text,year,t).find(x=>!x.unsure);
    extra.financial=documentFinancial(read,total,t,out.ref==='ok'&&out.date==='ok'&&out.subject==='ok'&&own?.key===t.goKey(r.ref,year)&&own?.date===r.date);
    if(r.amountAmbiguous&&extra.financial.status==='found'){
      const listed=t.subjectFinancial(r.title),f=extra.financial;
      const matches=listed&&listed.primary.value===f.value;
      // A verified financial sanction can corroborate one explicitly labelled subject figure
      // without claiming that other list-only figures were verified too.
      if(!f.items&&f.type==='financial'&&matches){f.kind='financial-sanction';f.items=[{kind:f.kind,value:f.value,page:f.page,method:f.method}]}
      const disagrees=listed&&((f.type==='financial'&&!matches)||f.items?.some(a=>listed.items.some(b=>b.kind===a.kind&&b.value!==a.value)));
      if(disagrees){out.amount='differs';extra.financial={status:'review',pagesChecked:f.pagesChecked,pagesTotal:f.pagesTotal}}
      else if(!f.items)extra.financial={status:'review',pagesChecked:f.pagesChecked,pagesTotal:f.pagesTotal};
    }
    if(extra.financial.status==='found')out.amount='ok';
  }
  const f=Object.values(out),s=f.includes('differs')?'conflict':f.every(x=>x==='ok'||x==='none')?'official':out.ref==='ok'||out.date==='ok'&&out.subject==='ok'?'partial':'unread';
  return {s,f:out,m:ocr?'ocr':'text',...extra};
}
// How many documents were really compared on a day; a day on which the source was down does not count.
export const madeOn=(rows,day)=>rows.filter(x=>x.on===day&&x.s!=='unread').length;
const indianDay=()=>new Date(Date.now()+19800000).toISOString().slice(0,10),fileOf=(day,dir=DIR)=>path.join(dir,day.slice(0,7)+'.json');
// One document. The pages are read one after another until all facts are found: most orders state them on the first page.
async function compare(r,t,ask,work,texts){
  try{const s=JSON.parse(fs.readFileSync(fileFor(r.id),'utf8'));if(s.id===r.id&&!s.more&&s.rev===r.rev&&s.source===r.source)return checkDocument(r,s.text,t,s.pages)}catch{}
  const pdf=await ask(SITE+'/api/priority/'+encodeURIComponent(r.id)+'.pdf?rev='+encodeURIComponent(r.rev));if(!pdf.ok)throw Object.assign(Error('HTTP '+pdf.status),{again:pdf.status>=500&&pdf.status!==503});
  if(pdf.body.subarray(0,5).toString()!=='%PDF-')throw Error('not a PDF');
  const local=path.join(work,'d.pdf');fs.writeFileSync(local,pdf.body);
  // An order without a listed amount is read up to its eighth page: a second grant further on changes what the first one means.
  const open=r.recordType==='go'&&r.amount==null,{pages,total}=await readPdf(local,work,[],Date.now()+DOC_TIME,1,open?8:PAGES,open?()=>false:pages=>checkDocument(r,pages,t).s==='official');
  // The same text goes to the website's reader, so that no document is fetched twice.
  publishText(r,pages,{dir:texts});return checkDocument(r,pages,t,total)}
// What is still to do on the site's list. The same version of a record is not compared twice, in whichever month's file it stands, unless it could
// not be read before today or its amount was never looked for.
export function waiting(list,rows,today){const done=new Map(rows.filter(x=>x.s!=='unread'||x.on===today).map(x=>[comparisonKey(x),x]));return list.filter(r=>{const d=done.get(comparisonKey(r));return !d||r.recordType==='go'&&r.amount==null&&!d.financial&&d.s!=='unread'})}
const everything=dir=>fs.existsSync(dir)?fs.readdirSync(dir).filter(f=>/^\d{4}-\d\d\.json$/.test(f)).flatMap(f=>stored(path.join(dir,f))):[];
const siteList=async()=>{const a=await fetch(SITE+'/api/documents-to-check');if(a.status===503||a.status===404)return null;if(!a.ok)throw Error('List HTTP '+a.status);return (await a.json()).results};
export async function main(limit,minutes=40,{pause=PAUSE,readers=os.availableParallelism()+AT_ONCE,dir=DIR}={}){
  const began=Date.now(),t=rules(),today=indianDay(),file=fileOf(today,dir);fs.mkdirSync(dir,{recursive:true});let rows=stored(file);
  const all=await siteList();if(!all){console.log('No list of documents yet');return}
  // The limit is for the whole day, however many runs it has.
  const list=waiting(all,everything(dir),today).slice(0,Math.max(0,limit-rows.filter(x=>x.on===today).length)),tally={},stats={fetched:0,failed:0,fetchMs:0,bytes:0},retried=new Set();let silent=0,refused=0,left=0,stop=false;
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
    try{result=await compare(r,t,ask,work,dir===DIR?'public/read':path.join(dir,'read'))}catch(e){
      if(e.stopped){left++;continue}
      // A source that did not answer is asked once more, after all the others.
      if(e.again&&!retried.has(r.id)){retried.add(r.id);list.push(r);continue}
      result={s:'unread',why:e.message.slice(0,60)}}
    finally{fs.rmSync(work,{recursive:true,force:true})}
    tally[result.s]=(tally[result.s]||0)+1;if(result.financial)tally['financial_'+result.financial.status]=(tally['financial_'+result.financial.status]||0)+1;rows=rows.filter(x=>x.id!==r.id||x.rev!==r.rev);rows.push({id:r.id,rev:r.rev,on:today,...result});save()}}));
  console.log('Compared with the document:',JSON.stringify({...tally,left,...stats,seconds:Math.round((Date.now()-began)/1000)}));
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
  if(process.argv[2]==='waiting'){const day=indianDay();console.log('made='+madeOn(stored(fileOf(day)),day)+'\nwaiting='+waiting(await siteList()||[],everything(DIR),day).length)}
  else await main(Math.min(DAY_MOST,+process.argv[2]||DAY_MOST),+process.env.CHECK_MINUTES||40)}
