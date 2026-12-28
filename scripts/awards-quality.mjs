// How complete and consistent the award data of the tender archive is. Reads its two bulk files, only when they have changed since the last
// check, and never the website's own database: node scripts/awards-quality.mjs [folder for the downloaded files]
// Writes public/checks/awards.json (awards whose value is doubtful, numbers only) and awards-years.json (completeness by year of award).
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {pipeline} from 'node:stream/promises';
import {Readable} from 'node:stream';
import zlib from 'node:zlib';
import {pathToFileURL} from 'node:url';
// Rows of a CSV file, with quoted commas and line breaks.
export async function* rows(stream){
  let head=null,row=[],cell='',quoted=false,maybe=false;stream.setEncoding('utf8');
  const end=()=>{row.push(cell);cell='';const r=row;row=[];if(!head){head=r;return null}return Object.fromEntries(head.map((h,i)=>[h,r[i]??'']))};
  for await(const s of stream){for(let i=0;i<s.length;i++){const c=s[i];
    if(quoted){if(c!=='"'){let j=s.indexOf('"',i);if(j<0)j=s.length;cell+=s.slice(i,j);i=j-1;continue}quoted=false;maybe=true;continue}
    if(c==='"'){if(maybe)cell+='"';quoted=true;maybe=false;continue}maybe=false;
    if(c===','){row.push(cell);cell='';continue}
    if(c==='\n'){const r=end();if(r)yield r;continue}
    if(c!=='\r')cell+=c}}
  if(cell||row.length){const r=end();if(r)yield r}}
export const file=f=>fs.createReadStream(f).pipe(zlib.createGunzip());
const num=v=>v!=null&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
// Why the award value of one tender does not fit its own other figures, or null. Estimate, accepted bid and award are compared, never mixed.
// An accepted bid far below the award is normal: many bids quote a price for one piece. An award that agrees with the accepted bid is
// not doubted because of an odd estimate; only if it is also below ₹1,000 is it taken for a price for one unit.
// est: estimate; award: value on the tender; bids: accepted bids as {quoted, awarded, currency}.
export const REASONS=['zero','two_values','far_from_both','above_estimate','below_estimate','below_bid','unit_price'];
export function judge({est,award,bids=[]}){
  const one=bids.length===1?bids[0]:null,a=award??one?.awarded??null;if(a==null)return null;if(a===0)return 'zero';
  if(bids.some(b=>b.currency&&b.currency!=='INR'))return null;
  if(award!=null&&one?.awarded>0&&Math.max(award/one.awarded,one.awarded/award)>=10)return 'two_values';
  const e=est>0?a/est:null,q=one?.quoted>0?a/one.quoted:null;
  if(e!=null&&q!=null&&(e>=10&&q>=10||e<=.1&&q<=.1))return 'far_from_both';
  if(q==null){if(e>=10)return 'above_estimate';return e!=null&&e<=.01&&bids.length<2?'below_estimate':null}
  if(e==null)return q<=.01?'below_bid':null;
  return e<=.001&&a<1000&&q>.1&&q<10?'unit_price':null}
const DAY=/^\d{4}-\d\d-\d\d/,real=d=>DAY.test(d)&&new Date(d.slice(0,10)+'T00:00:00Z').toJSON()?.slice(0,10)===d.slice(0,10);
// What is wrong with an award date, or null.
export function dateProblem(awarded,closing,today){if(!awarded)return 'missing';if(!real(awarded)||awarded.slice(0,10)>today||awarded<'2007')return 'impossible';return real(closing)&&awarded.slice(0,10)<closing.slice(0,10)?'before_closing':null}
// One row for each year of award. "technical": the status of at least one bidder names the technical stage; later statuses replace earlier ones,
// so the real share can be higher. "value": one value for the whole award; several accepted bids without a total have none.
export const FIELDS=['awarded','bidders','technical','winner','value','date','doubtful'];
export async function check(tenders,bidRows,{today,asOf}){
  const bids=new Map(),years={},total=FIELDS.map(()=>0),lists=Object.fromEntries(REASONS.map(r=>[r,[]])),seen=new Set(),foreign=[];
  for await(const r of bidRows){let x=bids.get(r.tender_id);if(!x)bids.set(r.tender_id,x={technical:false,accepted:[]});if(/technical/i.test(r.status))x.technical=true;
    if(/^accepted-aoc$/i.test(r.status))x.accepted.push({quoted:num(r.value_inr),awarded:num(r.awarded_value_inr),currency:r.currency})}
  for await(const r of tenders){if(!r.tender_id||seen.has(r.tender_id))continue;seen.add(r.tender_id);if(!r.award_stage&&!r.awarded_at)continue;
    const b=bids.get(r.tender_id),accepted=b?.accepted||[],award=num(r.award_value_inr),value=award??(accepted.length===1?accepted[0].awarded:null),date=dateProblem(r.awarded_at,r.closing_at,today),why=judge({est:num(r.value_inr),award,bids:accepted});
    if(why)lists[why].push(r.tender_id);if(accepted.some(x=>x.currency&&x.currency!=='INR'))foreign.push([r.tender_id,r.value_inr,r.award_value_inr,r.award_value_raw,JSON.stringify(accepted)].join(' '));
    const y=date==='missing'||date==='impossible'?'unknown':r.awarded_at.slice(0,4),hit=[true,!!b,!!b?.technical,!!(r.awarded_to||accepted.length),value!=null,!date,!!why];
    for(const m of [years[y]??=FIELDS.map(()=>0),total])hit.forEach((h,i)=>{if(h)m[i]++})}
  for(const l of Object.values(lists))l.sort();
  return {doubtful:{as_of:asOf,...lists},years:{as_of:asOf,checked:today,fields:FIELDS,total,years:Object.fromEntries(Object.entries(years).sort(([a],[b])=>a<b?-1:1))},foreign}}
// The archive describes its files, with a checksum for each, in one small list. Unchanged checksums mean nothing is downloaded.
const LIST='https://api.reclaim.city/tenders/v1/bulk',HOST='https://tenders.reclaimchennai.city/',AGENT={'user-agent':'TamilNaduDataWatch/1.0 (public-interest records explorer)'};
const sha=async f=>{const h=createHash('sha256');for await(const b of fs.createReadStream(f))h.update(b);return h.digest('hex')};
export async function refresh(folder,out='public/checks'){
  const res=await fetch(LIST,{headers:AGENT,signal:AbortSignal.timeout(60000)});if(!res.ok)throw Error('List of files: HTTP '+res.status);const list=await res.json();
  const pick=t=>{const f=list.tables?.flatMap(x=>x.files||[]).find(f=>f.table===t&&f.format==='csv.gz');if(!f?.url?.startsWith(HOST)||!/^[0-9a-f]{64}$/.test(f.sha256))throw Error('No usable file for '+t);return f},files=[pick('tenders'),pick('bids')];
  let old=null;try{old=JSON.parse(fs.readFileSync(out+'/awards-years.json','utf8'))}catch{}
  if(old&&files.every(f=>old.files?.[f.table]===f.sha256))return 'unchanged';
  fs.mkdirSync(folder,{recursive:true});for(const f of files){const to=folder+'/'+f.table+'.csv.gz';if(fs.existsSync(to)&&await sha(to)===f.sha256)continue;
    const r=await fetch(f.url,{headers:AGENT,signal:AbortSignal.timeout(900000)});if(!r.ok)throw Error(f.table+': HTTP '+r.status);await pipeline(Readable.fromWeb(r.body),fs.createWriteStream(to));if(await sha(to)!==f.sha256)throw Error(f.table+': the download is not the file that the list describes')}
  const day=ms=>new Date(ms+19800000).toISOString().slice(0,10),r=await check(rows(file(folder+'/tenders.csv.gz')),rows(file(folder+'/bids.csv.gz')),{today:day(Date.now()),asOf:day(Math.min(...files.map(f=>Date.parse(f.generated_at))))});
  // A half-empty file must not replace a good check.
  if(!r.years.total[0]||old&&r.years.total[0]<old.total[0]*.9)throw Error('Far fewer awards than before ('+r.years.total[0]+'); nothing was changed');
  r.years.files=Object.fromEntries(files.map(f=>[f.table,f.sha256]));fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(out+'/awards.json',JSON.stringify(r.doubtful).replace(/\],"/g,'],\n"')+'\n');fs.writeFileSync(out+'/awards-years.json',JSON.stringify(r.years).replace(/\],"/g,'],\n"')+'\n');return r}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){const r=await refresh(process.argv[2]||'bulk');console.log(r==='unchanged'?'The archive’s files have not changed':JSON.stringify(r.years.total));
  if(process.argv[3]&&r!=='unchanged')fs.writeFileSync(process.argv[3],r.foreign.join('\n')+'\n')}
