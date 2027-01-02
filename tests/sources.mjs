// Collectors against made-up pages: policy documents, circulars, open tenders and what became of them.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {shared,server} from '../scripts/assemble.mjs';
const w=await import('data:text/javascript;base64,'+Buffer.from('const PAGE="";\n'+shared()+server()+'\nexport {parseIssue,readIssueParts,partJobs,parseDocs,parseCirculars,storeCirculars,parseGoPage,storeRecords,statedYear,docsPage,seedJobs,runQueue,JOBS,monthBefore}').toString('base64'));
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
{ // The department pages link to earlier years even when this year's list is empty.
  const sql=open(files),env={DB:d1(sql)},archive='https://www.tn.gov.in/circular_and_notifications.php?dep_id=MTY=&year=MjAwOA==';
  const nav='<a href="circular_and_notifications.php?dep_id=MTY=&amp;year=MjAwOA==">2008</a><a href="?dep_id=MjQ=&year=MjAxMw==">2013</a>';
  const parse=body=>w.parseCirculars(nav+body,archive,16);
  assert.deepEqual(parse('No Data Found for current Year.').years,[2008]);
  assert.throws(()=>parse('Site maintenance'),/layout/);
  const src='https://cms.tn.gov.in/cms_migrated/document/circular/';
  const item=(url,title)=>`<li class='d-flex'><img src='sites/default/icons/department_doc.png'> <a class='d-flex' href='${url}' target='_blank'>${title}<img src='pdf_img.png'></a></li>`;
  const sample='<a href="sites/default/song.pdf">Header</a>'+item(src+'notice.PDF?lang=ta','விண்ணப்பம் &amp; இணைப்பு')+
    item(src+'notice.PDF?lang=ta','Repeated')+item(src+'existing.pdf','Also an order')+item(src+'form.pdf','Application form')+
    item(src+'empty.pdf','')+item('https://example.org/document/circular/test.pdf','Other site')+item(src+'../GO/x.pdf','Orders')+
    '<!--'+item(src+'hidden.pdf','Old link')+'-->';
  const p=parse(sample);
  assert.deepEqual([p.listed,p.skipped,p.repeated,p.records.length],[7,3,1,3]);
  const r=p.records[0];
  assert.deepEqual([r.grp,r.kind,r.ref,r.date,r.title,r.source,r.archive],['d','circular','','','விண்ணப்பம் & இணைப்பு',src+'notice.PDF?lang=ta',archive]);
  await w.storeRecords(env,[{id:'go-existing',origin:'portal',grp:'o',kind:'go',ref:'G.O. No.5',title:'Order already stored',date:'2008-01-01',source:src+'existing.pdf',archive:'https://www.tn.gov.in/go.php',dept:r.dept}]);
  const result=await w.storeCirculars(env,p);
  assert.deepEqual([result.stored,result.note.alreadyListed,result.stats.added],[2,1,2]);
  assert.equal((await w.storeCirculars(env,parse(sample))).writes,0);
  assert.equal(sql.prepare('SELECT count(*) n FROM records').get().n,3);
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
  let j={part:'cancelled',note:null},r=await w.JOBS.outcome(env,j);assert.deepEqual([r.writes,r.note],[0,{month,offset:100,pages:1}],'tenders that were never watched cost nothing');
  r=await w.JOBS.outcome(env,{...j,note:JSON.stringify(r.note)});assert.equal(r.writes,1);assert.deepEqual(row(1),{outcome:'cancelled',outcome_at:past});
  for(let i=0;i<9&&r.note;i++)r=await w.JOBS.outcome(env,{...j,note:JSON.stringify(r.note)});assert.equal(r.note,null,'a pass ends');assert.ok(r.due>new Date().toISOString()&&r.due<=new Date(Date.now()+7200000).toISOString(),'cancellations are looked for every two hours');assert.ok(calls.every(c=>c.get('published_from')>='2026-10-01'&&c.get('published_to')>=c.get('published_from')));
  r=await w.JOBS.outcome(env,{part:'awarded'});assert.equal(r.writes,2);assert.deepEqual([row(2),row(3),row(4)],[{outcome:'awarded',outcome_at:null},{outcome:null,outcome_at:null},{outcome:'awarded',outcome_at:null}],'no date, or an impossible one, stays empty');
  assert.equal((await w.JOBS.outcome(env,{part:'awarded'})).writes,0,'a second pass writes nothing');
  route=()=>Response.json({count:1,results:[tender(1)]});assert.equal((await w.JOBS.watch(env,{part:'0'})).writes,1);assert.deepEqual(row(1),{outcome:'relisted',outcome_at:past});assert.equal((await w.JOBS.watch(env,{part:'0'})).writes,0);
  assert.equal(sql.prepare('SELECT count(*) c FROM tender_watch').get().c,4,'nothing is deleted');
  // Through the queue: the place in the list survives from run to run; pages opened earlier with the lowest priority move up once.
  sql.exec("INSERT INTO jobs(name,kind,part,prio,due) VALUES('outcome:cancelled','outcome','cancelled',2,'2000')");route=u=>Response.json({results:u.searchParams.get('offset')==='0'?Array.from({length:100},(_,i)=>tender('y'+i,{status:'cancelled'})):[]});
  await w.runQueue(env);assert.deepEqual(JSON.parse(sql.prepare("SELECT note n FROM jobs WHERE kind='outcome'").get().n),{month,offset:100,pages:1});
  sql.exec("INSERT INTO jobs(name,kind,part,prio,due) VALUES('watch:50','watch','50',3,'2000')");await w.seedJobs(env);assert.equal(sql.prepare("SELECT max(prio) p FROM jobs WHERE kind='watch'").get().p,1);const n=sql.prepare('SELECT total_changes() c').get().c;await w.seedJobs(env);assert.equal(sql.prepare('SELECT total_changes() c').get().c,n,'opening the same jobs again writes nothing');
}
{ // The parts of ordinary Gazette issues. Labels, subjects and links as on the official pages of issues 2/2010, 13/2016 and 50/2026.
  const G='https://stationeryprinting.tn.gov.in/',row=(label,file,head,said)=>`<tr><td><a href="gazette\\${file}">${label}</a></td><td>${head}<br><br>${said}</td></tr>`,issuePage=(n,d,...rows)=>`<h2>Gazette Publications</h2>Issue No : ${n} Dated : ${d}<table><tr><th>Click to open file</th><th>Content</th></tr>${rows.join('')}</table><footer>Last Updated: ${Math.random()}</footer>`;
  const secretariat='issued by Secretariat Departments',heads='issued by Heads of Departments, etc.',priv='Advertisements by private individuals and private institutions',first='Notifications or Orders regarding first appointments, investiture of magisterial powers, etc., '+secretariat+'.';
  const a={n:1,issue:2,date:'2010-01-13',source:G+'gazette_list_details.php?id=Mg==&date=MjAxMC0wMS0xMw=='},A=issuePage(2,'13-01-2010',row('1-Part I','2010\\2-I.pdf',first,'I.I. NOTICE REGARDING GAZETTE EXTRAORDINARY ISSUES PUBLISHED DURING THE WEEK -'),row('4-Part III—Section 1(a)','2010\\2-III-1%28a%29.pdf','General Statutory Rules, Notifications, Orders, Regulations, etc., '+secretariat+'.','HOME DEPARTMENT - Amendment to the Tamil Nadu State Legal Services Authority Rules, 1997 -'),row('6-Part VI—Section 2','2010\\2-VI-2.pdf','Notifications of interest to a section of the public '+heads,'GOVERNMENT EXAMINATIONS / EDUCATIONAL OFFICERS - Loss of Certificates -'),row('9-Part VI—Section 4','2010\\2-VI-4.pdf',priv,'CHANGE OF NAMES - Notices -'));
  let p=w.parseIssue(A,a);assert.deepEqual([p.listed,p.skipped,p.records.length],[4,3,1]);
  assert.deepEqual([p.records[0].id,p.records[0].ref,p.records[0].title,p.records[0].source,p.records[0].archive,p.records[0].origin,p.records[0].kind],['gazette-part-2010-01-13-2-iii-1a','Ordinary Gazette 2 · Part III – Section 1(a)','Ordinary Gazette issue 2, Part III – Section 1(a) · HOME DEPARTMENT - Amendment to the Tamil Nadu State Legal Services Authority Rules, 1997',G+'gazette/2010/2-III-1%28a%29.pdf',a.source,'gazette','part']);
  const b={n:2,issue:13,date:'2016-03-30',source:G+'gazette_list_details.php?id=MTM=&date=MjAxNi0wMy0zMA=='},B=issuePage(13,'30-03-2016',row('2-Part II—Section 2','2016\\13-II-2.pdf','Notifications or Orders of interest to a section of the public '+secretariat,'HOUSING AND URBAN DEVELOPMENT DEPARTMENT - Tamil Nadu Town and Country Planning Act. -'));
  assert.match(w.parseIssue(B,b).records[0].title,/· HOUSING AND URBAN DEVELOPMENT DEPARTMENT - Tamil Nadu Town and Country Planning Act\.$/,'a heading without a full stop');
  const c={n:3,issue:50,date:'2026-12-16',source:G+'gazette_list_details.php?id=NTA=&date=MjAyNi0xMi0xNg=='},C=issuePage(50,'16-12-2026',row('3-Part III - Section 2','2026\\50_III_2_2026.pdf','Statutory Notifications and Orders issued by Heads of Departments.','Southern Railway, Egmore--INDIAN RAILWAYS--Proforma 10-02--Introduction of AC 25 kV Traction--Warning to Road Users - Notification No. SRO C-33/2026.--(No. E.320/X/CRS Vol. XIII/01)'));
  p=w.parseIssue(C,c);assert.equal(p.records[0].id,'gazette-part-2026-12-16-50-iii-2');assert.match(p.records[0].title,/Warning to Road Users$/);assert.match(p.records[0].go_ref,/^Notification No\. SRO C-33/);
  assert.equal(w.parseIssue(C,{...c,date:'2026-12-09'}).conflict,true);assert.throws(()=>w.parseIssue('<h1>Error</h1>',c),/Not the expected/);assert.equal(w.parseIssue(C.replace('.pdf','.exe'),c).records.length,0);
  assert.equal(w.parseIssue(C.replace(/(<tr><td>.*<\/tr>)/,'$1$1'),c).records.length,1,'one part listed twice with one file is one record');
  assert.deepEqual(w.parseIssue(C.replace(/(<tr><td>.*<\/tr>)/,m=>m+m.replace('2026.pdf','2026_B.pdf')),c).records.map(r=>r.id),['gazette-part-2026-12-16-50-iii-2','gazette-part-2026-12-16-50-iii-2-n2']);
  // One issue at each step, newest first; a page that keeps failing does not stop its year; nothing is written twice.
  const sql=open(files),env={DB:d1(sql)},issues=[1,2,3,4,5,6].map(i=>({id:'gazette-ordinary-2016-0'+i+'-06-'+i,grp:'g',kind:'ordinary',ref:'Ordinary Gazette '+i,dept:'Stationery and Printing',title:'Ordinary Gazette issue '+i,date:'2016-0'+i+'-06',issue:i,source:G+'gazette_list_details.php?id='+i,archive:G+'y',origin:'gazette'}));
  let j={year:2016,note:null,tries:0},r=await w.readIssueParts(env,j);assert.ok(r.due>new Date(Date.now()+80000000).toISOString(),'waits for the list of issues');
  await w.storeRecords(env,issues);const asked=[];let broken=5;
  route=u=>{const i=+u.searchParams.get('id');asked.push(i);return new Response(i===broken?'<h1>Error</h1>':issuePage(i,'06-0'+i+'-2016',row('2-Part II—Section 2','2016\\'+i+'-II-2.pdf','Notifications or Orders '+secretariat,'HOUSING DEPARTMENT - Subject of issue number '+'abcdefg'[i]+' -')))};
  const run=async()=>{for(let k=0;k<20;k++){try{r=await w.readIssueParts(env,j);j={...j,note:JSON.stringify(r.note),tries:0};if(!r.note.at)return}catch{j.tries++}}assert.fail('a pass must end')};
  await run();assert.deepEqual([...new Set(asked)],[6,5,4,3,2,1]);assert.equal(sql.prepare("SELECT count(*) c FROM records WHERE kind='part'").get().c,5);assert.deepEqual([r.listed,r.stored],[5,5]);
  broken=0;asked.length=0;await run();assert.equal(sql.prepare("SELECT count(*) c FROM records WHERE kind='part'").get().c,6,'the page that failed is read in the next pass');
  const before=sql.prepare('SELECT total_changes() c').get().c;asked.length=0;await run();assert.deepEqual(asked,[6,5,4,3],'four unchanged issues end a pass');assert.equal(sql.prepare('SELECT total_changes() c').get().c,before);
  assert.equal(sql.prepare("SELECT count(*) c FROM records WHERE kind='ordinary'").get().c,6,'the issues keep their own records');  const year=new Date(Date.now()+198e5).getUTCFullYear();assert.deepEqual(w.partJobs().map(j=>j[0]),['parts:'+year,'parts:'+(year-1)],'older years came in through the inbox');
  sql.prepare("INSERT INTO jobs(name,kind,year,prio,due) VALUES('parts:2012','parts',2012,3,'2020-01-01')").run();await w.seedJobs(env);
  assert.deepEqual(sql.prepare("SELECT name FROM jobs WHERE kind='parts' AND due<'9999' ORDER BY name DESC").all().map(x=>x.name),['parts:'+year,'parts:'+(year-1)],'the job of an older year rests');
  // Broken words and other headings do not let empty parts through; a subject behind a heading stays.
  const one=text=>w.parseIssue(issuePage(50,'16-12-2026',row('3-Part VI - Section 2','2026\\50_VI_2.pdf',text,'')),c).records;
  for(const x of ['GOVERNMENT EXAMINATIONS/EDUCATIONAL OFFICERS-Loss of Certififi cates.','COLLECTORS AND LOCAL AUTHORITIES - GOVERNMENT EXAMINATIONS / EDUCATIONAL OFFICERS - Loss of Certificates','NOTIFICATIONS BY HEADS OF DEPARTMENTS, ETC.','JUDICIAL NOTIFICATIONS - Insolvency Petitions','GOVERNMENT NOTIFICATIONS - TAMIL TRANSLATIONS'])assert.equal(one(x).length,0,x);
  for(const x of ['GENERAL NOTIFICATIONS - Tamil Nadu Wakf Act','COLLECTORS AND LOCAL AUTHORITIES - Cuddalore','HOUSING AND URBAN DEVELOPMENT DEPARTMENT','Tamil Nadu Acts and Ordinances'])assert.equal(one(x).length,1,x);
  // The key of an order: only from a whole citation with a single order.
  const cite=x=>one('HOUSING DEPARTMENT - Amendment to the Rules - Notification No. SRO A-1/2026.--'+x)[0].go_key;
  assert.equal(cite('G.O. Ms. No. 226, Housing, 18th October 2026'),'ms-226-2026');assert.equal(cite('G.O. Ms. No. 226, Housing -- G.O. Ms. No. 227, Housing'),null);assert.equal(cite('G.O. Ms. No. 226, Housing '+'and further words '.repeat(20)),null);
}
globalThis.fetch=realFetch;console.log('Collector checks passed');
