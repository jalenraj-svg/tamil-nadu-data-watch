// Doubtful award values: when a value is doubted, how the site treats it, and how the weekly check behaves.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {shared,server} from '../scripts/assemble.mjs';
import {REASONS,FIELDS,judge,dateProblem,check,rows} from '../scripts/awards-quality.mjs';
const bid=(quoted,awarded=quoted,currency='INR')=>({quoted,awarded,currency});
// Agreement with the winning bid settles a value, however odd the estimate; a bid that quotes a price for one piece is normal.
for(const x of [{est:1e6,award:9e5,bids:[bid(9e5)]},{est:3e5,bids:[bid(12.8,133725)]},{est:1e8,bids:[bid(2e5)]},{est:null,award:5e6},{est:1e6,bids:[bid(1),bid(2)]},{est:1e6},{est:1e6,award:5e6,bids:[bid(100,100,'USD')]}])assert.equal(judge(x),null,JSON.stringify(x));
for(const [why,x] of Object.entries({zero:{est:1e6,award:0},two_values:{est:1e6,award:1e6,bids:[bid(1e6,1e5)]},far_from_both:{est:1e6,bids:[bid(1e6,1e4)]},above_estimate:{est:1e5,award:1e6},below_estimate:{est:1e6,award:1e4},below_bid:{bids:[bid(1e6,1e4)]},unit_price:{est:1e6,bids:[bid(75.8)]},foreign:{est:1e7,bids:[bid(4162702.5,49500,'USD')]}}))assert.equal(judge(x),why);
assert.deepEqual([['',''],['2024-02-30','2024-01-01'],['2027-01-01','2024-01-01'],['2024-01-01','2024-02-01'],['2024-02-02','2024-02-01']].map(([a,c])=>dateProblem(a,c,'2026-12-29')),['missing','impossible','impossible','before_closing',null]);
// Counting: a repeated line once, a tender without an award not at all.
{const T=[['2024_A_1_1',1e6,'AOC','2024-05-01','2024-04-01','Firm, "A"',9e5],['2024_A_1_1',1e6,'AOC','2024-05-01','2024-04-01','Firm A',9e5],['2024_A_2_1',1e6,'AOC','2024-05-01','2024-04-01','',''],['2024_A_3_1',1e6,'','','2024-04-01','','']],names=['tender_id','value_inr','award_stage','awarded_at','closing_at','awarded_to','award_value_inr'];
  async function* text(s){yield s}const stream=s=>Object.assign(text(s),{setEncoding(){}}),q=v=>'"'+String(v).replace(/"/g,'""')+'"',csv=l=>stream(l.map(r=>r.map(q).join(',')).join('\n')+'\n');
  const r=await check(rows(csv([names,...T])),rows(csv([['tender_id','status','value_inr','awarded_value_inr','currency'],['2024_A_2_1','Accepted-AOC','75.8','75.8','INR'],['2024_A_2_1','Rejected-Technical','','','']])),{today:'2026-12-29',asOf:'2026-12-26'});
  assert.deepEqual(r.years.years,{2024:[2,1,1,2,2,2,1]});assert.deepEqual(r.doubtful.unit_price,['2024_A_2_1'])}
// The published files: numbers only, each tender once, and both files agree.
const list=JSON.parse(fs.readFileSync('public/checks/awards.json','utf8')),years=JSON.parse(fs.readFileSync('public/checks/awards-years.json','utf8')),all=REASONS.flatMap(r=>list[r]);
assert.deepEqual(Object.keys(list),['as_of',...REASONS]);assert.equal(new Set(all).size,all.length);assert.ok(all.every(x=>/^\d{4}_[A-Za-z0-9]+_\d+_\d+$/.test(x)));assert.ok(fs.statSync('public/checks/awards.json').size<100000);
assert.deepEqual(years.fields,FIELDS);assert.equal(years.total.at(-1),all.length);FIELDS.forEach((f,i)=>{assert.equal(Object.values(years.years).reduce((n,y)=>n+y[i],0),years.total[i],f);assert.ok(years.total[i]<=years.total[0])});
// Lists: the doubtful value never stands as the award value, the printed one is kept, and the saved copy is not changed.
const asset={};let reads=0;const env={ASSETS:{fetch:async r=>{reads++;const x=asset[new URL(r.url).pathname];return new Response(x??'',{status:x?200:404})}}};
const s=vm.createContext({URL,URLSearchParams,Response,Request,TextEncoder,crypto,console:{...console,error(){}},setTimeout,clearTimeout,AbortSignal,atob,btoa});vm.runInContext('const PAGE="";'+shared()+server().replace(/export default/,'globalThis.worker=')+';globalThis.t={tenderSearch,checkedAward,reset(){awardList=null;awardListAt=0}};searchTenders=async()=>({count:3,results:globalThis.saved})',s);
const plain=x=>JSON.parse(JSON.stringify(x)),row=(id,award_amount)=>({tender_id:id,status:'awarded',value_inr:1e6,award_amount,award_winner:'Firm A'});
s.saved=[row('2024_A_1_1',75.8),row('2024_A_2_1',9e5),row('2024_A_3_1',0),row('2024_A_4_1',5),row('2024_A_5_1',null)];asset['/checks/awards.json']=JSON.stringify({as_of:'2026-12-21',zero:['2024_A_4_1'],unit_price:['2024_A_1_1']});
let d=plain(await s.t.tenderSearch(env));assert.deepEqual(d.results.map(r=>r.award_amount),[null,9e5,null,5,null]);assert.deepEqual(d.results.map(r=>r.award_doubt),[{why:'unit_price',value:75.8,as_of:'2026-12-21'},undefined,{why:'zero',value:0},undefined,undefined]);assert.equal(d.count,3);assert.equal(s.saved[0].award_amount,75.8);
await s.t.tenderSearch(env);assert.equal(reads,1,'the list is read once, not for every visitor');
// Without the list the search still answers.
s.t.reset();delete asset['/checks/awards.json'];d=plain(await s.t.tenderSearch(env));assert.deepEqual(d.results.map(r=>r.award_amount),[null,null,null,null,null]);
s.t.reset();assert.equal(plain(await s.t.checkedAward({},row('2024_A_1_1',7))).award_amount,null);assert.equal(await s.t.checkedAward(env,null),null);
// The record page: as printed, with one sentence, in both languages; a certain value has none.
const els={},el=q=>els[q]??={dataset:{},style:{},innerHTML:'',classList:{add(){},remove(){}}},read=f=>fs.readFileSync('src/ui/'+f+'.js','utf8');
const u=vm.createContext({console,setTimeout,clearTimeout,URL,location:{origin:'https://site.test'},localStorage:{getItem:()=>null,setItem(){}},document:{querySelector:el,querySelectorAll:()=>[],documentElement:{}},fetch:async()=>({ok:true,json:async()=>({topics:{},records:{}})})});
vm.runInContext(shared()+['base','home','record','pictures','coverage'].map(read).join('')+";const orgName=o=>o;const amendmentHtml=()=>'',recordTools=()=>'',wireRecord=()=>{},remembered=()=>'',marked=esc,mine={districts:[]},followLabel=()=>'';let entry={},lastBrowse=null;const GROUP={};globalThis.ui={DOUBTS,infographic,caption,set:(l,r)=>{lang=l;currentPage='detail';currentRecord=r},draw:renderDetail}",u);
const draw=async(l,r)=>{u.ui.set(l,r);await u.ui.draw();return els['#detail'].innerHTML},award=(why,v,x={})=>({...row('2024_A_1_1',null),title:'Supply of clamps',organisation:'TANGEDCO',published_at:'2024-01-01',closing_at:'2024-02-01',award_doubt:{why,value:v,as_of:'2026-12-21'},bids:[{bidder:'Firm A',status:'Accepted-AOC',value_inr:v,awarded_inr:v,...x}]});
assert.deepEqual(Object.keys(u.ui.DOUBTS).sort(),[...REASONS].sort());
for(const why of REASONS)for(const [i,l] of ['en','ta'].entries()){const h=await draw(l,award(why,73.0081)),line=u.ui.DOUBTS[why][i];assert.equal(h.split(line).length,2,why+' '+l);assert.match(line,/^[^.]+\.$/);assert.ok(h.includes('73.0081'),'as printed');assert.ok(!h.includes('<strong>₹73'),'never drawn as a certain amount');assert.equal(h.includes('₹73.0081'),why!=='foreign')}
assert.ok((await draw('en',award('foreign',49500,{currency:'USD'}))).includes('49,500 USD'));
let h=await draw('en',{...award('zero',0),award_amount:9e5,award_doubt:undefined});assert.ok(!h.includes('Doubtful')&&h.includes('₹9 lakh'));
// The infographic and the caption never state it.
for(const ta of [false,true])assert.ok(!u.ui.infographic(award('unit_price',7531),ta).includes('7,531'));assert.ok(!u.ui.caption(award('unit_price',7531)).includes('7,531'));
assert.ok(u.ui.caption(award('unit_price',7531)).includes('Doubtful'));
{const archive={tender_id:'2024_A_1_1',title:'Supply of clamps',status:'awarded',value_inr:1e6,bids:[{bidder:'Firm A',status:'Accepted-AOC',value_inr:75.8,awarded_value_inr:7531}]};s.fetch=async()=>Response.json(archive);
  asset['/checks/awards.json']=JSON.stringify({as_of:'2026-12-21',unit_price:['2024_A_1_1']});s.t.reset();const none={prepare:()=>({bind(){return this},first:async()=>null,all:async()=>({results:[]}),run:async()=>({results:[]})})},get=p=>s.worker.fetch(new Request('https://site.test'+p),{...env,DB:none},{waitUntil(){}});
  const t=await (await get('/api/tender/2024_A_1_1')).json();assert.equal(t.award_amount,null);assert.equal(t.award_doubt.value,7531);assert.equal(t.bids[0].awarded_inr,7531,'the bid stays as printed');
  const svg=await (await get('/card/tender/2024_A_1_1.svg')).text();assert.ok(svg.includes('Supply of clamps')&&!svg.includes('7,531'));const page=await get('/record/tender/2024_A_1_1');assert.equal(page.status,200);assert.ok(!(await page.text()).includes('7,531'))}
// The coverage page shows every year, rounded down.
{const box=el('#awardYears');u.fetch=async()=>({ok:true,text:async()=>JSON.stringify(years),json:async()=>years});for(const l of ['en','ta']){vm.runInContext("lang='"+l+"';currentPage='coverage'",u);await vm.runInContext('loadAwardYears()',u);assert.equal(box.hidden,false);assert.equal(box.innerHTML.match(/<tr>/g).length,Object.keys(years.years).length+2);assert.ok(!/NaN|undefined/.test(box.innerHTML))}}
console.log('Award checks passed');
