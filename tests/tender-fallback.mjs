// A failed archive request must return only the matching saved rows, not the archive's total or an oversized page.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {shared,server} from '../scripts/assemble.mjs';
const c=vm.createContext({URL,URLSearchParams,Response,Request,TextEncoder,crypto,console:{...console,error(){}},setTimeout,clearTimeout,AbortSignal,atob,btoa});
vm.runInContext('const PAGE="";'+shared()+server().replace(/export default/,'globalThis.worker=')+';globalThis.t={fallbackTenders,searchTenders,safeTenderParams}',c);
const t=c.t,params=q=>new URLSearchParams(q),plain=x=>JSON.parse(JSON.stringify(x)),ids=d=>plain(d.results.map(r=>r.tender_id));
const row=(id,more={})=>({tender_id:id,title:'Road work Salem',organisation:'PWD',organisation_path:['PWD','Salem'],category:'Works',published_at:'2025-04-01T10:00:00',closing_at:'2025-04-10T15:00:00',status:'closed',value_inr:100000,...more});
const a=row('2025_A_1_1',{value_inr:150000,published_at:'2025-04-02T10:00:00'}),b=row('2025_A_2_1',{value_inr:90000}),goods=row('2025_A_3_1',{category:'Goods'}),unknown=row('2025_A_4_1',{value_inr:null}),wrong=row('2017_A_5_1',{published_at:'2025-04-03T10:00:00',closing_at:'2018-02-01T15:00:00'}),later=row('2025_A_6_1',{published_at:'2025-05-01T10:00:00',closing_at:'2025-05-10T10:00:00'}),different=row('2025_A_7_1',{organisation:'School Education',organisation_path:['School Education'],title:'PWD and road work Salem'});
const list=[a,b,goods,unknown,wrong,later,different];const fallback=q=>t.fallbackTenders(params(q),list);
assert.deepEqual(ids(fallback('org=PWD&category=Works&value_min=100000&value_max=160000&published_from=2025-04-01&published_to=2025-04-30&sort=published_desc')),['2025_A_1_1']);
assert.deepEqual(ids(fallback('org=School%20Education')),['2025_A_7_1']);
assert.equal(fallback('value_min=invalid').count,0);assert.equal(fallback('value_min=1').results.some(r=>r.tender_id===unknown.tender_id),false);
assert.equal(fallback('published_from=2025-04-01').results.some(r=>r.tender_id===wrong.tender_id),false);
assert.equal(fallback('published_to=2025-04-30').results.some(r=>r.tender_id===wrong.tender_id||r.tender_id===later.tender_id),false);
assert.equal(fallback('q=road+salem').count,list.length,'an undated search can still find older records with edited dates');
assert.deepEqual(ids(fallback('sort=published_desc&limit=1&offset=1')),['2025_A_1_1']);
// A tender whose publication date the portal overwrote stands last in a newest-first list, never on top.
assert.equal(ids(fallback('limit=50')).at(-1),wrong.tender_id);assert.equal(fallback('limit=1').count,list.length);
assert.deepEqual(ids(fallback('sort=value_asc&limit=1')),['2025_A_2_1']);assert.equal(fallback('sort=constructor&limit=2').results.length,2);
const goodAward=row('2025_A_8_1',{status:'awarded',award_winner:'Firm A',award_amount:78000,award_date:'2025-04-11',awarded_at:'2025-04-11'}),plainAward=row(goodAward.tender_id,{status:'awarded'}),notBidder=row('2025_A_9_1',{status:'awarded',title:'Firm A road work',award_winner:'Firm B',award_amount:1000});
const awards=t.fallbackTenders(params('status=awarded&bidder=Firm+A&value_min=90000'),[goodAward,plainAward,notBidder]);assert.deepEqual(ids(awards),[goodAward.tender_id]);assert.equal(awards.results[0].award_amount,78000);assert.equal(awards.results[0].value_inr,100000);assert.equal(awards.results[0].award_date,'2025-04-11');
// A cold unfiltered search used to return the whole copy, and its full archive count, even for limit=1.
const newest={count:764431,results:list};const db=new Map([['tenders',{body:JSON.stringify(newest),updated_at:'2025-05-11T00:00:00Z'}]]);
const env={DB:{prepare:()=>({bind(name){this.name=name;return this},first:async function(){return db.get(this.name)||null}})}};
c.fetch=async()=>{throw Error('Archive unavailable')};
const search=q=>t.searchTenders(env,t.safeTenderParams(new URL('https://site.test/?'+q)));
let d=await search('limit=1');assert.equal(d.results.length,1);assert.equal(d.count,list.length);assert.equal(d.mode,'partial cached snapshot');assert.match(d.warning,/not the full total/);
d=await search('limit=1&offset=1&sort=published_desc');assert.deepEqual(ids(d),['2025_A_1_1']);assert.equal(d.count,list.length);
d=await search('limit=1&sort=closing_asc');assert.deepEqual(ids(d),['2017_A_5_1']);assert.equal(d.results.length,1);
// Live newest-first list: overwritten dates are left out and further archive pages fill it; an old copy of the plain list is not served.
{const bad=n=>row('2022_B_'+n+'_1',{published_at:'2025-05-09T11:00:00',closing_at:'2023-01-05T15:00:00'}),good=n=>row('2025_B_'+n+'_1',{published_at:'2025-05-08T10:00:00',closing_at:'2025-05-20T15:00:00'}),asked=[];
  c.fetch=async u=>{const q=new URL(String(u.url||u)).searchParams;asked.push(q.get('offset'));const at=+q.get('offset');return Response.json({count:999,results:at?[good(1),good(2)]:Array.from({length:50},(_,i)=>bad(i))})};
  db.set('search:offset=0&limit=2',{body:JSON.stringify({count:1,results:[good(9)]}),updated_at:new Date(Date.now()-5*3600000).toISOString()});
  const live=await t.searchTenders(env,t.safeTenderParams(new URL('https://site.test/?limit=2&offset=0')),{waitUntil(){}});
  assert.deepEqual(ids(live),['2025_B_1_1','2025_B_2_1']);assert.equal(live.mode,'live archive');assert.equal(live.left_out,50);assert.deepEqual(asked,['0','50'])}
console.log('PASS tender fallback filters, estimated value, award separation, date checks, sort, deduplication and bounded pages');
// Search inside documents: excerpts are plain text with private numbers masked, and only well-formed tender numbers are linked.
{const asked=[];c.fetch=async u=>{asked.push(String(u));return Response.json({count:2,results:[{tender_id:'2025_CoC_1_1',tender_title:'Road <mark>work</mark>',organisation:'PWD',section:'Award',excerpt:'<mark>Financial sanction</mark> &amp; call 98765 43210 or a.b@x.gov.in, 044-25619300, Rs. 2500000'},{tender_id:'javascript:1',excerpt:'x'}]})};
  const run=vm.runInContext('documentSearch',c),d=plain(await run(params('q=financial+sanction')));assert.equal(d.results.length,1);assert.equal(d.results[0].title,'Road work');
  assert.ok(d.results[0].excerpt.startsWith('Financial sanction & call')&&d.results[0].excerpt.includes('Rs. 2500000'));assert.doesNotMatch(d.results[0].excerpt,/98765|@|25619300|<mark/);
  assert.match(asked[0],/\/search\/documents\?q=financial\+sanction&limit=10&offset=0$/);assert.equal((await run(params('q=ab'))).results.length,0);assert.equal(asked.length,1)}
