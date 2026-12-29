// The audit reports on Tamil Nadu of the Comptroller and Auditor General of India, from the list on its own site: node scripts/cag-reports.mjs
// Only what the list says is kept: title, the day the report was laid before the Assembly, kind of audit, subject and the links. English and Tamil
// editions are separate documents and are named so. Reading stops at the first page that holds nothing new. New rows go through the import inbox.
import {pathToFileURL} from 'node:url';
export const LIST='https://cag.gov.in/en/audit-report?gt=49&state%5B0%5D=88',FILES='https://d1jmc0u14z2tmp.cloudfront.net/uploads/download_audit_report/';
const AGENT={'user-agent':'TamilNaduDataWatch/1.0 (public-interest records; +https://tamil-nadu-data-watch.tndatawatch.workers.dev)'};
const MONTHS='January February March April May June July August September October November December'.split(' ');
const text=s=>s.replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&#0?39;|&rsquo;|&lsquo;/g,'’').replace(/&quot;|&ldquo;|&rdquo;/g,'"').replace(/&ndash;/g,'–').replace(/\s+/g,' ').trim();
const iso=s=>{const m=/(\d{1,2}) ([A-Z][a-z]+) (\d{4})/.exec(s),k=m?MONTHS.indexOf(m[2])+1:0;return k?m[3]+'-'+String(k).padStart(2,'0')+'-'+m[1].padStart(2,'0'):null};
// One page of the list, or null when the page is not the one we know.
export function parse(html){
  const total=/showing \d+ records? out of ([\d,]+) total/.exec(html);if(!total)return null;const rows=[];
  for(const b of html.replace(/<!--[\s\S]*?-->/g,'').split('<div class="AuditReportlisting">').slice(1)){
    const link=/<a href="([^"]*\/audit-report\/details\/(\d+))"[^>]*>([\s\S]*?)<\/a>/.exec(b),state=text(/<h5>([\s\S]*?)<\/h5>/.exec(b)?.[1]||''),pdf=/href="(https:\/\/[^"]+\.pdf)"/i.exec(b)?.[1]?.replace(/ /g,'%20')||null,date=iso(/<span class="dtn">([^<]*)/.exec(b)?.[1]||'');
    if(!link||state!=='Tamil Nadu')continue;const title=text(link[3]),types=[.../<div class="reportType">([\s\S]*?)<\/div>/.exec(b)?.[1].matchAll(/<span>([^<]+)<\/span>/g)||[]].map(m=>m[1].trim()),sector=text(/<div>\s*Sector:\s*<\/div>([\s\S]*?)<\/div>\s*<\/div>/.exec(b)?.[1]||'').replace(/\s*\|\s*/g,', ').replace(/,\s*$/,'');
    rows.push({id:link[2],title,date,types,sector,pdf})}
  return {total:Number(total[1].replace(/,/g,'')),rows}}
const tamil=r=>/\btamil\b(?! nadu)|[\u0b80-\u0bff]/i.test(r.title)||/[-_ ]tamil(?!-?_?nadu)/i.test(decodeURIComponent(r.pdf?.split('/').pop()||''));
export function record(r){
  const year=/\bof(?: the year)? ((?:19|20)\d\d)\b/i.exec(r.title)?.[1],date=r.date||year;if(!date||!r.pdf||r.title.length<8)return null;const no=/Report\s*(?:No\.?)?\s*[-:]?\s*(\d{1,2})\s*of\s*(?:the\s*year\s*)?(20\d\d|19\d\d)/i.exec(r.title),ta=tamil(r);
  // Where the list gives no day, the year that the title itself states stands alone.
  const title=r.title.replace(/\s*\((?:English|Tamil)\)/i,'').replace(/\s*-\s*Tamil\s*(?=-|$)/i,' ').replace(/\s+/g,' ').trim();
  return {id:'cag-'+r.id,grp:'d',kind:'audit',ref:(no?'CAG Report No. '+Number(no[1])+' of '+no[2]:'CAG report, '+date.slice(0,4))+(ta?' (Tamil edition)':''),dept:'Comptroller and Auditor General of India',title:title+(r.types.length||r.sector?' · '+[r.types.map(t=>t+' audit').join(', '),r.sector].filter(Boolean).join(' · '):''),date,issue:null,amount:null,source:r.pdf,archive:'https://cag.gov.in/en/audit-report/details/'+r.id,origin:'cag',go_ref:null}}
async function main(){
  const {add,files,DIR}=await import('./inbox.mjs'),fs=await import('node:fs'),known=new Set(files().filter(f=>f.startsWith('cag')).flatMap(f=>JSON.parse(fs.readFileSync(DIR+'/'+f,'utf8')).map(r=>r.id))),rows=[],left=[];let pages=1;
  for(let p=1;p<=pages&&p<=40;p++){const r=await fetch(LIST+'&page='+p,{headers:AGENT,signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error('CAG list: HTTP '+r.status);const d=parse(await r.text());if(!d)throw Error('The CAG list has changed; nothing was taken from it');
    pages=Math.ceil(d.total/10);const fresh=d.rows.filter(x=>!known.has('cag-'+x.id));for(const x of fresh){const y=record(x);y?rows.push(y):left.push(x)}if(p===1)console.log('On the list:',d.total);if(!fresh.length)break;await new Promise(f=>setTimeout(f,2500))}
  if(left.length)console.log('Left out, no date or file:',JSON.stringify(left));if(rows.length)console.log(JSON.stringify(add('cag',rows)));else console.log('Nothing new')}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)await main();
