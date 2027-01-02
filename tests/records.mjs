// Runs the real SQL of src/server/ against SQLite through a small D1 stand-in.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
// These portal pages and nightly jobs describe December 2026 in India.
import {mock} from 'node:test';
mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-30T12:01:00Z')});
const open=files=>{const s=new DatabaseSync(':memory:');for(const f of files)s.exec(fs.readFileSync('drizzle/'+f+'.sql','utf8'));return s};
const d1=sql=>{const stmt=(q,args=[])=>({bind:(...a)=>stmt(q,a),async run(){const s=sql.prepare(q),n=()=>sql.prepare('SELECT total_changes() c').get().c,b=n(),read=/^\s*(SELECT|WITH)/i.test(q),results=read?s.all(...args):(s.run(...args),[]);return {results,meta:{rows_written:n()-b}}},all(){return this.run()},async first(){return (await this.run()).results[0]??null}});return {prepare:q=>stmt(q),batch:async l=>{const o=[];for(const s of l)o.push(await s.run());return o}}};
const sql=open(['0000_cache','0001_corrections','0002_records','0003_change_dates','0004_integrity','0005_tender_outcome']),priv=open(['0001_corrections']);
// The fixtures describe the lists as they stood in 2026, so the clock is held there.
const month=new Date(Date.now()+19800000).toISOString().slice(0,7);let notes={};
const env={DB:d1(sql),BACKUP:d1(priv),ASSETS:{fetch:async r=>{const p=new URL(r.url).pathname;return p==='/notes/'+month+'.json'?Response.json(notes):p==='/images/index.json'?new Response(fs.readFileSync('public/images/index.json')):new Response('',{status:404})}}};
const realFetch=globalThis.fetch;let route=()=>new Response('',{status:404});globalThis.fetch=async u=>route(String(u?.url||u));
const worker=(await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync('worker/index.js','utf8')).toString('base64'))).default;
const waits=[],cron=async c=>{await worker.scheduled({cron:c},env,{waitUntil:p=>waits.push(p)});await Promise.all(waits.splice(0))},tick=()=>cron('* * * * *');
const get=async(path,opts)=>worker.fetch(new Request('https://site.test'+path,opts),env,{waitUntil:p=>waits.push(p)});
const one=(q,...a)=>sql.prepare(q).get(...a),count=(w='1')=>one('SELECT count(*) c FROM records WHERE '+w).c,again=w=>sql.exec("UPDATE jobs SET due='2000-01-01'"+(w?' WHERE '+w:'')+";DELETE FROM source_cache WHERE name='writes'");
const go=(date,ref,title,file)=>`<div class="row go-list"><p class="Day"><center><b>${date}</b></center></p><h4 class="event-name"><a target='_blank' href='${file?'https://cms.tn.gov.in/cms_migrated/document/GO/'+file:''}'>${ref}</a></h4><p class="event-detail">
 ${title}<a href="x"><img src="pdf_img.png"></a></p></div>`;
const page=(rows,years=[])=>(rows.length?'':'No Data Found for current Year')+'<div class="swiper">News</div>'+rows.join('')+years.map(y=>`<a href='go.php?dep_id=Ng==&year=${btoa(String(y))}'>`).join('');
let ctax=[go('28-10-2026','G.O.(Ms) No.164','Model Registration Hubs &amp; sanction of Rs. 5 crore','ctax_e_164_2026.pdf'),go('02-01-2026','G.O.(Ms) No.2','Second order','ctax_e_2_2026.pdf'),go('02-01-2026','G.O.(Ms) No.2','Second order','ctax_e_2_2026.pdf'),go('01-01-2026','G.O.(Ms) No.1','First order, same file','ctax_e_2_2026.pdf'),
 go('05-03-2026','G.O.(Ms).No.30','Constitution of advisory committee for stamp duty','a30.pdf'),go('05-03-2026','GO (Ms) No. 030','Constitution of the advisory committee for stamp duty - Orders','b30.pdf'),go('06-03-2026','G.O.(Ms).No.31','Constitution of advisory committee for stamp duty','a31.pdf'),
 go('07-03-2026','G.O.(D) No.9','Lease of godown space at Madurai','d9.pdf'),go('07-03-2026','G.O.(D) No.9','Retirement benefits revised pension scale','d9x.pdf'),go('','G.O. 9','No date','x.pdf')];
const gx=(n,d)=>`<tr><td>${n}</td><td>${d}</td><td><a href="extraordinary/x/${n}.pdf">Part II</a></td><td>Notification</td><td>நீர்வளம் subject ${n}<td>Commercial Taxes and Registration Department</td><td>G.O. (Ms) No.164, Commercial Taxes, dated 28th October 2026</td>`;
let failGazette=false,closing='2999-01-05T15:00:00',deadLink=false;
route=u=>{const x=new URL(u),dec=k=>atob(x.searchParams.get(k)||'');
 if(x.pathname==='/go.php'){if(dec('dep_id')!=='6')return new Response(page([]));return new Response(dec('year')==='2026'?page(ctax,[2026,2025]):page([go('05-05-2025','Lr.Ms.No.182','Older letter','l_182.pdf'),go('06-05-2025','G.O.(Ms) No.77','Reuses a file listed in 2026','ctax_e_164_2026.pdf')]))}
 if(x.pathname==='/godept_list.php')return new Response(`<a href='go.php?dep_id=${btoa('99')}&year=x'>New Test Department</a>`);
 if(x.pathname==='/act_ordinances.php')return new Response("<table><tr><td><p class='Day'>2020</p></td><td><a href='https://cms.tn.gov.in/cms_migrated/document/act_notification/act35.pdf'>Test Amendment Act, 2020</a></td></tr></table>");
 if(x.pathname==='/document.php')return new Response(dec('dep_id')==='2'?`<div class="row go-list"><h4 class="event-name"><a href='https://cms.tn.gov.in/cms_migrated/document/docfiles/agri_pn_${x.searchParams.get('year')}.pdf'>Policy Note</a></h4></div>`:'');
 if(x.pathname==='/extra_ordinary_lists.php')return failGazette?new Response('',{status:500}):new Response(dec('id')==='2026'?'<table>'+gx(3,'02-11-2026')+gx(1,'01-11-2026')+'<tr><td>9</td><td>01-01-1970</td><td><a href="extraordinary/2026/"> </a></td><td></td><td></td><td></td><td></td>'+'</table>':'<table></table>');
 if(x.pathname==='/Gazette_Publications_2008.php')return new Response('<table></table>');
 if(x.hostname==='api.reclaim.city'){if(x.searchParams.get('status')==='live')return Response.json({count:1,results:x.searchParams.get('offset')==='0'?[{tender_id:'T_1',title:'Road work',organisation:'Highways',closing_at:closing,published_at:'2026-12-01',corrigenda:[{title:'x'}]}]:[]});return Response.json({count:10,results:x.searchParams.get('limit')==='100'&&x.searchParams.get('sort')==='closing_desc'?[{tender_id:'T_9',title:'Done',status:'awarded',published_at:'2026-11-01',closing_at:'2026-11-20T15:00:00',awarded_at:'2026-12-01',awarded_to:'X',award_value_inr:5}]:[]})}
 if(/\.pdf$/.test(x.pathname))return deadLink?new Response('',{status:404}):new Response('%PDF-1.4',{headers:{'content-type':'application/pdf'}});
 return new Response('',{status:404})};
for(let i=0;i<220;i++)await tick();
assert.deepEqual(sql.prepare("SELECT name FROM jobs WHERE done_at IS NULL AND kind<>'site'").all().map(r=>r.name),[],'every job finishes');
// Strict duplicates: the same number, department and date is one order with two sources; other numbers or dates stay apart.
assert.equal(count("ref LIKE '%30%'"),1);const thirty=one("SELECT id FROM records WHERE go_key='ms-30-2026'").id;assert.equal(one('SELECT count(*) c FROM record_sources WHERE record_id=?',thirty).c,1);assert.equal(count("go_key='ms-31-2026'"),1);
assert.equal(count("go_key='d-9-2026'"),2,'clearly different subjects are not merged');assert.throws(()=>sql.exec("INSERT INTO records(id,grp,kind,ref,dept,title,date,source,archive,origin,ukey) SELECT 'copy',grp,kind,ref,dept,title,date,source,archive,origin,ukey FROM records WHERE ukey IS NOT NULL LIMIT 1"),/UNIQUE/);
assert.equal(count("ref='G.O.(Ms) No.77'"),1);assert.equal(count("ref='G.O.(Ms) No.164'"),1);assert.equal(count("kind='act'"),1);assert.ok(count("kind='policy'")>5);
const j=one("SELECT * FROM jobs WHERE name='go:6:2026'");assert.equal(j.listed,10);assert.deepEqual(JSON.parse(j.note),{skipped:1,repeated:1});assert.ok(one("SELECT 1 x FROM jobs WHERE name LIKE 'go:99:%'"),'a new department is picked up');
const today=one('SELECT * FROM daily');assert.equal(today.added,count());assert.ok(today.duplicates>=1);
// Reading unchanged lists again writes no record, even when the page around them changed.
const total=()=>one('SELECT total_changes() c').c;sql.exec("UPDATE jobs SET hash=NULL,due='2000-01-01' WHERE kind IN ('go','extraordinary','docs')");const revs=one('SELECT max(changed_at) c,count(*) n FROM records');for(let i=0;i<120;i++)await tick();
assert.deepEqual(one('SELECT max(changed_at) c,count(*) n FROM records'),revs);assert.equal(one('SELECT count(*) c FROM revisions').c,0);assert.ok(one('SELECT unchanged u FROM daily').u>5);assert.equal(one('SELECT added a FROM daily').a,today.added);
// Search: words, prefixes, exact numbers, Tamil, filters, year-only documents.
const search=async q=>(await (await get('/api/records?'+q)).json());
assert.equal((await search('q=registration+hub')).count,1);assert.equal((await search('q=G.O.+164+hubs&group=orders')).results[0].ref,'G.O.(Ms) No.164');
assert.equal((await search('q=registration+hub+16')).count,0);assert.equal((await search('q='+encodeURIComponent('நீர்வளம்')+'+subject')).count,2);assert.ok((await search('q='+encodeURIComponent('பதிவு hubs'))).count===0);
assert.deepEqual((await search('q=commercial+dated+october+164&groups=1')).groups,{gazette:2});assert.equal((await search('q=%22%27%29+--')).count,0);
assert.equal((await search('group=orders&from=2025-01-01&to=2025-12-31&dept=Commercial+Taxes+and+Registration')).count,2);assert.equal((await search('group=documents&from=2020-01-01&to=2020-12-31')).count,2);
// Record pages, related records, extra sources, old links and missing records.
const id=(await search('q=164+hubs&group=orders')).results[0].id;let r=await (await get('/api/record/'+id)).json();assert.equal(r.related.length,2);assert.equal(r.amount,50000000);
r=await (await get('/api/record/'+thirty)).json();assert.equal(r.sources.length,1);assert.equal(r.id,(await (await get('/api/record/'+one('SELECT old_id o FROM aliases WHERE id=?',thirty).o)).json()).id);
let html=await (await get('/record/'+id)).text();assert.match(html,/<title>Model Registration Hubs &amp; sanction/);assert.match(html,/og:title" content="Model Registration/);assert.match(html,/ctax_e_164_2026\.pdf/);assert.match(html,/id="recordData"/);
assert.equal((await get('/record/nope')).status,404);assert.equal((await get('/?record=T_1&type=tender',{redirect:'manual'})).headers.get('location'),'https://site.test/record/tender/T_1');assert.match(await (await get('/sitemap-1.xml')).text(),new RegExp('/record/'+id+'<'));assert.equal((await get('/api/refresh',{method:'POST'})).status,410);
const cov=await (await get('/api/coverage')).json();assert.deepEqual(cov.gazette.find(g=>g.edition==='extraordinary'&&g.year===2026).gaps,[2]);
// Orders stored before identities existed are linked, not deleted.
sql.exec("INSERT INTO records(id,grp,kind,ref,dept,title,date,source,archive,origin,go_key) VALUES('old-cited','o','cited','G.O.(Ms) No.164','COMMERCIAL TAXES AND REGISTRATION DEPARTMENT','Cited wording','2026-10-28','https://x.tn.gov.in/g.pdf','a','gazette','ms-164-2026')");const n0=count();again("kind='dedupe'");await tick();
assert.equal(count(),n0);assert.equal(one("SELECT same_as s FROM records WHERE id='old-cited'").s,id);assert.equal((await search('q=cited+wording')).count,0);assert.equal((await (await get('/api/record/old-cited')).json()).id,id);
// Reviewed notes are merged once; facts keep their page.
notes={[id]:{short:'Registration hubs',titleTa:'பதிவு மையங்கள்',doc:{pages:10},facts:[{k:'amount',en:'₹5 crore',page:3}]}};again("kind='notes'");await tick();r=await (await get('/api/record/'+id)).json();assert.equal(r.facts[0].page,3);assert.equal(r.titleTa,'பதிவு மையங்கள்');assert.equal(r.title,'Model Registration Hubs & sanction of Rs. 5 crore');const w0=one('SELECT extra e FROM records WHERE id=?',id).e;again("kind='notes'");sql.exec("UPDATE jobs SET hash=NULL WHERE kind='notes'");await tick();assert.equal(one('SELECT extra e FROM records WHERE id=?',id).e,w0);
// Spellings of one department are filtered and shown as one.
sql.exec("INSERT INTO records(id,grp,kind,ref,dept,title,date,source,archive,origin) VALUES('t1','g','extraordinary','X','FINANCE DEPARTMENT (Salaries)','a','2020-01-01','s','a','gazette'),('t2','g','extraordinary','X','FINANCE','b','2020-01-02','s','a','gazette')");sql.exec("DELETE FROM source_cache WHERE name='coverage'");sql.exec("UPDATE jobs SET due='2999'");await tick();
const fin=await search('group=gazette&dept=Finance');assert.equal(fin.count,2);assert.equal(fin.results[0].department,'Finance');
// The home page carries its own newest tenders; closed ones are left out.
sql.prepare("INSERT INTO source_cache VALUES('tenders',?,?) ON CONFLICT(name) DO UPDATE SET body=excluded.body").run(JSON.stringify({results:[{tender_id:'OLD',title:'x',closing_at:'2020-01-01T10:00:00'},{tender_id:'NEW',title:'y',closing_at:'2999-01-01T10:00:00',published_at:'2026-12-01'}]}),'2026-12-28T00:00:00Z');sql.exec("DELETE FROM source_cache WHERE name='coverage'");await tick();
assert.deepEqual((await (await get('/api/home')).json()).latest.tenders.map(x=>x.tender_id),['NEW']);
// Failures and empty lists keep earlier records. A correction keeps the old wording in the revision history.
const before=count();failGazette=true;const keep=ctax;ctax=[];sql.exec("UPDATE jobs SET due='2000-01-01',hash=NULL WHERE kind IN ('extraordinary','go')");for(let i=0;i<150;i++)await tick();
assert.equal(count(),before);assert.match(one("SELECT error e FROM jobs WHERE name='extraordinary:2026'").e,/500/);assert.match(one("SELECT error e FROM jobs WHERE name='go:6:2026'").e,/empty/);
ctax=[go('28-10-2026','G.O.(Ms) No.164','Corrected subject','ctax_e_164_2026.pdf'),...keep.slice(1)];again("name='go:6:2026'");await tick();
assert.equal(count(),before);assert.equal((await search('q=corrected')).count,1);assert.equal((await search('q=hubs')).count,0);r=await (await get('/api/record/'+id)).json();assert.match(r.revisions[0].before.title,/Hubs/);assert.equal(one('SELECT count(*) c FROM revisions').c,1);assert.equal(one('SELECT updated u FROM daily').u,1);
// Deadlines: the first closing date is kept, so an extension is visible.
let d=await (await get('/api/deadlines')).json();assert.equal(d.count,1);assert.equal(d.results[0].notices,1);
closing='2999-02-05T15:00:00';again("name='watch:0'");await tick();d=await (await get('/api/deadlines?mode=changed')).json();assert.equal(d.results[0].first_closing_at,'2999-01-05T15:00:00');assert.equal(d.results[0].closing_at,closing);
// A tender the archive has cancelled leaves the open list and stays in the table; open again, it returns.
{const shown=async()=>(await (await get('/api/deadlines')).json()).count,n=await shown(),t=one('SELECT tender_id t FROM tender_watch').t;sql.prepare("UPDATE tender_watch SET outcome='cancelled',outcome_at='2026-12-01' WHERE tender_id=?").run(t);assert.equal(await shown(),n-1);sql.prepare("UPDATE tender_watch SET outcome='relisted' WHERE tender_id=?").run(t);assert.equal(await shown(),n)}
// The one-time repair reads every stored subject again, corrects a wrong amount and then rests.
{sql.exec("INSERT INTO records(id,grp,kind,ref,dept,title,date,source,archive,origin,amount) VALUES('fix1','o','go','G.O.(Ms) No.9001','Finance','Sanction of Rs.109.75 crore - Orders','2019-01-02','s','a','portal',109)");again("kind='recheck'");sql.exec("UPDATE jobs SET note=NULL WHERE kind='recheck'");for(let i=0;i<4;i++)await tick();
 assert.equal(one("SELECT amount a FROM records WHERE id='fix1'").a,1097500000);assert.ok(one("SELECT due d FROM jobs WHERE kind='recheck'").d>'2030');sql.exec("DELETE FROM records WHERE id='fix1'")}
// The daily write budget holds back older years but not current ones.
sql.exec("UPDATE source_cache SET body='{\"day\":\"2026-12-30\",\"n\":1050000}' WHERE name='writes'");sql.exec("UPDATE jobs SET due='2000-01-01',done_at=NULL");await tick();
assert.ok(one("SELECT count(*) c FROM jobs WHERE prio=0 AND done_at IS NOT NULL").c>0);assert.equal(one("SELECT count(*) c FROM jobs WHERE kind IN ('go','docs') AND prio>0 AND done_at IS NOT NULL").c,0);
// Pages continue from the last record without gaps or repeats.
const all=[];let cur='';for(let i=0;i<60;i++){const x=await search('group=orders&limit=3'+(cur?'&cursor='+cur:''));all.push(...x.results.map(r=>r.id));cur=x.cursor;if(!cur)break}
assert.equal(new Set(all).size,all.length);assert.equal(all.length,count("grp='o' AND same_as IS NULL"));
// Government filter: whole terms, changeover day excluded, every party handled by the same rule.
assert.equal((await search('group=orders&gov=tvk&limit=1')).count,count("grp='o' AND same_as IS NULL AND date>'2026-05-10'"));assert.equal((await search('group=orders&gov=dmk&limit=1')).count,count("grp='o' AND same_as IS NULL AND ((date>'2021-05-07' AND date<'2026-05-10') OR (date>'2006-05-13' AND date<'2011-05-16'))"));assert.equal((await search('group=orders&gov=nobody')).count,0);
// Tamil search words, as readers type them, also look for the English word of official subjects; the last line has older words that must keep theirs.
{const {default:vm}=await import('node:vm'),c=vm.createContext({str:x=>String(x??'')});vm.runInContext(fs.readFileSync('src/shared.js','utf8')+fs.readFileSync('src/server/search.js','utf8')+';globalThis.t={ftsQuery,englishQuery}',c);
  const words=`வருவாய்த்துறை:revenue|காவல்துறை:police|தொழிலாளர்கள்:labour|கைத்தறித்துறை:handloom|நெசவாளர்கள்:weaver|கதர்:khadi|சுற்றுலாத்துறை:tourism|விளையாட்டுத்:sports|இளைஞர்கள்:youth|கூட்டுறவுச்:co-operative,cooperative
பேரிடர்:disaster|நிவாரணம்:relief|மதுவிலக்கு:prohibition|அறநிலையத்துறை:endowment|உள்ளாட்சிகள்:local bodies|ஊரகம்:rural|நகர்ப்புறம்:urban|பேரூராட்சிகள்:town panchayat|நீதிமன்றம்:court|சிறைச்சாலை:prison
பல்கலைக்கழகம்:university|ஆசிரியர்கள்:teacher|செவிலியர்கள்:nurse|ஓட்டுநர்கள்:driver|ரயில்வே:railway|இரயில்வே:railway|கால்வாய்கள்:canal|பாசனம்:irrigation|கழிவுநீர்:sewerage|சந்தைகள்:market
மாற்றுத்திறனாளிகள்:differently abled|ஆதிதிராவிடர்:adi dravidar|பிற்படுத்தப்பட்டோர்:backward|சிறுபான்மையினர்:minorities|காப்பீடு:insurance|காப்பீட்டுத்:insurance|கடன்கள்:loan|திருமணம்:marriage|எடுப்பு:acquisition|கையகப்படுத்துதல்:acquisition
புறம்போக்கு:poramboke|கனிமம்:mineral|விதைகள்:seed|பயிர்கள்:crop|தோட்டக்கலைத்துறை:horticulture|மழை:rain|சூரிய:solar|நியமனம்:appointment|விடுமுறை:holiday|ஒப்பந்தப்புள்ளிகள்:tender
அரசிதழ்:gazette|திரைப்படம்:film|ஆணையர்:commission|சட்டமன்றம்:legislative|சட்டப்பேரவை:legislative assembly|மின்னணு:electronic|பால்வளம்:dairy|திட்டமிடல்:planning|நிலுவை:arrears|நிலக்கரி:coal
நிலையம்:station
நிலம்:land|பாலம்:bridge|ஆணை:order|சட்டம்:act|திட்டம்:scheme|மின்சாரம்:electric|நிதி:fund|ஊராட்சி:panchayat|நகராட்சி:municipal|குடிநீர்:water|சுகாதாரம்:health`.split(/[|\n]/).map(x=>x.split(':'));assert.equal(words.length,72);
  for(const [ta,en] of words){const all=en.split(',');assert.ok(c.t.ftsQuery(ta).match.endsWith('"* OR '+all.map(x=>'"'+x+'"*').join(' OR ')+')'),ta+': '+c.t.ftsQuery(ta).match);assert.equal(c.t.englishQuery(ta),all[0])}
  const n=count("id LIKE 'word%'");['Repairs to police station buildings','Co-operative societies elections','Pension for Differently Abled persons','Cooperative spinning mills'].forEach((x,i)=>sql.prepare("INSERT INTO records(id,grp,kind,ref,dept,title,date,source,archive,origin) VALUES(?,'o','go',?,'Finance',?,'2019-01-02','s','a','portal')").run('word'+i,'G.O.(Ms) No.920'+i,x));
  for(const [i,q] of ['காவல் நிலையம்','கூட்டுறவு','மாற்றுத்திறனாளிகள்','கூட்டுறவு'].entries())assert.ok((await search('q='+encodeURIComponent(q))).results.some(r=>r.id==='word'+i),q);
  sql.exec("DELETE FROM records WHERE id LIKE 'word%'");assert.equal(count("id LIKE 'word%'"),n)}
// A Gazette entry whose listed link is only a year's folder offers the official list instead; the stored link stays.
{const list='https://stationeryprinting.tn.gov.in/extra_ordinary_lists.php?id=MjAyMw%3D%3D',folder='https://stationeryprinting.tn.gov.in/extraordinary/2023/';
  sql.prepare("INSERT INTO records(id,grp,kind,ref,dept,title,date,source,archive,origin) VALUES('folder1','g','extraordinary','Extraordinary Gazette 1','Finance','Acquisition of Lands','2023-02-21',?,?,'gazette')").run(folder,list);
  const seen=await (await get('/api/record/folder1')).json();assert.equal(seen.source,list);assert.equal(seen.noFile,true);assert.equal(one("SELECT source s FROM records WHERE id='folder1'").s,folder);
  sql.exec("DELETE FROM records WHERE id='folder1'")}
// Infographic, priority list and documents offered for reading.
const card=await get('/card/'+id+'.svg?lang=ta');assert.equal(card.headers.get('content-type').split(';')[0],'image/svg+xml');assert.match(await card.text(),/^<svg/);assert.equal((await get('/card/'+id+'.svg?lang=ta',{headers:{'if-none-match':card.headers.get('etag')}})).status,304);
{sql.exec("INSERT INTO records(id,grp,kind,ref,dept,title,date,source,archive,origin,amount) VALUES('card1','o','go','G.O.(Ms) No.9101','Finance','Sanction of Rs.5 crore - Orders','2019-01-02','s','a','portal',50000000)");const at='/card/card1.svg?lang=en',tag=(await get(at)).headers.get('etag');assert.match(tag,/sanction/);assert.equal((await get(at,{headers:{'if-none-match':tag.replace('sanction','')}})).status,200,'a copy saved with another amount label is drawn again');sql.exec("DELETE FROM records WHERE id='card1'")}
sql.prepare("INSERT INTO source_cache VALUES('priority',?,'x') ON CONFLICT(name) DO UPDATE SET body=excluded.body").run(JSON.stringify({results:[{id,source:'https://cms.tn.gov.in/a.pdf'}]}));assert.equal((await get('/api/priority/'+id+'.pdf')).headers.get('content-type'),'application/pdf');assert.equal((await get('/api/priority/'+thirty+'.pdf')).status,404);
// Correction reports: accepted, copied privately, counted in the health reading without any of their text, never public.
const post=await get('/api/corrections',{method:'POST',headers:{origin:'https://site.test'},body:JSON.stringify({record:'G.O. 164',description:'SECRET wording that must stay private'})});assert.equal(post.status,201);await Promise.all(waits.splice(0));assert.equal(priv.prepare('SELECT count(*) c FROM correction_submissions').get().c,1);
deadLink=true;again("kind='links'");await cron('34 18 * * *');await tick();const h=JSON.parse(one("SELECT body b FROM source_cache WHERE name='health'").b);assert.equal(h.corrections.unresolved,1);assert.equal(h.corrections.new_24h,1);assert.equal(h.backup.ok,true);assert.equal(h.possible_duplicates,0);assert.ok(!JSON.stringify(h).includes('SECRET'));
for(const u of ['/api/health','/api/corrections','/api/home','/api/coverage'])assert.ok(!(await (await get(u)).text()).includes('SECRET'),u);assert.equal((await get('/internal/nightly')).status,404,'internal work is not reachable from outside');
assert.ok(one("SELECT 1 x FROM source_cache WHERE name LIKE 'checkpoint:%'"));
// Resources. Counting reads every record, so it happens only after something changed; identical answers are not written again.
const seen=[];{const p=env.DB.prepare;env.DB.prepare=q=>{seen.push(q);return p(q)}}const times=x=>seen.filter(q=>q.includes(x)).length,every3h=async()=>{const e=console.error;console.error=()=>{};await cron('45 */3 * * *');console.error=e};
sql.exec("DELETE FROM source_cache WHERE name IN ('counts','writes')");await every3h();const homeAt=one("SELECT updated_at u FROM source_cache WHERE name='home'").u;seen.length=0;await new Promise(f=>setTimeout(f,5));await every3h();
assert.equal(times('WITH g AS'),0,'unchanged records are not counted again');assert.equal(one("SELECT updated_at u FROM source_cache WHERE name='home'").u,homeAt);
sql.exec('UPDATE daily SET added=added+1');await every3h();assert.equal(times('WITH g AS'),1,'a new record renews the counts');
// The counts agree with a plain count, and the year list holds exactly the years that have records.
const homeNow=await (await get('/api/home')).json(),yearsOf=g=>sql.prepare("SELECT DISTINCT CAST(substr(date,1,4) AS INTEGER) y FROM records WHERE same_as IS NULL AND grp=? ORDER BY y DESC").all(g).map(r=>r.y);
assert.equal(homeNow.total,count('same_as IS NULL'));assert.deepEqual(homeNow.yearsList,{o:yearsOf('o'),g:yearsOf('g'),d:yearsOf('d')});assert.ok(homeNow.yearsList.o.length>1);
// While the backfill is paused, waiting lists are looked through once in some minutes, not each minute; when allowed again, they go on at once.
sql.exec("UPDATE jobs SET due='2000-01-01' WHERE prio>0 AND kind IN ('go','docs')");sql.exec("UPDATE jobs SET due='2999' WHERE NOT(prio>0 AND kind IN ('go','docs'))");
sql.exec("INSERT INTO source_cache VALUES('writes','{\"day\":\"2026-12-30\",\"n\":1050000}','x') ON CONFLICT(name) DO UPDATE SET body=excluded.body");seen.length=0;for(let i=0;i<5;i++)await tick();
assert.equal(times('row_number()'),1);assert.equal(times('SELECT * FROM jobs'),0);const left=()=>one("SELECT count(*) c FROM jobs WHERE due='2000-01-01'").c,waitingLists=left();assert.ok(waitingLists>5);
sql.exec("UPDATE source_cache SET body=json_set(body,'$.n',0) WHERE name='writes'");await tick();assert.ok(left()<waitingLists,'the backfill goes on when allowed');
seen.length=0;for(let i=0;i<200&&left();i++)await tick();assert.equal(left(),0,'every waiting list is reached');assert.ok(times('row_number()')<=30);
// Category counts keep to the dates chosen; a tender the archive does not know is a page not found, an archive that fails is not.
{const g=await (await get('/api/records?q=order&groups=1&from=2030-01-01&to=2030-01-31')).json();assert.equal(g.count,0);assert.deepEqual(g.groups,{},'no category counts from outside the dates');
 assert.ok(Object.keys((await (await get('/api/records?q=order&groups=1')).json()).groups).length,'the same word is found without dates');
 route=()=>new Response('',{status:404});assert.equal((await get('/record/tender/2030_NONE_1_1')).status,404);
 route=()=>new Response('',{status:503});assert.equal((await get('/record/tender/2030_DOWN_1_1')).status,200);}
globalThis.fetch=realFetch;console.log('Records database checks passed');
