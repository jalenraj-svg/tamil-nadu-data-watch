// Offline end-to-end checks for the audit. Every remote read is answered by a fixture.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {shared,server} from '../scripts/assemble.mjs';
import {redact} from '../scripts/read-documents.mjs';
const code='const PAGE="";'+shared()+server()+'\nexport {JOBS,shape,backupCorrections,parseGoPage,cleanGO,storeRecords,readIssueParts,saveNewestTenders,buildCoverage,recordCounts,parseIssue,storeChecks,todayIST,saveRecentAwards}';
const w=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
function db(){
  const sql=new DatabaseSync(':memory:');
  for(const f of fs.readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+f,'utf8'));
  const stmt=(q,args=[])=>({
    bind:(...a)=>stmt(q,a),
    async run(){
      const s=sql.prepare(q);
      if(s.columns().length)return {results:s.all(...args),meta:{rows_written:0}};
      return {results:[],meta:{rows_written:s.run(...args).changes}};
    },
    all(){return this.run()},async first(){return (await this.run()).results[0]??null}
  });
  return {sql,prepare:stmt,async batch(list){const out=[];for(const s of list)out.push(await s.run());return out}};
}
const DB=db(),BACKUP=db(),sql=DB.sql,env={DB,BACKUP,ASSETS:{fetch:async()=>Response.json({})}};
const request=path=>w.default.fetch(new Request('https://site.test/api/'+path),env);
async function get(path){const r=await request(path);assert.equal(r.status,200,path);return r.json()}
const save=(k,data)=>sql.prepare('INSERT OR REPLACE INTO source_cache VALUES(?,?,?)').run(k,JSON.stringify(data),new Date().toISOString());
globalThis.fetch=async()=>{throw Error('No external requests')};

// Missing rows, matching counts with different IDs, equal timestamps and an old status change.
const reports='correction_submissions';
const add=db=>db.sql.prepare("INSERT INTO "+reports+" VALUES(?,'2026-01-01','sample','fixture',NULL,'pending')");
const addMain=add(DB),addBackup=add(BACKUP);
for(let i=0;i<2011;i++){addMain.run('m'+i);addBackup.run(i===0?'other':'m'+i)}
let batches=0;
await assert.rejects(w.backupCorrections({...env,BACKUP:{...BACKUP,batch:l=>{if(++batches===3)throw Error('offline');return BACKUP.batch(l)}}}),/offline/);
sql.exec("UPDATE correction_submissions SET status='resolved' WHERE id='m0'");
assert.equal((await w.backupCorrections(env)).ok,true);
assert.equal(BACKUP.sql.prepare("SELECT status FROM correction_submissions WHERE id='m0'").get().status,'resolved');
assert.equal(BACKUP.sql.prepare("SELECT count(*) n FROM correction_submissions WHERE id LIKE 'm%'").get().n,2011);

// Calendar validation and denomination parsing at the actual portal parser.
const block=(date,file,title)=>'<div class="row go-list"><b>'+date+'</b><h4 class="event-name"><a href="https://cms.tn.gov.in/'+file+'.pdf">G.O.(Ms) No.17</a></h4><p class="event-detail">'+title+'</p></div>';
const order=(file,sum)=>block('02-02-2026',file,'Water supply scheme - Administrative sanction for Rs. '+sum+' crore accorded');
for(const [d,n] of [['29-02-2024',1],['29-02-2025',0],['01-01-2099',0],[w.todayIST().split('-').reverse().join('-'),1]]){
  assert.equal(w.parseGoPage(block(d,'example','Water works'),2,2026).records.length,n);
}
for(const [title,amount] of [['Rs.25 million',25e6],['Rs.25 thousand',25000],['Rs.25 billion',25e9],['Rs.2 crores and 50 lakhs',25e6],['Rs.1 lakh 50 thousand',150000],['ரூ. 2 கோடியே 50 லட்சம்',25e6]]){
  assert.equal(w.cleanGO({title}).amount,amount,title);
}
assert.ok(!redact('ID 123456789012').includes('1234'));
// Navigation can survive a layout break. It does not establish a zero count.
let html="<a href='go.php?year="+btoa('2026')+"'>2026</a>";
globalThis.fetch=async()=>new Response(html);
const go=part=>w.JOBS.go(env,{part,year:2026});
await assert.rejects(go('2'),/empty|unreadable/);
const notes={'go-17':{short:'Five crore',titleTa:'ஐந்து கோடி'}};
env.ASSETS.fetch=async()=>Response.json(notes);
const monthly={part:'2026-02'},missed=await w.JOBS.notes(env,monthly);
assert.equal(missed.stored,0);
html=order('water/17',5);await go('2');
const retry={...monthly,hash:missed.hash,note:JSON.stringify(missed.note)};
assert.equal((await w.JOBS.notes(env,retry)).stored,1);
const detail=()=>get('record/go-17'),before=await detail();
assert.equal(before.shortTitle,'Five crore');
save('priority',{results:[before]});
const check=(on,s)=>({id:before.id,rev:before.rev,on,s,f:{ref:'ok',date:'ok',subject:'ok',amount:s==='conflict'?'differs':'ok'},m:'text'});
let rows=[{...check('2026-02-26','official'),id:'other'}];
env.ASSETS.fetch=async()=>Response.json(rows);
const initial=await w.JOBS.checks(env,monthly);
rows.push(check('2026-02-25','conflict'));
const applied=await w.JOBS.checks(env,{...monthly,hash:initial.hash,note:JSON.stringify(initial.note)});
assert.equal(applied.stored,1);
assert.equal(await w.storeChecks(env,[check('2026-02-24','official')]),0);
assert.equal(await w.storeChecks(env,[check('2026-02-25','official')]),0);
assert.equal((await detail()).verification.status,'conflict');
assert.equal(await w.storeChecks(env,[check('2026-02-27','official')]),1);
assert.equal((await detail()).verification.status,'official');
html=block('02-02-2026','tax/17','Registration staff training - Rs. 8 lakh');await go('6');await go('6');
assert.equal((await get('records?q=training')).count,1);
// A comparison can precede the collection of a revised order under an existing ID.
html=order('replacement',9);
const upcoming=w.parseGoPage(html,'2',2026).records[0];
rows=[check('2026-02-27','official'),{...check('2026-02-27','conflict'),rev:w.shape(upcoming,false,false).rev}];
const pendingRev=await w.JOBS.checks(env,monthly);
assert.deepEqual(pendingRev.note.pending,[1]);
await go('2');await go('2');
const after=await detail();
assert.equal(after.amount,9e7);assert.equal(after.verification.status,'conflict');
assert.equal(after.shortTitle,undefined);assert.equal(after.titleTa,undefined);
assert.equal((await get('record/go-replacement')).id,before.id);
assert.equal((await get('records?group=orders')).count,2);
assert.equal(after.sources[0].source,before.source);
const compared=async()=> (await w.buildCoverage(env,false,true)).compared;
assert.deepEqual(await compared(),{waiting:2});
const retriedRev=await w.JOBS.checks(env,{...monthly,hash:pendingRev.hash,note:JSON.stringify(pendingRev.note)});
assert.equal(retriedRev.writes,1);
assert.equal(retriedRev.note.pending,undefined);
assert.equal((await detail()).verification.checkedAt,'2026-02-27');
await w.storeChecks(env,[{...check('2026-03-01','official'),rev:after.rev}]);
assert.deepEqual(await compared(),{official:1,waiting:1});
save('priority',{results:[before]});
assert.equal((await detail()).verification.status,'official');
let fetched;
globalThis.fetch=async u=>{fetched=u;return new Response('%PDF-1.4',{headers:{'content-type':'application/pdf'}})};
assert.equal((await request('priority/go-17.pdf?rev='+before.rev)).status,404);
assert.equal(fetched,undefined);
assert.equal((await request('priority/go-17.pdf?rev='+after.rev)).headers.get('cache-control'),'no-store');
assert.equal(fetched,after.source);

// A failed asset is retryable. Account for a successful invocation before a later failure.
const j={name:'read:test'};
sql.exec("INSERT INTO jobs(name,kind,prio,due) VALUES('read:test','read',0,'2000')");
const doc={id:after.id,source:after.source,pages:[{page:1,text:'Water supply proposal. '.repeat(35)}]};
let offline=true,calls=0;
env.ASSETS.fetch=async r=>r.url.endsWith('index.json')?Response.json([{id:doc.id,hash:'example',file:'a.json'}]):offline?new Response('',{status:503}):Response.json(doc);
env.AI={run:async()=>{if(++calls===2)throw Error('interrupted');return {response:'{}',usage:{neurons:40}}}};
await assert.rejects(w.JOBS.read(env,j),/unavailable/);
offline=false;await assert.rejects(w.JOBS.read(env,j),/interrupted/);
j.note=sql.prepare("SELECT note FROM jobs WHERE name='read:test'").get().note;
assert.equal(JSON.parse(j.note).units,40);
assert.equal((await w.JOBS.read(env,j)).note.units,120);
await w.JOBS.read(env,j);assert.equal(calls,4);

// Year precision must survive search, including historical Acts in the selector.
sql.exec("INSERT INTO records(id,grp,kind,ref,dept,title,date,source,archive,origin) VALUES('act-a','d','act','Act 1','Law','Water Act','1837','s','a','prs')");
assert.ok((await w.recordCounts(env,false,true)).yearsList.d.includes(1837));
for(const [end,count] of [['01-01',0],['01-31',0],['12-31',1]]){
  assert.equal((await get('records?group=documents&from=1837-01-01&to=1837-'+end)).count,count);
}
const issue={issue:50,date:'2025-12-16',source:'https://stationeryprinting.tn.gov.in/example'};
const row=(file,text)=>'<tr><td><a href="'+file+'.pdf">3-Part III - Section 2</a></td><td>'+text+'</td></tr>';
const a=row('a','Railway department warning to road users'),b=row('b','Electricity board distribution standards');
const parts=(s,day='16')=>w.parseIssue('Issue No : 50 Dated : '+day+'-12-2025<table>'+s+'</table>',issue);
assert.equal(parts(a,'09').conflict,true);
assert.equal(parts(a+row('a','Unrelated subject in the same document')).records.length,2);
await w.storeRecords(env,parts(a+b).records);
await w.storeRecords(env,parts(row('c','Municipal government notices')+b+a).records);
const original=parts(a).records[0];
assert.equal((await get('record/'+original.id)).source,original.source);
await w.storeRecords(env,[{...original,id:original.id+'-other',date:'2025-12-17',archive:issue.source+'2'}]);
assert.equal((await get('record/'+original.id)).verification.status,'conflict');
assert.equal((await get('records?kind=part')).count,3);
// A comparison may arrive before its matching row. Reuse the unchanged monthly file.
const laterCheck=check('2026-02-28','conflict');
laterCheck.id='go-late';
laterCheck.rev=after.rev;
env.ASSETS.fetch=async()=>Response.json([laterCheck]);
const firstMonth=await w.JOBS.checks(env,monthly);
sql.exec("INSERT INTO records(id,grp,kind,ref,dept,title,date,source,archive,origin,amount) SELECT 'go-late',grp,kind,ref,dept,title,date,source,archive,origin,amount FROM records WHERE id='go-17'");
const retryMonth=await w.JOBS.checks(env,{...monthly,hash:firstMonth.hash,note:JSON.stringify(firstMonth.note)});
assert.equal(retryMonth.writes,1);
assert.equal((await get('record/go-late')).verification.status,'conflict');
assert.equal((await w.JOBS.checks(env,{...monthly,hash:retryMonth.hash,note:JSON.stringify(retryMonth.note)})).same,true);
// Changing only the revision cannot let an old text overwrite the existing story.
const story=()=>sql.prepare("SELECT json_extract(extra,'$.story') AS s FROM records WHERE id='go-17'").get().s;
const previousStory=story(),askedBefore=calls;
env.ASSETS.fetch=async r=>r.url.endsWith('index.json')?Response.json([{id:doc.id,hash:'stale',file:'a.json'}]):Response.json({...doc,rev:before.rev});
await w.JOBS.read(env,j);
assert.equal(story(),previousStory);assert.equal(calls,askedBefore);
const queue=['missing-a','missing-b','go-late'].map(id=>({id,hash:'read-'+id,file:id+'.json'}));
for(const {id} of queue.slice(0,2))sql.exec("INSERT INTO records(id,grp,kind,ref,dept,title,date,source,archive,origin,amount) SELECT '"+id+"',grp,kind,ref,dept,title,date,source,archive,origin,amount FROM records WHERE id='go-17'");
env.ASSETS.fetch=async r=>r.url.endsWith('index.json')?Response.json(queue):r.url.endsWith('go-late.json')?Response.json({...doc,id:'go-late'}):new Response('',{status:503});
for(let k=0;k<2;k++){
  j.note=sql.prepare("SELECT note FROM jobs WHERE name='read:test'").get().note;
  await w.JOBS.read(env,j).catch(e=>assert.match(e.message,/unavailable/));
}
assert.equal(sql.prepare("SELECT json_extract(extra,'$.story.of') AS done FROM records WHERE id='go-late'").get().done,'read-go-late-3');
// The parser reads every table. A change confined to a later table must invalidate the checkpoint.
sql.exec("INSERT INTO records(id,grp,kind,ref,dept,title,date,issue,source,archive,origin) VALUES('issue-50','g','ordinary','Issue 50','Gazette','Issue 50','2025-12-16',50,'https://stationeryprinting.tn.gov.in/example','a','gazette')");
let issueHtml='Issue No : 50 Dated : 16-12-2025<table>'+a+'</table><table>'+b+'</table>';
globalThis.fetch=async()=>new Response(issueHtml);
const partsJob={year:2025,tries:0};
async function runParts(){
  const result=await w.readIssueParts(env,partsJob);
  partsJob.note=JSON.stringify({seen:result.note.seen});
  return result;
}
assert.equal((await runParts()).stored,2);
issueHtml=issueHtml.replace('50 Dated','51 Dated');
await assert.rejects(runParts(),/differs/);
issueHtml=issueHtml.replace('51 Dated','50 Dated').replace('</table><table>', '</table><table>'+row('d','New regional development regulations'));
assert.equal((await runParts()).stored,3);
assert.equal((await runParts()).note.same,1);
console.log('Audit regressions passed: private backup, revisions, dates, identity, reader, comparisons and Gazette');

// Newest-first pagination, including duplicate IDs and a block of overwritten dates.
const tenders=Array.from({length:260},(_,i)=>({tender_id:'2025_HW_'+i+'_1',title:'Work '+i,
  published_at:'2025-05-01',closing_at:i===1?'2024-01-01':'2025-06-01',status:'closed'}));
tenders[21]=tenders[20];
let asks=0;
globalThis.fetch=async url=>{
  asks++;
  const p=new URL(url).searchParams,at=+p.get('offset');
  return Response.json({count:tenders.length,results:tenders.slice(at,at+Number(p.get('limit')))});
};
const path='tenders?limit=20&offset=';
await w.saveNewestTenders(env);
const warm=await get(path+0);
assert.equal(asks,1);assert.ok(warm.left_out);assert.ok(warm.more);assert.ok(warm.count<260);
const ids=[];
for(let page=0,d=warm;page<20;page++){
  ids.push(...d.results.map(r=>r.tender_id));
  if(!d.more)break;
  d=await get(path+(page+1)*20+'&cursor='+d.cursor);
}
assert.deepEqual(ids,[...new Set(tenders.filter((_,i)=>i!==1).map(r=>r.tender_id))]);
for(const offset of [140,160])assert.deepEqual((await get(path+offset)).results.map(r=>r.tender_id),ids.slice(offset,offset+20));
let deep=await get(path+220);
assert.ok(deep.seeking);assert.equal(deep.count,198);
assert.equal((await get(path+'220&cursor='+deep.cursor)).results[0].tender_id,ids[220]);
const long=Array.from({length:2000},(_,i)=>({...tenders[0],tender_id:'2025_HW_'+i+'_1'})),normal=globalThis.fetch;
globalThis.fetch=async url=>{
  const p=new URL(url).searchParams,at=+p.get('offset');
  return Response.json({count:long.length,results:long.slice(at,at+50)});
};
deep=await get(path+'1000&q=road');
for(let n=0;n<7&&deep.seeking;n++){
  assert.equal(deep.results.length,0);assert.ok(deep.more);
  deep=await get(path+'1000&q=road&cursor='+deep.cursor);
}
assert.equal(deep.results[0].tender_id,long[1000].tender_id);
assert.equal(deep.count,1020);
globalThis.fetch=normal;
for(const r of tenders.slice(0,210))r.closing_at='2024-01-01';
asks=0;
const sparse=await get(path+'0&q=bad');
assert.equal(asks,4);assert.ok(sparse.partial&&sparse.cursor);
assert.equal((await get(path+'20&q=bad&cursor='+sparse.cursor)).results[0].tender_id,tenders[210].tender_id);

// A second cold reader must obtain the same flags as the first, even with the first suspended.
const award=i=>({tender_id:'2021_HW_'+i+'_1',title:'Award '+i,status:'awarded',published_at:'2021-05-01',
  closing_at:'2021-06-01',awarded_at:'2021-07-01',awarded_to:'Example',award_value_inr:5000});
const flagged=award(0);
let release,started,first=true;
const waiting=new Promise(ok=>{started=ok});
env.ASSETS.fetch=async r=>{
  if(!r.url.endsWith('/checks/awards.json'))return Response.json({});
  if(first){first=false;started();await new Promise(ok=>{release=ok})}
  return Response.json({as_of:'2026-12-21',two_values:[flagged.tender_id]});
};
globalThis.fetch=async()=>Response.json(flagged);
const read=()=>get('tender/'+flagged.tender_id),cold=read();
await waiting;
const second=await read();release();
for(const r of [await cold,second,await read()]){
  assert.equal(r.award_amount,null);assert.equal(r.award_doubt.why,'two_values');
}
const awards='tenders?status=awarded&published_from=2021-01-01&published_to=2021-12-31&limit=10';
assert.equal((await get(awards.replaceAll('2021','2022')+'&q='+flagged.tender_id)).count,0);
globalThis.fetch=async url=>{
  const p=new URL(url).searchParams;
  assert.equal(p.get('published_from'),'2021-01-01');assert.equal(p.get('published_to'),'2021-12-31');
  return Response.json({count:40,results:Array.from({length:10},(_,i)=>award(i+Number(p.get('offset'))))});
};
const pages=[];
for(let i=0;i<40;i+=10)pages.push(...(await get(awards+'&offset='+i)).results);
assert.equal(new Set(pages.map(r=>r.tender_id)).size,40);
assert.equal(pages[0].award_amount,null);

// The saved hundred and the following live page use the same raw archive offsets.
const lastWeek=new Date(Date.now()-7*86400000).toISOString().slice(0,10),today=w.todayIST();
const recent=Array.from({length:120},(_,i)=>({...award(i),tender_id:'T_'+i,
  published_at:lastWeek,closing_at:i===2?'2020-01-01':today,awarded_at:today}));
globalThis.fetch=async url=>{
  const p=new URL(url).searchParams,at=Number(p.get('offset'));
  return Response.json({count:recent.length,results:recent.slice(at,at+Number(p.get('limit')))});
};
await w.saveRecentAwards(env);
const mixed=[];
for(let i=0;i<120;i+=10)mixed.push(...(await get('tenders?status=awarded&offset='+i)).results.map(r=>r.tender_id));
assert.deepEqual(mixed,recent.filter((_,i)=>i!==2).map(r=>r.tender_id));
const searched=[];
for(const at of [0,10])searched.push(...(await get('tenders?status=awarded&recent=1&q=road&offset='+at)).results.map(r=>r.tender_id));
assert.deepEqual(searched,mixed.slice(0,19));
globalThis.fetch=async()=>Response.json({count:2,results:[{...award(72),published_at:'2021-02-29'},award(73)]});
assert.deepEqual((await get(awards+'&q=calendar')).results.map(r=>r.tender_id),[award(73).tender_id]);
const live={tender_id:'TEST',title:'Old',organisation:'A',published_at:'2026-01-01',closing_at:'2099-01-01T12:00:00',value_inr:100};
globalThis.fetch=async()=>Response.json({count:10001,results:[live]});
const watch=()=>w.JOBS.watch(env,{part:'99'});
await watch();assert.ok(sql.prepare("SELECT 1 FROM jobs WHERE name='watch:100'").get());
Object.assign(live,{title:'Revised',organisation:'B',published_at:'2026-01-03',value_inr:500});
await watch();assert.equal((await watch()).writes,0);
const result=(await get('deadlines?q=Revised&org=B')).results[0];
assert.equal(result.value_inr,500);assert.equal(result.published_at,live.published_at);assert.equal(result.deadline_changed_at,null);
live.closing_at='2026-02-01T12:00:00';await watch();
const changed=await get('deadlines?mode=changed');
assert.equal(changed.results[0].status,'closed');assert.equal(changed.results[0].deadline_changed_at,changed.watchingSince);
sql.exec("UPDATE tender_watch SET outcome='cancelled'");
assert.equal((await get('deadlines?mode=changed')).results[0].status,'cancelled');
assert.equal(w.cleanGO({title:'Rs. 2 crore 50 lakh 25 thousand'}).amount,25025000);
for(const title of ['Rs. 2 crore 50 lakh and 25,000','Rs. 1 lakh 5 hundred','Rs. 2 trillion','ரூ. 2 கோடி 15 ஆயிரம்'])
  assert.equal(w.cleanGO({title}).amount,undefined,title);
console.log('Tender audit regressions passed');
{ // A file about something else is not counted as verified, even when every word of the subject occurs in it.
  const rev=(await detail()).rev;await w.storeChecks(env,[{...check('2026-03-02','official'),rev}]);
  const was=await compared();const row=env.DB.prepare("SELECT title,json_extract(extra,'$.check.s') s FROM records WHERE id='go-replacement'");const title=(await row.first())?.title;
  await env.DB.prepare("UPDATE records SET title='Construction of vaccine storage building at Tiruchirappalli regional centre',extra=json_set(extra,'$.story',json(?)) WHERE id='go-replacement'").bind(JSON.stringify({title:['Modern kitchen equipment for seven hostel institutions','அ'],points:[],numbers:[],tables:[]})).run();
  const c=await compared();assert.equal(c.conflict||0,(was.conflict||0)+1);assert.equal(c.official||0,was.official-1);
  await env.DB.prepare("UPDATE records SET title=? WHERE id='go-replacement'").bind(title).run();
}
