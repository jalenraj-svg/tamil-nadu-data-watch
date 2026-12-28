// Runs the real SQL of src/records.js against SQLite through a small D1 stand-in.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
const sql=new DatabaseSync(':memory:');for(const f of ['0000_cache','0001_corrections','0002_records','0003_change_dates'])sql.exec(fs.readFileSync('drizzle/'+f+'.sql','utf8'));
const stmt=(q,args=[])=>({bind:(...a)=>stmt(q,a),run(){const numbered=/\?\d/.test(q),s=sql.prepare(q);const a=args.map(x=>x===undefined?null:x);const before=sql.prepare('SELECT total_changes() c').get().c;const results=/^\s*SELECT/i.test(q)?s.all(...a):(s.run(...a),[]);return Promise.resolve({results,meta:{rows_written:sql.prepare('SELECT total_changes() c').get().c-before}})},all(){return this.run()},async first(){return (await this.run()).results[0]??null}});
const env={DB:{prepare:q=>stmt(q),batch:async l=>{const o=[];for(const s of l)o.push(await s.run());return o}}};
const realFetch=globalThis.fetch;let route=()=>new Response('',{status:404});globalThis.fetch=async u=>route(String(u));
const worker=(await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync('worker/index.js','utf8')).toString('base64'))).default;
const waits=[];const tick=async()=>{await worker.scheduled({cron:'* * * * *'},env,{waitUntil:p=>waits.push(p)});await Promise.all(waits.splice(0))};
const get=async(path,opts)=>worker.fetch(new Request('https://site.test'+path,opts),env,{waitUntil(){}});
const count=(w='1')=>sql.prepare('SELECT count(*) c FROM records WHERE '+w).get().c;
const go=(date,ref,title,file)=>`<div class="row go-list"><p class="Day"><center><b>${date}</b></center></p><h4 class="event-name"><a target='_blank' href='${file?'https://cms.tn.gov.in/cms_migrated/document/GO/'+file:''}'>${ref}</a></h4><p class="event-detail">
 ${title}<a href="x"><img src="pdf_img.png"></a></p></div>`;
const page=(rows,years=[])=>'<div class="swiper">News</div>'+rows.join('')+years.map(y=>`<a href='go.php?dep_id=Ng==&year=${btoa(String(y))}'>`).join('');
let ctax=[go('28-10-2026','G.O.(Ms) No.164','Model Registration Hubs &amp; sanction of Rs. 5 crore','ctax_e_164_2026.pdf'),go('02-01-2026','G.O.(Ms) No.2','Second order','ctax_e_2_2026.pdf'),go('02-01-2026','G.O.(Ms) No.2','Second order','ctax_e_2_2026.pdf'),go('01-01-2026','G.O.(Ms) No.1','First order, same file','ctax_e_2_2026.pdf'),go('','G.O. 9','No date','x.pdf')];
const gx=(n,d)=>`<tr><td>${n}</td><td>${d}</td><td><a href="extraordinary/x/${n}.pdf">Part II</a></td><td>Notification</td><td>நீர்வளம் subject ${n}<td>Commercial Taxes and Registration Department</td><td>G.O. (Ms) No.164, Commercial Taxes, dated 28th October 2026</td>`;
let failGazette=false;
route=u=>{const x=new URL(u),dec=k=>atob(x.searchParams.get(k)||'');
 if(x.pathname==='/go.php'){if(dec('dep_id')!=='6')return new Response(page([]));return new Response(dec('year')==='2026'?page(ctax,[2026,2025]):page([go('05-05-2025','Lr.Ms.No.182','Older letter','l_182.pdf'),go('06-05-2025','G.O.(Ms) No.77','Reuses a file listed in 2026','ctax_e_164_2026.pdf')]))}
 if(x.pathname==='/godept_list.php')return new Response(`<a href='go.php?dep_id=${btoa('99')}&year=x'>New Test Department</a>`);
 if(x.pathname==='/extra_ordinary_lists.php')return failGazette?new Response('',{status:500}):new Response(dec('id')==='2026'?'<table>'+gx(3,'02-11-2026')+gx(1,'01-11-2026')+'<tr><td>9</td><td>01-01-1970</td><td><a href="extraordinary/2026/"> </a></td><td></td><td></td><td></td><td></td>'+'</table>':'<table></table>');
 if(x.pathname==='/Gazette_Publications_2008.php')return new Response('<table></table>');
 if(x.hostname==='api.reclaim.city'){if(x.searchParams.get('status')==='live')return Response.json({count:1,results:x.searchParams.get('offset')==='0'?[{tender_id:'T_1',title:'Road work',organisation:'Highways',closing_at:closing,published_at:'2026-12-01',corrigenda:[{title:'x'}]}]:[]});return Response.json({count:10,results:[]})}
 return new Response('',{status:404})};
let closing='2999-01-05T15:00:00';
await tick();for(let i=0;i<150;i++)await tick();
assert.equal(sql.prepare('SELECT count(*) c FROM jobs WHERE done_at IS NULL').get().c,0,'every job finishes');
// Collection: reused files keep both orders, exact repeats are stored once, undated entries are counted as skipped.
assert.equal(count("origin='portal'"),5);assert.equal(count("ref='G.O.(Ms) No.77' AND origin='portal'"),1);assert.equal(count("ref='G.O.(Ms) No.164' AND origin='portal'"),1);
const j=sql.prepare("SELECT * FROM jobs WHERE name='go:6:2026'").get();assert.equal(j.listed,5);assert.equal(j.stored,3);assert.deepEqual(JSON.parse(j.note),{skipped:1,repeated:1});
assert.ok(sql.prepare("SELECT 1 FROM jobs WHERE name='go:99:'||?").get(String(new Date(Date.now()+19800000).getUTCFullYear())),'a new department is picked up');
assert.equal(sql.prepare("SELECT amount FROM records WHERE ref='G.O.(Ms) No.164' AND origin='portal'").get().amount,50000000);
assert.equal(count("kind='letter' AND ref='Lr.Ms.No.182'"),1);
// Search: words, prefixes, exact numbers, Tamil and filters.
const search=async q=>(await (await get('/api/records?'+q)).json());
assert.equal((await search('q=registration+hub')).count,1);assert.equal((await search('q=G.O.+164+hubs&group=orders')).results[0].ref,'G.O.(Ms) No.164');
assert.equal((await search('q=registration+hub+16')).count,0);assert.equal((await search('q=%E0%AE%A8%E0%AF%80%E0%AE%B0%E0%AF%8D%E0%AE%B5%E0%AE%B3+subject')).count,2);
assert.equal((await search('q='+encodeURIComponent('வணிக hubs'))).count,0);assert.ok((await search('q='+encodeURIComponent('குடிநீர் chennai')+'&group=orders')).count>0);
assert.deepEqual((await search('q=commercial+dated+october+164&groups=1')).groups,{gazette:2});assert.equal((await search('q=%22%27%29+--')).count,0);
assert.equal((await search('group=orders&from=2025-01-01&to=2025-12-31&dept=Commercial+Taxes+and+Registration')).count,2);
// Record pages, related records, old links and missing records.
const id=(await search('q=164+hubs&group=orders')).results[0].id;let r=await (await get('/api/record/'+id)).json();assert.equal(r.related.length,2);assert.match(r.source,/ctax_e_164_2026\.pdf$/);
let html=await (await get('/record/'+id)).text();assert.match(html,/<title>Model Registration Hubs &amp; sanction/);assert.match(html,/og:title" content="Model Registration/);assert.match(html,/ctax_e_164_2026\.pdf/);assert.match(html,/id="recordData"/);
assert.equal((await get('/record/nope')).status,404);assert.equal((await get('/?record=T_1&type=tender',{redirect:'manual'})).headers.get('location'),'https://site.test/record/tender/T_1');
assert.match(await (await get('/sitemap-1.xml')).text(),new RegExp('/record/'+id+'<'));
// Coverage reports the gap in Gazette numbers.
const cov=await (await get('/api/coverage')).json();assert.deepEqual(cov.gazette.find(g=>g.edition==='extraordinary'&&g.year===2026).gaps,[2]);
assert.ok((await (await get('/api/home')).json()).latest.orders.length);
assert.equal(sql.prepare("SELECT listed||'/'||stored x FROM jobs WHERE name='extraordinary:2026'").get().x,'2/2');
// Spellings of one department are filtered and shown as one.
sql.exec("INSERT INTO records(id,grp,kind,ref,dept,title,date,source,archive,origin) VALUES('t1','g','extraordinary','X','FINANCE DEPARTMENT (Salaries)','a','2020-01-01','s','a','gazette'),('t2','g','extraordinary','X','FINANCE','b','2020-01-02','s','a','gazette')");sql.exec("DELETE FROM source_cache WHERE name='coverage'");sql.exec("UPDATE jobs SET due='2999'");await tick();
const fin=await search('group=gazette&dept=Finance');assert.equal(fin.count,2);assert.equal(fin.results[0].department,'Finance');
// The home page carries its own newest tenders; closed ones are left out.
sql.prepare("INSERT INTO source_cache VALUES('tenders',?,?) ON CONFLICT(name) DO UPDATE SET body=excluded.body").run(JSON.stringify({results:[{tender_id:'OLD',title:'x',closing_at:'2020-01-01T10:00:00'},{tender_id:'NEW',title:'y',closing_at:'2999-01-01T10:00:00',published_at:'2026-12-01'}]}),'2026-12-28T00:00:00Z');sql.exec("DELETE FROM source_cache WHERE name='coverage'");await tick();
assert.deepEqual((await (await get('/api/home')).json()).latest.tenders.map(x=>x.tender_id),['NEW']);
// Failures and empty lists keep earlier records; corrections update in place; nothing is deleted.
const before=count();failGazette=true;ctax=[];sql.exec("UPDATE jobs SET due='2000-01-01',hash=NULL WHERE kind IN ('extraordinary','go')");for(let i=0;i<150;i++)await tick();
assert.equal(count(),before);assert.match(sql.prepare("SELECT error FROM jobs WHERE name='extraordinary:2026'").get().error,/500/);assert.match(sql.prepare("SELECT error FROM jobs WHERE name='go:6:2026'").get().error,/empty/);
ctax=[go('28-10-2026','G.O.(Ms) No.164','Corrected subject','ctax_e_164_2026.pdf')];sql.exec("UPDATE jobs SET due='2000-01-01' WHERE name='go:6:2026'");await tick();
assert.equal(count(),before);assert.equal((await search('q=corrected')).count,1);assert.equal((await search('q=hubs')).count,0);
// Deadlines: the first closing date is kept, so an extension is visible.
let d=await (await get('/api/deadlines')).json();assert.equal(d.count,1);assert.equal(d.results[0].notices,1);
closing='2999-02-05T15:00:00';sql.exec("UPDATE jobs SET due='2000-01-01' WHERE name='watch:0'");await tick();
d=await (await get('/api/deadlines?mode=changed')).json();assert.equal(d.results[0].first_closing_at,'2999-01-05T15:00:00');assert.equal(d.results[0].closing_at,closing);
// The daily write budget holds back older years but not current ones.
sql.exec("UPDATE source_cache SET body='{\"day\":\"'||date('now')||'\",\"n\":90000}' WHERE name='writes'");sql.exec("UPDATE jobs SET due='2000-01-01',done_at=NULL");await tick();
assert.ok(sql.prepare("SELECT count(*) c FROM jobs WHERE prio=0 AND done_at IS NOT NULL").get().c>0);assert.equal(sql.prepare("SELECT count(*) c FROM jobs WHERE prio>0 AND done_at IS NOT NULL").get().c,0);
// Pages continue from the last record without gaps or repeats.
const all=[];let cur='';for(let i=0;i<60;i++){const x=await search('group=orders&dept=Municipal+Administration+and+Water+Supply&limit=7'+(cur?'&cursor='+cur:''));all.push(...x.results.map(r=>r.id));cur=x.cursor;if(!cur)break}
assert.equal(new Set(all).size,all.length);assert.equal(all.length,count("grp='o' AND dept='Municipal Administration and Water Supply'"));
// Government filter: whole terms, changeover day excluded, every party handled by the same rule.
assert.equal((await search('group=orders&gov=tvk&limit=1')).count,count("grp='o' AND date>'2026-05-10'"));assert.equal((await search('group=orders&gov=dmk&limit=1')).count,count("grp='o' AND ((date>'2021-05-07' AND date<'2026-05-10') OR (date>'2006-05-13' AND date<'2011-05-16'))"));assert.equal((await search('group=orders&gov=nobody')).count,0);
// Infographic and shared pictures.
const card=await get('/card/'+id+'.svg?lang=ta');assert.equal(card.headers.get('content-type').split(';')[0],'image/svg+xml');assert.match(await card.text(),/^<svg/);assert.equal((await get('/card/'+id+'.svg?lang=ta',{headers:{'if-none-match':card.headers.get('etag')}})).status,304);
const pr=await (await get('/api/priority')).json();assert.ok(pr.results.every((x,i,l)=>!i||l[i-1].score>=x.score));
assert.ok(sql.prepare("SELECT 1 FROM source_cache WHERE name LIKE 'checkpoint:%'").get());
globalThis.fetch=realFetch;console.log('Records database checks passed');
