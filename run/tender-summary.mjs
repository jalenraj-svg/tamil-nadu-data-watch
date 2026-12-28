// Yearly counts from the tender archive's own bulk file: node scripts/tender-summary.mjs tenders.csv.gz <when the file was made> <folder> <sha256 of the file>
// It writes two small files for the coverage page. No tender is copied, and no title, bidder or winner is read into them.
import fs from 'node:fs';
import zlib from 'node:zlib';
import {pathToFileURL} from 'node:url';
// The rows of a gzipped CSV as objects; quotes and line breaks inside a field are understood.
export async function* csv(file){let row=[],cell='',quoted=false,after=false,head=null;const done=()=>row.length===head.length?Object.fromEntries(head.map((h,k)=>[h,row[k]])):{unreadable:true};
  for await(const text of fs.createReadStream(file).pipe(zlib.createGunzip()).setEncoding('utf8')){let from=0;
    for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);
      if(quoted){if(c===34){cell+=text.slice(from,i);quoted=false;after=true;from=i+1}continue}
      if(c===34){cell+=after?'"':text.slice(from,i);quoted=true;after=false;from=i+1;continue}
      if(c===44||c===10){row.push(cell+text.slice(from,i));cell='';after=false;from=i+1;if(c===10){row.push(row.pop().replace(/\r$/,''));if(!head)head=row;else yield done();row=[]}}else after=false}
    if(from<text.length)cell+=text.slice(from)}
  if(cell||row.length){row.push(cell);yield done()}}
const amount=x=>{const v=String(x||'').replace(/,/g,'').trim();return /^\d+(\.\d+)?$/.test(v)?Number(v):null},days=(a,b)=>(Date.parse(b.slice(0,10))-Date.parse(a.slice(0,10)))/864e5;
export const PROBLEMS=['noPublished','future','oldNumber','closingFirst','openingFirst','longOpen','zeroEstimate','tinyEstimate','depositAbove','hugeEstimate'];
const YEAR=()=>({all:0,awarded:0,cancelled:0,none:0,estimate:0,amended:0}),BLANK='(not stated)';
// `made` is Indian time without a zone, like the dates in the file. The status rules are the archive's own; its yearly counts give the same result.
export async function summarise(rows,made){
  const years={},orgs={},undated=YEAR(),problems=Object.fromEntries(PROBLEMS.map(k=>[k,0])),by={},ids=new Set();let total=0,repeated=0,unreadable=0,open=0;
  for await(const r of rows){if(r.unreadable){unreadable++;continue}total++;if(ids.has(r.tender_id))repeated++;ids.add(r.tender_id);
    const p=r.published_at,c=r.closing_at,o=r.opening_at,y=p.slice(0,4),status=r.awarded_at?'awarded':r.cancelled_at?'cancelled':'none',est=amount(r.value_raw)??amount(r.value_inr),emd=amount(r.emd_raw);
    if(status==='none'&&c>made)open++;
    const org=r.organisation.split('||')[0].replace(/\s+/g,' ').trim()||BLANK,slot=p?years[y]??={...YEAR(),months:Array(12).fill(0),problems:{}}:undated,part=(orgs[org]??={})[p?y:0]??=YEAR();
    for(const n of [slot,part]){n.all++;n[status]++;if(est>0)n.estimate++;if(+r.corrigendum_count>0)n.amended++}
    if(p)slot.months[+p.slice(5,7)-1]++;
    const found={noPublished:!p,future:p>made,oldNumber:p&&/^\d{4}_/.test(r.tender_id)&&+r.tender_id.slice(0,4)<+y,closingFirst:p&&c&&c<p,openingFirst:c&&o&&o<c,longOpen:p&&c&&days(p,c)>365,zeroEstimate:est===0,tinyEstimate:est>0&&est<100,depositAbove:est>=100&&emd>=est,hugeEstimate:est>=1e10};
    for(const k of PROBLEMS)if(found[k]){problems[k]++;if(p)slot.problems[k]=(slot.problems[k]||0)+1}}
  const sum=k=>Object.values(years).reduce((n,x)=>n+x[k],0)+undated[k];
  const list=Object.entries(years).sort().map(([y,x])=>({year:+y,...x})),totals=Object.fromEntries(['all','awarded','cancelled','none','estimate','amended'].map(k=>[k,sum(k)]));
  if(totals.all!==total||totals.awarded+totals.cancelled+totals.none!==total)throw Error('The counts do not add up');
  return {summary:{made,totals:{...totals,openThen:open},undated,years:list,problems,repeated,unreadable},
    // One line for each organisation and year, in the order of the fields. Year 0 has no publication date.
    organisations:{made,fields:['year','all','awarded','cancelled','none','estimate','amended'],list:Object.fromEntries(Object.keys(orgs).sort((a,b)=>a.localeCompare(b,'en')).map(o=>[o,Object.entries(orgs[o]).map(([y,x])=>[+y,x.all,x.awarded,x.cancelled,x.none,x.estimate,x.amended])]))}}}
export const indian=utc=>new Date(Date.parse(utc)+19800000).toISOString().slice(0,19);
export function save(out,sha256,{summary,organisations}){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(out+'/summary.json',JSON.stringify({source:'https://tenders.reclaimchennai.city/bulk/v1/tenders.csv.gz',sha256,...summary})+'\n');
  fs.writeFileSync(out+'/organisations.json',JSON.stringify(organisations).replace(/("(?:[^"\\]|\\.)*":\[\[)/g,'\n$1')+'\n')}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){const [file,utc,out,sha256]=process.argv.slice(2);save(out,sha256,await summarise(csv(file),indian(utc)))}
