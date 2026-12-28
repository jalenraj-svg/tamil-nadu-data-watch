// How complete and consistent the award data of the tender archive is. Reads its two bulk files (tenders.csv.gz, bids.csv.gz), never the
// website or the database: node scripts/awards-quality.mjs <tenders.csv.gz> <bids.csv.gz> <folder> <date of the files>
import fs from 'node:fs';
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
// not doubted because of an odd estimate; if it is tiny it is probably a price for one unit, which is counted but not called doubtful. est: estimate; award: value on the tender; bids: accepted bids as {quoted, awarded, currency}.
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
export const COLUMNS=['awarded','value_on_tender','value_from_bid_only','several_accepted_no_total','no_value','one_accepted_bid','several_accepted_bids','bids_but_none_accepted','no_bid_listed','same_as_bid','differs_from_bid_under_1pct','differs_from_bid_1_to_25pct','differs_from_bid_more','award_10x_estimate_or_more','award_tenth_of_estimate_or_less','estimate_missing','date_missing','date_impossible','date_before_closing','looks_like_unit_price','value_doubtful'];
const MOST=500;
export async function check(tendersFile,bidsFile,{today,asOf}){
  const bids=new Map(),total={tenders:0,bids:0,marked_awarded:0,accepted_bid_but_not_marked_awarded:0,cancelled:0,foreign_currency:0},years={},orgs={},both={},reasons=Object.fromEntries(REASONS.map(r=>[r,0])),listed=[],samples={},seen=new Set();
  for await(const r of rows(file(bidsFile))){total.bids++;let x=bids.get(r.tender_id);if(!x)bids.set(r.tender_id,x=[]);if(/^accepted-aoc$/i.test(r.status))x.push({quoted:num(r.value_inr),awarded:num(r.awarded_value_inr),currency:r.currency})}
  for await(const r of rows(file(tendersFile))){if(seen.has(r.tender_id))continue;seen.add(r.tender_id);total.tenders++;if(r.cancelled_at)total.cancelled++;
    const all=bids.get(r.tender_id),acc=all||[];if(!r.award_stage&&!r.awarded_at){if(acc.length)total.accepted_bid_but_not_marked_awarded++;continue}total.marked_awarded++;
    const T=num(r.award_value_inr),E=num(r.value_inr),one=acc.length===1?acc[0]:null,a=T??one?.awarded??null,q=one?.quoted>0&&a!=null?a/one.quoted:null,e=E>0&&a!=null?a/E:null,date=dateProblem(r.awarded_at,r.closing_at,today),kind=judge({est:E,award:T,bids:acc}),why=kind==='unit_price'?null:kind,foreign=acc.some(b=>b.currency&&b.currency!=='INR');if(foreign)total.foreign_currency++;
    const hit={awarded:1,value_on_tender:T!=null,value_from_bid_only:T==null&&a!=null,several_accepted_no_total:T==null&&acc.length>1,no_value:a==null&&acc.length<2,one_accepted_bid:!!one,several_accepted_bids:acc.length>1,bids_but_none_accepted:!!all&&!acc.length,no_bid_listed:!all,
      same_as_bid:q===1,differs_from_bid_under_1pct:q!=null&&q!==1&&Math.abs(q-1)<.01,differs_from_bid_1_to_25pct:q!=null&&Math.abs(q-1)>=.01&&Math.abs(q-1)<=.25,differs_from_bid_more:q!=null&&Math.abs(q-1)>.25,
      award_10x_estimate_or_more:!foreign&&e!=null&&e>=10,award_tenth_of_estimate_or_less:!foreign&&e!=null&&e<=.1,estimate_missing:!(E>0),date_missing:date==='missing',date_impossible:date==='impossible',date_before_closing:date==='before_closing',looks_like_unit_price:kind==='unit_price',value_doubtful:!!why};
    // The year of the award; without a usable award date, "unknown".
    const y=date==='missing'||date==='impossible'?'unknown':r.awarded_at.slice(0,4),o=r.organisation.split('||')[0].trim()||'Not stated';
    for(const m of [years[y]??=COLUMNS.map(()=>0),orgs[o]??=COLUMNS.map(()=>0)])COLUMNS.forEach((c,i)=>{if(hit[c])m[i]++});
    const b=(both[o]??={})[y]??=[0,0,0];b[0]++;if(a!=null)b[1]++;if(why)b[2]++;
    if(kind)reasons[kind]++;if(why){const far=a>0?Math.max(...[e,q].filter(x=>x>0).map(x=>Math.abs(Math.log10(x))),0):99;listed.push([r.tender_id,why,a,far]);(samples[why]??=[]).push([r.tender_id,'E',E,'Q',one?.quoted,'B',one?.awarded,'T',T,r.title.slice(0,60)].join(' '))}}
  // The clearest cases first: no money at all, two award values, far from both other figures, then by distance.
  const order=['zero','two_values','far_from_both'],rank=x=>{const i=order.indexOf(x[1]);return i<0?order.length:i};
  listed.sort((x,y)=>rank(x)-rank(y)||y[3]-x[3]||(x[0]<y[0]?-1:1));const sorted=o=>Object.fromEntries(Object.entries(o).sort(([a],[b])=>a<b?-1:1)),sum=COLUMNS.map((_,i)=>Object.values(years).reduce((s,y)=>s+y[i],0));
  return {summary:{source:'Reclaim Chennai tender archive (tenders.reclaimchennai.city), bulk files',as_of:asOf,checked:today,note:'Completeness and consistency of the archive’s records. It says nothing about the tenders themselves.',total,doubtful:{count:listed.length,listed:Math.min(MOST,listed.length)},reasons,columns:COLUMNS,all:sum,years:sorted(years),organisations:sorted(orgs),organisation_year_columns:['awarded','with_value','value_doubtful'],organisation_years:sorted(Object.fromEntries(Object.entries(both).map(([k,v])=>[k,sorted(v)])))},
    doubtful:{source:'tenders.reclaimchennai.city',as_of:asOf,tenders:sorted(Object.fromEntries(listed.slice(0,MOST).map(([id,why,a])=>[id,[why,a]])))},samples}}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){const [t,b,out,asOf,sampleFile]=process.argv.slice(2);if(!asOf)throw Error('Use: node scripts/awards-quality.mjs <tenders.csv.gz> <bids.csv.gz> <folder> <date of the files> [samples file]');
  const r=await check(t,b,{today:new Date(Date.now()+19800000).toISOString().slice(0,10),asOf});fs.mkdirSync(out,{recursive:true});fs.writeFileSync(out+'/summary.json',JSON.stringify(r.summary)+'\n');fs.writeFileSync(out+'/doubtful.json',JSON.stringify(r.doubtful).replace(/\],"/g,'],\n"')+'\n');
  if(sampleFile)fs.writeFileSync(sampleFile,Object.entries(r.samples).map(([k,v])=>`## ${k} ${v.length}\n`+v.filter((_,i)=>i%Math.ceil(v.length/40)===0).join('\n')).join('\n')+'\n')}
