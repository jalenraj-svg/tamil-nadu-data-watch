import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=(fs.readFileSync('src/shared.js','utf8')+fs.readFileSync('src/server.js','utf8')).replace('export default {','const handler = {');
const context=vm.createContext({englishQuery:q=>q,URL,URLSearchParams,Date,Number,encodeURIComponent,console,btoa,AbortSignal,Response,SEED:{gos:[],tenders:[]},BACKFILL:{gazette:[],historical:[]},fetch:(...a)=>globalThis.mockFetch(...a)});
vm.runInContext(source+';globalThis.test={parseRows,parseGO,parseExtra,parseOrdinary,awardInfo,safeTenderParams,collectGazette,cleanGO,tenderList,tenderSearch,saveRecentAwards,topUpAwards,refresh,listPage}',context);
const f=context.test;
const go='<table><tr><td><a href="/government/government-orders/letter/">Letter No.42</a></td><td>Finance Department</td><td>Test record</td><td>2 July 2026</td><td><a href="https://cms.tn.gov.in/order.pdf">Official PDF</a></td></tr></table>';
let g=f.parseGO(f.parseRows(go,'https://www.tamilnadudata.org/government/government-orders/'));assert.equal(g.records.length,1);assert.equal(g.records[0].recordType,'letter');assert.equal(g.status,'partial');assert.equal(g.sourceCount,469);
const extra='<table><tr><td>538</td><td>22-12-2026</td><td><a href="extraordinary/2026/538.pdf">Part II</a></td><td>Notification</td><td>Test</td><td>Finance</td><td>G.O. 66</td></tr><tr><td>538</td><td>22-12-2026</td><td><a href="extraordinary/2026/538.pdf">Part II</a></td><td>Notification</td><td>Another notification</td><td>Finance</td><td>G.O. 67</td></tr></table>';
let ex=f.parseExtra(f.parseRows(extra,'https://stationeryprinting.tn.gov.in/extra_ordinary_lists.php'));assert.equal(ex.records.length,2);assert.notEqual(ex.records[0].id,ex.records[1].id);assert.equal(ex.status,'partial');
const ord='<table><tr><!-- <td>bogus</td> --><td><a href="gazette_list_details.php?id=NTE=&amp;date=abc">51<br> dated:23-12-2026</a></td><td>Notifications</td></tr></table>';
let o=f.parseOrdinary(f.parseRows(ord,'https://stationeryprinting.tn.gov.in/Gazette_Publications_2008.php'));assert.equal(o.records.length,1);assert.equal(o.records[0].issueNumber,51);assert.equal(o.status,'partial');
let a=f.awardInfo({published_at:'2026-12-28',closing_at:'2024-01-11',awarded_at:'2024-03-01T18:02:47',value_inr:12340842,bids:[{status:'Accepted-AOC',bidder:'S Kannan',awarded_value_inr:12172827}]});assert.equal(a.award_date,'2024-03-01T18:02:47');assert.equal(a.award_amount,12172827);assert.equal(a.award_winner,'S Kannan');assert.equal(f.awardInfo({published_at:'2026-12-28',last_updated_at:'2026-12-28',value_inr:123}).award_date,null);assert.equal(f.awardInfo({value_inr:123,bids:[{status:'Accepted-AOC',bidder:'A',value_inr:111}]}).award_amount,null);
let p=f.safeTenderParams(new URL('https://example.test/?status=awarded&published_from=2026-12-01&sort=published_desc'));assert.equal(p.get('sort'),'closing_desc');assert.equal(p.has('published_to'),false);assert.notEqual(p.get('published_from'),'2026-12-01');assert.match(p.get('published_from'),/^\d{4}-\d{2}-\d{2}$/);assert.equal(p.get('limit'),'10');
// The live Gazette pages leave most </tr> and some </td> tags unclosed.
const xrow=(n,d)=>`<tr><td>${n}</td><td>${d}</td><td><a href="extraordinary/x/${n}.pdf">Part II</a></td><td>Notification</td><td>Subject ${n}<td>Finance</td><td>G.O. ${n}</td>`;
const xpage=rows=>'<table><tr><th>No</th></tr>'+rows+'</td></td></tr></table>';
const orow=(n,d)=>`<tr><!-- <td>x</td><td> --><td><a href="gazette_list_details.php?id=${n}">${n}<br>dated:${d}</a></td><td>Notifications`;
let u1=f.parseExtra(f.parseRows(xpage(xrow(1,'02-01-2026')+xrow(2,'03-01-2026')+xrow(3,'04-01-2026')),'https://stationeryprinting.tn.gov.in/a.php'));
assert.equal(u1.records.length,3);assert.equal(u1.records[1].title,'Subject 2');assert.equal(u1.records[1].department,'Finance');assert.equal(u1.records[2].goReference,'G.O. 3');assert.match(u1.records[2].source,/3\.pdf$/);
let u2=f.parseOrdinary(f.parseRows(xpage(orow(1,'07-01-2026')+orow(2,'14-01-2026')),'https://stationeryprinting.tn.gov.in/a.php'));assert.equal(u2.records.length,2);
// Year rollover: 2027 is collected beside 2026, and an empty new year stays partial.
const pages=empty=>async url=>{const y=Buffer.from(new URL(url).searchParams.get('id'),'base64').toString(),extra=url.includes('extra_ordinary');const max=y==='2026'?(extra?530:51):(empty?0:2);let r='';for(let i=1;i<=max;i++)r+=(extra?xrow:orow)(i,'02-01-'+y);return new Response(xpage(r))};
globalThis.mockFetch=pages(false);let y1=await f.collectGazette(2027);assert.equal(y1.status,'synced');assert.equal(y1.records.length,585);assert.equal(new Set(y1.records.map(r=>r.id)).size,585);
globalThis.mockFetch=pages(true);let y2=await f.collectGazette(2027);assert.equal(y2.status,'partial');assert.equal(y2.records.length,581);
globalThis.mockFetch=async()=>new Response('',{status:403});let y3=await f.collectGazette(2026);assert.equal(y3.status,'partial');assert.match(y3.extraordinary.error,/403/);
// Awards: winner and value come from the tender detail when the list omits them; one failed lookup must not fail the page.
const calls=[];globalThis.mockFetch=async url=>{calls.push(url);if(url.includes('?'))return Response.json({count:3,results:[{tender_id:'A_1',status:'awarded',closing_at:'2026-01-01',awarded_at:'2026-02-01',awarded_to:'Firm A',award_value_inr:100},{tender_id:'B_1',status:'awarded',closing_at:'2026-01-01',awarded_at:'2026-02-02',awarded_to:null,award_value_inr:null,value_inr:999},{tender_id:'C_1',status:'awarded',closing_at:'2026-01-01',awarded_at:'2026-02-03',value_inr:999}]});if(url.endsWith('C_1'))throw Error('timeout');return Response.json({bids:[{status:'Accepted-AOC',bidder:'Firm B',awarded_value_inr:200}]})};
let aw=await f.tenderList(f.safeTenderParams(new URL('https://example.test/?status=awarded')));assert.equal(aw.results[1].award_winner,'Firm B');assert.equal(aw.results[1].award_amount,200);assert.equal(aw.results[2].award_amount,null);assert.equal(aw.results[2].award_detail_unavailable,true);assert.ok(!calls.some(u=>u.endsWith('A_1')));
assert.equal(f.cleanGO({title:'Ministry of Consumer Affairs, Food'}).amount,undefined);assert.equal(f.cleanGO({title:'Officers, 2026 rules for Rs. 25 lakhs'}).amount,2500000);
assert.equal(f.cleanGO({title:'Waiver of Rs.5,932.23 crore'}).amount,59322300000);
// Saved copies keep awards available when the shared archive is slow.
const db=new Map(),env={DB:{prepare:sql=>({bind(...a){this.a=a;return this},async first(){const r=db.get(this.a[0]);return r?{body:r[0],updated_at:r[1]}:null},async run(){if(sql.startsWith('INSERT'))db.set(this.a[0],[this.a[1],this.a[2]]);if(sql.startsWith('UPDATE'))db.set(this.a[1],[this.a[0],db.get(this.a[1])[1]])}})}};
const params=q=>f.safeTenderParams(new URL('https://example.test/?'+q));let down=false,searches=0;
globalThis.mockFetch=async url=>{if(down)throw Error('timeout');if(!url.includes('?'))return Response.json({bids:[]});searches++;const n=Number(new URL(url).searchParams.get('limit'));return Response.json({count:5000,results:Array.from({length:n},(_,i)=>({tender_id:'T_'+i,title:'Work '+i,status:'awarded',closing_at:'2026-01-01',awarded_at:'2026-02-01',awarded_to:'Firm',award_value_inr:i+1}))})};
let sr=await f.saveRecentAwards(env);assert.equal(sr.count,100);
let looked=0;const page=globalThis.mockFetch;globalThis.mockFetch=async url=>{if(!url.includes('?')){looked++;return Response.json({bids:[{status:'Accepted-AOC',bidder:'Found',awarded_value_inr:5}]})}const n=100;return Response.json({count:5000,results:Array.from({length:n},(_,i)=>({tender_id:'T_'+i,status:'awarded',awarded_at:'2026-02-01',awarded_to:null}))})};
const env2={DB:env.DB},keep=db.get('awards_recent');db.delete('awards_recent');let n1=await f.saveRecentAwards(env2);assert.equal(looked,40);assert.equal(n1.detailsUnavailable,60);looked=0;let n2=await f.saveRecentAwards(env2);assert.equal(looked,40);assert.equal(n2.detailsUnavailable,20);
db.set('awards_recent',keep);globalThis.mockFetch=page;searches=1;
let s1=await f.tenderSearch(env,params('status=awarded&limit=10&offset=20'));assert.equal(s1.mode,'saved copy');assert.equal(s1.results[0].tender_id,'T_20');assert.equal(s1.count,5000);assert.equal(s1.scope,'recent');assert.equal(params('status=awarded&q=road').has('published_from'),false);await f.topUpAwards(env);assert.ok(s1.updated);assert.equal(searches,1);
let s2=await f.tenderSearch(env,params('status=awarded&q=road&limit=10'));assert.equal(s2.mode,'live archive');
down=true;for(const [k,v] of db)if(k.startsWith('search:'))v[1]='2026-01-01T00:00:00.000Z';
let s3=await f.tenderSearch(env,params('status=awarded&q=road&limit=10'));assert.equal(s3.mode,'saved copy');assert.equal(s3.updated,'2026-01-01T00:00:00.000Z');
let s4=await f.tenderSearch(env,params('status=awarded&q=Work 7&limit=10'));assert.equal(s4.mode,'partial cached snapshot');assert.match(s4.warning,/not archive totals/);assert.equal(s4.reason,'timeout');assert.ok(s4.results.length>1);
// Lists are stored ready to serve, and one-source runs keep the rest of the report.
db.clear();const again=x=>f.listPage(env,x).then(r=>r.json());down=false;globalThis.mockFetch=async url=>new Response(go);
await f.refresh(env,['gos']);assert.ok(db.has('page:1:gos'));assert.equal((await again('gos')).records.length,1);
db.set('page:1:gos',['{"records":["stored"]}','x']);assert.equal((await again('gos')).records[0],'stored');
await f.refresh(env,['gazette']);const rep=JSON.parse(db.get('last_attempt')[0]);assert.ok(rep.gos&&rep.gazette&&!rep.tenders);
assert.ok(fs.readFileSync('src/app.js','utf8').includes('collectorVersion==='+source.match(/COLLECTOR_VERSION=(\d+)/)[1]),'front end must expect the current collector version');
console.log('Data quality checks passed');
