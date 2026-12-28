// Collectors against made-up pages: policy documents, circulars, open tenders and what became of them.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {shared,server} from '../scripts/assemble.mjs';
const w=await import('data:text/javascript;base64,'+Buffer.from('const PAGE="";\n'+shared()+server()+'\nexport {parseDocs,parseCirculars,parseGoPage,storeRecords,statedYear,docsPage,seedJobs,runQueue,JOBS,monthBefore}').toString('base64'));
const open=files=>{const s=new DatabaseSync(':memory:');for(const f of files)s.exec(fs.readFileSync('drizzle/'+f,'utf8'));return s},files=fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort();
const d1=sql=>{const stmt=(q,args=[])=>({bind:(...a)=>stmt(q,a),async run(){const s=sql.prepare(q),n=()=>sql.prepare('SELECT total_changes() c').get().c,b=n(),read=/^\s*SELECT/i.test(q),results=read?s.all(...args):(s.run(...args),[]);return {results,meta:{rows_written:n()-b}}},all(){return this.run()},async first(){return (await this.run()).results[0]??null}});return {prepare:q=>stmt(q),batch:async l=>{const o=[];for(const s of l)o.push(await s.run());return o}}};
const realFetch=globalThis.fetch;let route;globalThis.fetch=async u=>route(new URL(String(u?.url||u)));

// Policy documents.
const url=w.docsPage(2,'2025-2026'),docs=(html,dept=2,year=2025)=>w.parseDocs(html,w.docsPage(dept,year+'-'+(year+1)),dept,year),block=(head,detail='')=>`<div class="row go-list"><h4 class="event-name">${head}</h4>${detail?`<p class="event-detail">${detail}</p>`:''}</div>`,file='https://cms.tn.gov.in/cms_migrated/document/docfiles/';
let p=docs(block(`<a href='${file}agri_e_pn_2025_26.pdf'>Policy Note (English)</a> <a href='${file}agri_t_pn_2025_26.pdf'>Policy Note (Tamil)</a> <a href="${file}agri_e_pn_2025_26.pdf"><img src="pdf.png"></a>`));
assert.deepEqual(p.records.map(r=>[r.title,r.kind,r.ref,r.date]),[['Policy Note (English)','policy','Policy note 2025–26','2025'],['Policy Note (Tamil)','policy','Policy note 2025–26','2025']],'every file in a block is one record, a repeated link is not');assert.equal(p.listed,2);
p=docs(block('Policy Note <a href="document/docfiles/a%20b.pdf">English</a> <a href=../document/docfiles/c.PDF>தமிழ்</a>'));assert.deepEqual(p.records.map(r=>[r.title,r.source]),[['Policy Note – English','https://www.tn.gov.in/document/docfiles/a%20b.pdf'],['Policy Note – தமிழ்','https://www.tn.gov.in/document/docfiles/c.PDF']],'relative addresses');
p=docs(block(`<a href='${file}x1.pdf'>கொள்கை விளக்கக் குறிப்பு 2024-2025</a>`)+block(`<a href='${file}x2.pdf'>குடிமக்கள் சாசனம்</a>`)+block(`<a href='${file}${encodeURIComponent('வேளாண்மை')}.pdf'>செயல்திறன் வரவு செலவுத் திட்டம்</a>`)+block(`<a href='${file}${encodeURIComponent('உழவர்')}.pdf'>View</a>`));
assert.deepEqual(p.records.map(r=>[r.kind,r.date]),[['policy','2024'],['charter','2025'],['budget','2025'],['document','2025']],'Tamil titles; the year written in the title decides');assert.equal(new Set(p.records.map(r=>r.id)).size,4,'Tamil file names stay apart');
p=docs(block(`<a href='${file}registration_e_cc_2018_19.pdf'></a>`));assert.deepEqual([p.records[0].kind,p.records[0].title],['charter','Citizen charter 2025–26, Agriculture - Farmers Welfare'],'a missing title is named after the kind of document');
assert.equal(docs(block(`<a href='${file}n.pdf'>Explanatory note on seeds</a>`)).records[0].kind,'document');assert.equal(docs(block(`<a href='${file}n.pdf'>Budget speech</a>`)).records[0].ref,'Budget document 2025–26');
assert.equal(w.statedYear('Plan 2021-22 to 2025-26'),null);assert.equal(w.statedYear('Report 2019-2024'),null);assert.equal(w.statedYear('Policy_Note_2023_24'),2023);
p=docs(`<table><tr><td>1</td><td><a href='${file}t.pdf'>Policy Note on water</a></td><tr><td><a href='${file.replace('docfiles','GO')}g.pdf'>G.O. 1</a></td></table><footer><a href="document/manual.pdf">Right to Information</a></footer>`);assert.deepEqual(p.records.map(r=>r.title),['Policy Note on water'],'a table instead of blocks; orders and the page foot are left out');
assert.deepEqual(docs('').records,[]);assert.deepEqual(docs('<html><a href="document.php?dep_id=Mg==">Year</a>'+' '.repeat(300)).records,[],'an empty official list is not an error');
assert.throws(()=>docs('<html><h1>Site under maintenance</h1>'+' '.repeat(300)),/Not the expected/);assert.throws(()=>docs('<div class="row go-list"><b>New design</b></div>'),/Unexpected list layout/);
assert.throws(()=>docs([1,2,3,4].map(n=>block(`<a href="${file}${n}.pdf"><img></a>`)).join('')),/without a title/);assert.throws(()=>docs(block('<a href="https://elsewhere.example/document/a.pdf">Policy Note</a>')),/Unexpected/);
{ // One file under two years, two departments or two hosts is stored once, and nothing is written the second time.
  const sql=open(files),env={DB:d1(sql)},b=block(`<a href='${file}same_pn_2025_26.pdf'>Policy Note</a>`);assert.equal((await w.storeRecords(env,docs(b).records)).added,1);
  for(const again of [docs(b,2,2024),docs(b,9),docs(b.replace('//cms.','//kygcms.'),9),docs(b)]){const s=await w.storeRecords(env,again.records);assert.equal(s.writes,0);assert.equal(s.unchanged,1)}
  assert.equal(sql.prepare('SELECT date d FROM records').get().d,'2025');
  route=()=>new Response('<html>dep_id'+' '.repeat(300));await assert.rejects(w.JOBS.docs(env,{part:'2',year:2025,stored:1}),/earlier records kept/);
}
{ // Circulars: an order listed there again is not stored twice.
  const sql=open(files),env={DB:d1(sql)},go=(ref,f,t)=>`<div class="row go-list"><b>05-03-2026</b><h4 class="event-name"><a href='https://cms.tn.gov.in/cms_migrated/document/${f}.pdf'>${ref}</a></h4><p class="event-detail">${t}</p></div>`;
  await w.storeRecords(env,w.parseGoPage(go('G.O.(Ms).No.30','GO/a30','Committee for stamp duty revision'),6,2026).records);
  const c=w.parseCirculars(go('G.O.(Ms).No.30','GO/a30','Committee for stamp duty revision')+go('G.O.(Ms) No.030','circular/c30','Committee for stamp duty revision')+go('Circular No.5/2026','circular/c5','Closing of accounts'),'https://www.tn.gov.in/x',6);
  const s=await w.storeRecords(env,c.records);assert.equal(s.added,1);assert.deepEqual(sql.prepare('SELECT kind,count(*) c FROM records GROUP BY 1 ORDER BY 1').all().map(r=>r.kind+r.c),['circular1','go1']);
  await w.seedJobs(env);assert.equal(sql.prepare("SELECT count(*) c FROM jobs WHERE kind='circular'").get().c,0,'switched off');
}
// Open tenders, then their outcome.
const month=new Date(Date.now()+19800000).toISOString().slice(0,7),past=month+'-01T09:00:00',tender=(n,x={})=>({tender_id:'T_'+n,title:'Work '+n,organisation:'Highways',status:'live',published_at:past,closing_at:'2999-01-05T15:00:00',corrigendum_count:0,cancelled_at:null,awarded_at:null,...x});
{
  const old=open(files.filter(f=>!f.startsWith('0005'))),env={DB:d1(old)};route=()=>Response.json({count:1,results:[tender(1,{corrigendum_count:2})]});
  assert.ok((await w.JOBS.watch(env,{part:'0'})).writes>0);assert.equal(old.prepare('SELECT notices n FROM tender_watch').get().n,2,'the list gives the number of notices as a count');assert.equal((await w.JOBS.watch(env,{part:'0'})).writes,0);
  let asked=0;route=()=>{asked++;return Response.json({results:[]})};assert.equal((await w.JOBS.outcome(env,{part:'awarded'})).same,true);assert.equal(asked,0,'waits for the migration without asking the archive');
}
{
  const sql=open(files),env={DB:d1(sql)},row=n=>({...sql.prepare('SELECT outcome,outcome_at FROM tender_watch WHERE tender_id=?').get('T_'+n)});
  route=()=>Response.json({count:4,results:[1,2,3,4].map(n=>tender(n))});await w.JOBS.watch(env,{part:'0'});
  let calls=[];route=u=>{calls.push(u.searchParams);const s=u.searchParams.get('status'),o=+u.searchParams.get('offset');if(u.searchParams.get('published_from').slice(0,7)!==month)return Response.json({results:[]});
    return Response.json({results:s==='cancelled'?o?[tender(1,{status:s,cancelled_at:past})]:Array.from({length:100},(_,i)=>tender('x'+i,{status:s})):[tender(2,{status:s,closing_at:past,awarded_at:null}),tender(3,{status:'closed'}),tender(4,{status:s,closing_at:past,awarded_at:'2999-01-01'})]})};
  let j={part:'cancelled',note:null},r=await w.JOBS.outcome(env,j);assert.deepEqual([r.writes,r.note],[0,{month,offset:100}],'tenders that were never watched cost nothing');
  r=await w.JOBS.outcome(env,{...j,note:JSON.stringify(r.note)});assert.equal(r.writes,1);assert.deepEqual(row(1),{outcome:'cancelled',outcome_at:past});
  for(let i=0;i<9&&r.note;i++)r=await w.JOBS.outcome(env,{...j,note:JSON.stringify(r.note)});assert.equal(r.note,null,'a pass ends');assert.ok(r.due>new Date(Date.now()+80000000).toISOString());assert.ok(calls.every(c=>c.get('published_from')>='2026-10-01'&&c.get('published_to')>=c.get('published_from')));
  r=await w.JOBS.outcome(env,{part:'awarded'});assert.equal(r.writes,2);assert.deepEqual([row(2),row(3),row(4)],[{outcome:'awarded',outcome_at:null},{outcome:null,outcome_at:null},{outcome:'awarded',outcome_at:null}],'no date, or an impossible one, stays empty');
  assert.equal((await w.JOBS.outcome(env,{part:'awarded'})).writes,0,'a second pass writes nothing');
  route=()=>Response.json({count:1,results:[tender(1)]});assert.equal((await w.JOBS.watch(env,{part:'0'})).writes,1);assert.deepEqual(row(1),{outcome:'relisted',outcome_at:past});assert.equal((await w.JOBS.watch(env,{part:'0'})).writes,0);
  assert.equal(sql.prepare('SELECT count(*) c FROM tender_watch').get().c,4,'nothing is deleted');
  // Through the queue: the place in the list survives from run to run; pages opened earlier with the lowest priority move up once.
  sql.exec("INSERT INTO jobs(name,kind,part,prio,due) VALUES('outcome:cancelled','outcome','cancelled',2,'2000')");route=u=>Response.json({results:u.searchParams.get('offset')==='0'?Array.from({length:100},(_,i)=>tender('y'+i,{status:'cancelled'})):[]});
  await w.runQueue(env);assert.deepEqual(JSON.parse(sql.prepare("SELECT note n FROM jobs WHERE kind='outcome'").get().n),{month,offset:100});
  sql.exec("INSERT INTO jobs(name,kind,part,prio,due) VALUES('watch:50','watch','50',3,'2000')");await w.seedJobs(env);assert.equal(sql.prepare("SELECT max(prio) p FROM jobs WHERE kind='watch'").get().p,1);const n=sql.prepare('SELECT total_changes() c').get().c;await w.seedJobs(env);assert.equal(sql.prepare('SELECT total_changes() c').get().c,n,'opening the same jobs again writes nothing');
}
globalThis.fetch=realFetch;console.log('Collector checks passed');
