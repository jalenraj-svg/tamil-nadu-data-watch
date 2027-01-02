// Compares two independent lists with our records and writes what only they have into a review list: node scripts/source-watch.mjs
// Nothing found here becomes a record by itself: a person or the nightly check first opens the official document. No AI, no secret, no database write.
//  - Tamil Nadu Data: orders and letters since 10 May 2026, each with its link to the government's own file. One page is read; its robots file allows it.
//  - TN Gazette Archiver (MIT licence): this year's extraordinary Gazette and the ordinary issues and parts, with links to the official files.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
export const FILE='data/source-watch.json',TND='https://www.tamilnadudata.org/government/government-orders/',CSV='https://raw.githubusercontent.com/DigitalIndiaArchiver/TNGazette/main/data/',SITE='https://tamil-nadu-data-watch.tndatawatch.workers.dev';
const AGENT={'user-agent':'TamilNaduDataWatch/1.0 (public-interest records; +'+SITE+')'};
// The same file is written with and without www, %20 or a space, / or a backslash. The folder stays, because "26.pdf" exists more than once.
export const fileKey=u=>{let s=String(u||'');try{s=decodeURIComponent(s)}catch{}return s.replace(/\\/g,'/').replace(/^https?:\/\/(www\.)?/i,'').replace(/[?#].*$/,'').replace(/\s+/g,' ').trim().toLowerCase()};
export function csv(text){const rows=[];let row=[],cell='',q=false;for(let i=0;i<text.length;i++){const c=text[i];if(q){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else q=false}else cell+=c}else if(c==='"')q=true;else if(c===','){row.push(cell);cell=''}else if(c==='\n'){row.push(cell.replace(/\r$/,''));rows.push(row);row=[];cell=''}else cell+=c}
  if(cell||row.length){row.push(cell);rows.push(row)}const [head,...rest]=rows;return rest.filter(r=>r.length===head.length).map(r=>Object.fromEntries(head.map((h,i)=>[h.trim(),r[i].trim()])))}
const text=s=>s.replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&#8211;|&ndash;/g,'–').replace(/&#8217;|&rsquo;/g,'’').replace(/&#\d+;|&\w+;/g,' ').replace(/\s+/g,' ').trim();
// Only links to a government address count, so that a changed page cannot put anything else on the list.
const official=u=>{try{const h=new URL(u);return h.protocol==='https:'&&/(^|\.)tn\.gov\.in$/.test(h.hostname)?h.href:''}catch{return ''}};
export function tndRows(html){const out=[];for(const b of html.split(/<tr\b/i).slice(1)){const tr=b.split(/<\/tr>/i)[0],link=official(text(/href="(https:\/\/[^"]+\.pdf)"/i.exec(tr)?.[1]||'')),cells=[...tr.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(m=>text(m[1]));if(link&&cells.length>=4)out.push({ref:cells[0].slice(0,80),dept:cells[1].slice(0,90),said:cells[3].slice(0,30),link})}return out}
const dmy=s=>/^\d{4}-/.test(s)?s:s.split('-').reverse().join('-');
export function compare(theirs,ours,key){const have=new Set(ours),seen=new Set(),missing=[];let matched=0,repeated=0;for(const r of theirs){const k=key(r);if(seen.has(k)){repeated++;continue}seen.add(k);if(have.has(k))matched++;else missing.push(r)}return {listed:theirs.length,matched,repeated,missing}}
export const carried=(old,now,year)=>Object.fromEntries(Object.entries(old).filter(([k])=>!(k in now)&&k.endsWith(', '+(year-1))));
// Left out of our records on purpose: appointments of named people (Part I) and private notices (Part VI, Section 4).
export const leftOut=part=>/Part\s*[-–—]*\s*(?:I|1)\s*$/i.test(part)||/VI\W*Section\W*4/i.test(part);
const get=async u=>{const r=await fetch(u,{headers:AGENT,signal:AbortSignal.timeout(90000)});if(!r.ok)throw Error('HTTP '+r.status+' '+u);return r.text()},wait=ms=>new Promise(f=>setTimeout(f,ms));
async function ours(query){const out=[];for(let after=0;;){const d=JSON.parse(await get(SITE+'/api/records?export=1&limit=500&after='+after+'&'+query));out.push(...d.results);if(d.results.length<500)return out;after=d.after;await wait(800)}}
async function main(){
  const year=new Date(Date.now()+19800000).toISOString().slice(0,4),from='&from='+year+'-01-01',old=fs.existsSync(FILE)?JSON.parse(fs.readFileSync(FILE,'utf8')):{lists:{}},lists={};let failed=0;
  const list=async(name,f)=>{try{const r=await f();if(!r.listed)throw Error('the list is empty or has changed');lists[name]=r.missing;console.log(name+': '+r.listed+' listed, '+r.matched+' with us, '+r.repeated+' repeated, '+r.missing.length+' to check')}catch(e){const early=new Date(Date.now()+19800000).getUTCMonth()<2&&name.includes(year)&&/^HTTP 404 /.test(e.message); // early in a year the other lists may not have begun it
    if(!early)failed++;console.log(name+(early?': not published yet, ':': not read, ')+e.message);if(old.lists[name])lists[name]=old.lists[name]}};
  await list('Tamil Nadu Data',async()=>{const [t,o]=[tndRows(await get(TND)),await ours('group=orders&from=2026-01-01')];return compare(t,o.map(r=>fileKey(r.source)),r=>fileKey(r.link))});
  const gazette=await ours('group=gazette'+from);
  await list('Extraordinary Gazette, '+year,async()=>{const t=csv(await get(CSV+'ExtraOrdinaryGazattes_'+year+'.csv')).map(r=>({ref:'Extraordinary Gazette '+r['Issue No'],date:dmy(r['Issue Date']),part:r['Extraordinary Part & Section'],link:official(r['PDF Link'])})).filter(r=>r.link),files=new Map(t.map(r=>[fileKey(r.link),r]));return compare([...files.values()],gazette.map(r=>fileKey(r.source)),r=>fileKey(r.link))});
  await list('Ordinary Gazette issues, '+year,async()=>compare(csv(await get(CSV+'GazatteIssues_'+year+'.csv')).map(r=>({ref:'Ordinary Gazette '+Number(r['Issue No']),date:dmy(r.Date),link:official(r.URL)})),gazette.filter(r=>/^Ordinary Gazette \d+$/.test(r.ref)).map(r=>r.ref+'|'+r.date),r=>r.ref+'|'+r.date));
  // Late entries of last year are still unchecked in January: its lists stay when the names move to the new year.
  Object.assign(lists,carried(old.lists,lists,year));
  const next=JSON.stringify({about:'Documents that two independent lists have and our records do not. For checking against the official file; nothing here is a record.',lists},null,1)+'\n';
  if(!fs.existsSync(FILE)||fs.readFileSync(FILE,'utf8')!==next)fs.writeFileSync(FILE,next);if(failed)process.exitCode=1}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)await main();
