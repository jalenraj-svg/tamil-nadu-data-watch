// Parsers, amounts and tender rules, run against small samples of the official formats.
import assert from 'node:assert/strict';
import {shared,server} from '../scripts/assemble.mjs';
import fs from 'node:fs';
import vm from 'node:vm';
const source=shared()+server().replace(/^export default /m,()=>'const handler = ');
const context=vm.createContext({setTimeout,clearTimeout,URL,URLSearchParams,Date,console,btoa,atob,AbortSignal,Response,Request,crypto,TextEncoder,PAGE:'',fetch:(...a)=>globalThis.mockFetch(...a)});
vm.runInContext(source+';globalThis.test={parseRows,parseExtra,parseOrdinary,awardInfo,safeTenderParams,cleanGO,tenderList,tenderSearch,saveRecentAwards,SITE_PARSERS,parseDocs,orderKey,sameOrder,SITES}',context);
const f=context.test,plainOf=x=>JSON.parse(JSON.stringify(x));
// The live Gazette pages leave most </tr> and some </td> tags unclosed, and hold a few blank rows dated 1970.
const xrow=(n,d,s='Subject '+n)=>`<tr><td>${n}</td><td>${d}</td><td><a href="extraordinary/x/${n}.pdf">Part II</a></td><td>Notification</td><td>${s}<td>Finance</td><td>G.O. ${n}</td>`,wrap=r=>'<table><tr><th>No</th></tr>'+r+'</td></td></tr></table>',base='https://stationeryprinting.tn.gov.in/a.php';
let g=f.parseExtra(f.parseRows(wrap(xrow(1,'02-01-2026')+xrow(2,'03-01-2026','')+xrow(2,'03-01-2026')+xrow(9,'01-01-1970','')),base));
assert.equal(g.records.length,3);assert.equal(g.records[1].title,'G.O. 2');assert.notEqual(g.records[1].id,g.records[2].id);assert.equal(g.blank,1);assert.match(g.records[2].source,/2\.pdf$/);assert.equal(g.observedRows,3);
let o=f.parseOrdinary(f.parseRows(wrap('<tr><!-- <td>x</td><td> --><td><a href="gazette_list_details.php?id=1">51<br>dated:23-12-2026</a></td><td>Notifications'),base));assert.equal(o.records[0].issueNumber,51);
// Other official lists.
let p=f.SITE_PARSERS.tnpcb('<table><tr><td>1</td><td>G.O (Ms).No:91</td><td>13/06/2025</td><td>Environment, Climate Change - Orders issued.</td><td><a href="../PDF/a/GONo91_13625.pdf">View</a></td></tr><tr><td>2</td><td>G.O (Ms).No:4</td><td></td><td>No date</td><td><a href="x.pdf">View</a></td></tr></table>',f.SITES.tnpcb);
assert.equal(p.records.length,1);assert.equal(p.skipped,1);assert.equal(p.records[0].date,'2025-06-13');assert.equal(p.records[0].go_key,'ms-91-2025');assert.equal(p.records[0].source,'https://tnpcb.gov.in/PDF/a/GONo91_13625.pdf');
// Municipal Administration: the date comes from the order number, never from the date column.
{const row=(d,ref,t,f)=>`<tr><td>${d}</td><td>${ref}</td><td>Scheme</td><td><a href="https://www.tnurbantree.tn.gov.in/wp-content/uploads/${f}.pdf">${t}</a></td><td>1 MB</td></tr>`,page='<table>'+
row('Date','<b>Ref. No.</b>','Details','h')+row('25 May 2018','G.O.(MS) No.51 dt 23.05.2018','Water Supply Improvement Scheme to Madurai Corporation at a cost of RS.1020.00Crore – Administrative Sanction','a')+row('19 Jul 2023','அரசாணை (நிலை) எண்.10 நாள் 23.01.2023','பணியமைப்பு – நகராட்சி நிர்வாகம் – ஆணை வெளியிடப்படுகிறது.','b')+
row('19 Apr 2021','G O (MS) No.17 10-02-2006','GO(MS)No17 10-02-2006','c')+row('11 Oct 2017','G.O.[2D] No.62','Revision of Minimum rates of wages','d')+row('21 May 2020','G.O.53 ,Dated:21.052020','Change of name of the workers','e')+row('23 Dec 2022','G.O. 466, Dt. 23.12.2022 Thiru. X','Establishment – Pension – Sanitary Worker','f')+row('19 Apr 2021','Circular No.12424/2020/J2','Trade License Circular','g')+
row('31 Dec 2014','G.O. [MS] No.166, Dated:31.12.2014','Regularisation of Sanitary Worker of Consolidated Pay','i')+'</table>';
const m=plainOf(f.SITE_PARSERS.cma(page,f.SITES.cma));assert.deepEqual(m.records.map(r=>[r.ref,r.date,r.kind,r.go_key]),[['G.O.(MS) No.51','2018-05-23','go','ms-51-2018'],['அரசாணை (நிலை) எண்.10','2023-01-23','go','ms-10-2023'],['G.O. [MS] No.166','2014-12-31','go','ms-166-2014']]);assert.equal(m.listed,7);assert.equal(m.skipped,4);assert.equal(m.records[0].amount,10200000000)}
const d=(no,file,title,y)=>`<tr> <td class="c">1</td> <td>${no}</td> <td><a id='https://dte.tn.gov.in/uploads/gos/6/${file}' class="pdf_view">${title}</a></td> <td>${y}</td> </tr>`;
p=f.SITE_PARSERS.dte('<table>'+d('G.O 238','GO_(Ms)_238.pdf','Free bus pass','2007')+d('G.O 130','G.O.130-22.7.2008.pdf','Diploma courses','-')+d(' - ','z.pdf','Click to view','-')+'</table>',f.SITES.dte);
assert.deepEqual(plainOf(p.records.map(r=>r.date)),['2007','2008-07-22']);assert.equal(p.skipped,1);
p=f.SITE_PARSERS.acts("<tr><td><p class='Day'>2020</p></td><td><a target=_blank href='https://cms.tn.gov.in/cms_migrated/document/act_notification/act35_2020.pdf'>TNPSTM Amendment Act, 2020<img></a></td>",f.SITES.acts);assert.equal(p.records[0].date,'2020');assert.equal(p.records[0].kind,'act');
p=f.parseDocs(`<div class="row go-list"><h4 class="event-name"><a href='https://cms.tn.gov.in/cms_migrated/document/docfiles/agri_e_pn_2025_26.pdf'>Policy Note</a></h4></div>`,'https://www.tn.gov.in/document.php','2',2025);assert.equal(p.records[0].kind,'policy');assert.match(p.records[0].title,/2025–26, Agriculture/);
// One official identity, one order. Similar subjects with different numbers or dates stay apart.
const ord=x=>({grp:'o',kind:'go',dept:'Finance',go_key:'ms-5-2025',date:'2025-01-02',title:'Sanction of loans to weavers',...x});
assert.equal(f.orderKey(ord({})),f.orderKey(ord({dept:'FINANCE DEPARTMENT (Salaries)'})));assert.notEqual(f.orderKey(ord({})),f.orderKey(ord({date:'2025-01-03'})));assert.equal(f.orderKey(ord({go_key:'x-5-2025'})),null);assert.equal(f.orderKey(ord({date:'2025'})),null);
assert.ok(f.sameOrder(ord({}),ord({title:'Sanction of loans to the weavers - Orders'})));assert.ok(!f.sameOrder(ord({}),ord({title:'Transfer of land for hospital building'})));
// Amounts.
assert.equal(f.cleanGO({title:'Ministry of Consumer Affairs, Food'}).amount,undefined);assert.equal(f.cleanGO({title:'Officers, 2026 rules for Rs. 25 lakhs'}).amount,2500000);assert.equal(f.cleanGO({title:'Waiver of Rs.5,932.23 crore'}).amount,59322300000);assert.equal(f.cleanGO({title:'Rs.5 crore and Rs.7 crore'}).amountAmbiguous,true);
// Award dates come only from the award field, and never before closing or in the future.
let a=f.awardInfo({published_at:'2026-12-28',closing_at:'2024-01-11',awarded_at:'2024-03-01T18:02:47',value_inr:12340842,bids:[{status:'Accepted-AOC',bidder:'S Kannan',awarded_value_inr:12172827}]});assert.equal(a.award_date,'2024-03-01T18:02:47');assert.equal(a.award_amount,12172827);assert.equal(a.award_winner,'S Kannan');
assert.equal(f.awardInfo({published_at:'2026-12-28',last_updated_at:'2026-12-28'}).award_date,null);assert.equal(f.awardInfo({awarded_at:'2999-01-01'}).award_date,null);assert.equal(f.awardInfo({closing_at:'2024-05-01',awarded_at:'2024-04-01'}).award_date,null);assert.equal(f.awardInfo({value_inr:999}).award_amount,null);
const params=q=>f.safeTenderParams(new URL('https://example.test/?'+q));
let w=params('status=awarded&published_from=2026-12-01&sort=published_desc');assert.equal(w.get('sort'),'closing_desc');assert.notEqual(w.get('published_from'),'2026-12-01');assert.equal(w.get('limit'),'10');assert.equal(params('status=awarded&q=road').has('published_from'),false);
// Saved copies keep tenders available when the shared archive is slow, and older copies are renewed behind the scenes.
const db=new Map(),env={DB:{prepare:sql=>({bind(...x){this.a=x;return this},async first(){const r=db.get(this.a[0]);return r?{body:r[0],updated_at:r[1]}:null},async run(){if(sql.startsWith('INSERT'))db.set(this.a[0],[this.a[1],this.a[2]])}})}};
let down=false,searches=0;globalThis.mockFetch=async url=>{if(down)throw Error('timeout');if(!url.includes('?'))return Response.json({bids:[{status:'Accepted-AOC',bidder:'Found',awarded_value_inr:5}]});searches++;const n=Number(new URL(url).searchParams.get('limit'));return Response.json({count:5000,results:Array.from({length:n},(_,i)=>({tender_id:'T_'+i,title:'Work '+i,status:'awarded',closing_at:'2026-01-01',awarded_at:'2026-02-01',awarded_to:i%2?'Firm':null,award_value_inr:i%2?i+1:null}))})};
assert.equal((await f.saveRecentAwards(env)).count,100);let s=await f.tenderSearch(env,params('status=awarded&limit=10&offset=20'));assert.equal(s.mode,'saved copy');assert.equal(s.results[0].tender_id,'T_20');assert.equal(s.scope,'recent');
s=await f.tenderSearch(env,params('status=awarded&q=road&limit=10'));assert.equal(s.mode,'live archive');assert.equal(s.results[0].award_winner,'Found');
assert.ok(![...db.keys()].some(k=>k.startsWith('search:')&&k.includes('published_to')),'today is not part of a saved search name');
for(const [k,v] of db)if(k.startsWith('search:'))v[1]=new Date(Date.now()-5*3600000).toISOString();searches=0;const bg=[];s=await f.tenderSearch(env,params('status=awarded&q=road&limit=10'),{waitUntil:x=>bg.push(x)});assert.equal(s.mode,'saved copy');await Promise.all(bg);assert.equal(searches,1);
down=true;for(const [k,v] of db)if(k.startsWith('search:'))v[1]='2026-01-01T00:00:00.000Z';s=await f.tenderSearch(env,params('status=awarded&q=road&limit=10'),{waitUntil(){}});assert.equal(s.mode,'saved copy');assert.equal(s.updated,'2026-01-01T00:00:00.000Z');
s=await f.tenderSearch(env,params('status=awarded&q=Work 7&limit=10'));assert.equal(s.mode,'partial cached snapshot');assert.match(s.warning,/not the full total/);assert.ok(s.results.length>=1);
console.log('Data quality checks passed');
{ // A slow full search still answers, with recent tenders and a clear note.
  const waits=[],ctx={waitUntil:p=>waits.push(p)};down=false;const old=globalThis.mockFetch;let release;globalThis.mockFetch=async url=>{if(!new URL(url).searchParams.get('published_from'))await new Promise(ok=>{release=ok});return Response.json({count:7,results:[{tender_id:'N_1',title:'Road',status:'live',published_at:'2026-12-20'}]})};
  const t=Date.now(),s=await f.tenderSearch(env,params('q=road&limit=20'),ctx);assert.equal(s.scope,'recent');assert.match(s.warning,/^Showing only tenders listed since \d{4}-\d{2}-\d{2}/);assert.ok(Date.now()-t<9000);
  release();await Promise.all(waits);const again=await f.tenderSearch(env,params('q=road&limit=20'),ctx);assert.equal(again.mode,'saved copy');assert.equal(again.scope,undefined,'the finished full search answers next time');globalThis.mockFetch=old;
}
// Storing against the real tables: no record twice, no write for another spelling, and no more writes than a change needs.
{ const {DatabaseSync}=await import('node:sqlite'),open=()=>{const db=new DatabaseSync(':memory:');for(const x of fs.readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())db.exec(fs.readFileSync('drizzle/'+x,'utf8'));const log=[],hook={};
    const stmt=(q,a=[])=>({bind:(...x)=>stmt(q,x),async run(){log.push(q);const n=()=>db.prepare('SELECT total_changes() c').get().c,b=n(),read=/^\s*(SELECT|WITH)/i.test(q),s=db.prepare(q),results=read?s.all(...a):(s.run(...a),[]);return {results,meta:{rows_written:n()-b}}},all(){return this.run()},async first(){return (await this.run()).results[0]??null}});
    return {db,log,hook,env:{DB:{prepare:q=>stmt(q),batch:async l=>{if(hook.armed){hook.armed=false;await hook.before()}const o=[];for(const s of l)o.push(await s.run());return o}}}}};
  vm.runInContext('globalThis.q={storeRecords,recheckRecords,health,fileIds,SOURCES}',context);const q=context.q,copy=x=>JSON.parse(JSON.stringify(x)),cnt=(x,w='1')=>x.db.prepare('SELECT count(*) c FROM records WHERE '+w).get().c;
  const o=(n,x={})=>({id:'go-f'+n,grp:'o',kind:'go',ref:'G.O.(Ms) No.'+n,dept:'Finance',title:'Construction of hostel building at village '+n,date:'2024-05-06',amount:null,amb:null,source:'https://cms.tn.gov.in/cms_migrated/document/GO/f'+n+'.pdf',archive:'https://www.tn.gov.in/go.php?dep_id=OQ==',origin:'portal',go_key:'ms-'+n+'-2024',...x}),put=async(x,...r)=>copy(await q.storeRecords(x.env,copy(r)));
  let x=open();assert.equal((await put(x,o(1),o(2))).added,2);
  // The same link written as http, with www or %20, and other spacing: nothing is written.
  let s=await put(x,o(1,{source:'http://www.cms.tn.gov.in/cms_migrated/document/GO/f1.pdf'}),o(2,{title:'Construction of hostel  building at village 2 '}));assert.deepEqual([s.unchanged,s.writes],[2,0]);
  s=await put(x,o(1,{id:'go-other-1',source:'http://cms.tn.gov.in/cms_migrated/document/GO/f1.pdf'}));assert.equal(s.duplicates,1);assert.equal(x.db.prepare('SELECT count(*) c FROM record_sources').get().c,0,'another spelling is not another source');
  // A changed link leaves the search table and the indexes alone; a changed subject reaches the search; a changed date reaches everything.
  x.log.length=0;s=await put(x,o(1,{source:'https://cms.tn.gov.in/cms_migrated/document/GO/f1_new.pdf'}));assert.equal(s.updated,1);let set=x.log.find(l=>l.startsWith('UPDATE records'));assert.doesNotMatch(set,/title=|dept=|go_key=|ukey=/);
  x.log.length=0;await put(x,o(2,{title:'Construction of library building at village 2'}));set=x.log.find(l=>l.startsWith('UPDATE records'));assert.match(set,/title=/);assert.doesNotMatch(set,/,date=|ukey=/);
  assert.equal(x.db.prepare("SELECT count(*) c FROM records_fts WHERE records_fts MATCH 'library'").get().c,1);await put(x,o(2,{title:'Construction of library building at village 2',date:'2024-05-07'}));assert.match(x.db.prepare("SELECT ukey k FROM records WHERE id='go-f2'").get().k,/2024-05-07$/);assert.equal(x.db.prepare("SELECT count(*) c FROM revisions").get().c>=2,true);
  // The Gazette cites an order under a short department name; the portal names it in full. One order, whichever comes first.
  const cited=o(43,{id:'cited-43',kind:'cited',dept:'Agriculture',origin:'gazette',source:'https://stationeryprinting.tn.gov.in/e/106.pdf',title:'Implementation of price support scheme for copra'}),full=o(43,{dept:'Agriculture - Farmers Welfare',title:'Horticulture - Implementation of price support scheme for copra'});
  for(const l of [[cited,full],[full,cited]]){x=open();for(const r of l)await put(x,r);assert.equal(cnt(x,'same_as IS NULL'),1);assert.equal(x.db.prepare('SELECT dept d FROM records WHERE same_as IS NULL').get().d,full.dept)}
  // "Public" is a department of its own, not a short name of "Public Works"; other subjects and other days stay apart as well.
  x=open();await put(x,o(5,{id:'a',dept:'Public'}));await put(x,o(5,{id:'b',dept:'Public Works'}));await put(x,o(43,{id:'c',dept:'Agriculture'}));await put(x,o(43,{id:'d',dept:'Agriculture - Farmers Welfare',title:'Seed farm workers wage revision'}),o(43,{id:'e',dept:'Agriculture - Farmers Welfare',date:'2024-05-08'}));assert.equal(cnt(x,'same_as IS NULL'),5);
  // Pairs stored before this rule are linked by the repair, and nothing is deleted.
  x=open();for(const r of [cited,full])x.db.prepare('INSERT INTO records(id,grp,kind,ref,dept,title,date,source,archive,origin,go_key) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(r.id,r.grp,r.kind,r.ref,r.dept,r.title,r.date,r.source,r.archive,r.origin,r.go_key);
  assert.equal((await q.recheckRecords(x.env)).linked,1);assert.equal(cnt(x),2);assert.equal(x.db.prepare("SELECT same_as s FROM records WHERE id='cited-43'").get().s,'go-f43');assert.equal((await q.recheckRecords(x.env)).writes,0);
  // A file on the portal that a department's own page lists as well, without a number: one record, and the fuller entry stays.
  const letter=o(9,{id:'go-letter-9',ref:'Letter No.9/A1',kind:'letter',go_key:null,source:'https://cms.tn.gov.in/cms_migrated/document/GO/letter%209.pdf',title:'Guidelines for rainwater harvesting structures'}),site=o(9,{...letter,id:'go-dte-letter-9',dept:'Not stated',origin:'dte',archive:'https://dte.tn.gov.in/Govt_orders',source:'https://cms.tn.gov.in/cms_migrated/document/GO/letter 9.pdf'});
  x=open();await put(x,letter);s=await put(x,site);assert.deepEqual([s.added,s.duplicates],[0,1]);assert.equal((await put(x,site)).writes,0);
  x=open();await put(x,letter);assert.equal((await put(x,{...site,ref:'Letter No.10/A1'})).added,1,'another number is another letter');assert.equal((await put(x,{...site,id:'go-dte-z',title:'Allotment of canteen space'})).added,1,'other subject');
  // One address used by two different orders from different lists: both are kept.
  x=open();await put(x,o(5,{id:'go-x-5'}));s=await put(x,o(6,{id:'go-x-5',archive:'https://tnpcb.gov.in/list'}));assert.equal(s.added,1);assert.equal(cnt(x),2);assert.equal((await put(x,o(6,{id:'go-x-5',archive:'https://tnpcb.gov.in/list'}))).writes,0);
  // Notices of one Gazette issue and part keep their addresses when another is added before them; a notice listed twice is stored once.
  const n=(i,t,x={})=>({id:'gazette-extra-2015-03-31-76-PartIV-'+i,grp:'g',kind:'extraordinary',ref:'Extraordinary Gazette 76 · Part IV',dept:'Law',title:t,date:'2015-03-31',issue:76,amount:null,amb:null,source:'https://stationeryprinting.tn.gov.in/76.pdf',archive:'https://stationeryprinting.tn.gov.in/a',origin:'gazette',go_ref:null,go_key:null,...x});
  x=open();await put(x,n(1,'Bill on fisheries'),n(2,'Bill on forests'));s=await put(x,n(1,'Bill on lakes'),n(2,'Bill on fisheries'),n(3,'Bill on forests'),n(4,'Bill on forests'));assert.deepEqual([s.added,s.updated,s.unchanged,s.duplicates],[1,0,2,1]);
  assert.equal(x.db.prepare("SELECT title t FROM records WHERE id LIKE '%PartIV-1'").get().t,'Bill on fisheries');s=await put(x,n(1,'Bill on lakes'),n(2,'Bill on fisheries'),n(3,'Bill on forests'),n(4,'Bill on forests'));assert.equal(s.writes,0);
  s=await put(x,n(1,'Bill on lakes'),n(2,'Bill on fisheries'),n(3,'Bill on forests and trees'));assert.equal(s.updated,1,'a corrected notice is a correction, not a new record');
  // Two workers at the same moment: the same batch, and one order under two addresses. Nothing is stored twice or lost, and the counts are right.
  x=open();const batch=[o(1),o(2)],other=[o(1),o(2,{id:'go-inbox-2',source:'https://dte.tn.gov.in/f2.pdf'})];x.hook.before=async()=>{await new Promise(f=>setTimeout(f,5));await put(x,...batch)};x.hook.armed=true;s=await put(x,...other);
  assert.deepEqual([s.added,s.unchanged,s.duplicates],[0,1,1]);assert.equal(cnt(x),2);assert.equal(x.db.prepare("SELECT id FROM aliases WHERE old_id='go-inbox-2'").get().id,'go-f2');assert.equal(x.db.prepare('SELECT count(*) c FROM record_sources').get().c,1);
  // The nightly summary: counts and doubtful pairs, from two readings of the table.
  x=open();await put(x,o(1),o(13,{dept:'Water Resources',title:'Check dam across river Palar'}),o(13,{id:'twin',dept:'Water Resources',go_key:'2d-13-2024',ref:'G.O.(2D) No.13',title:'Check dam across river Palar - additional funds'}),o(7,{date:'2024'}),o(8,{dept:'Not stated',amount:35}));x.log.length=0;
  const h=copy(await q.health(x.env,{ok:true}));assert.equal(h.possible_duplicates,0);assert.deepEqual(h.quality.doubtful_ids,[['go-f13','twin']]);assert.deepEqual([h.quality.records,h.quality.year_only,h.quality.department_missing,h.quality.amount_too_small,h.quality.amount_too_large,h.quality.link_invalid],[5,1,1,1,0,0]);assert.equal(x.log.filter(l=>/FROM records/.test(l)).length,2);
  console.log('Duplicate and write checks passed');
}
