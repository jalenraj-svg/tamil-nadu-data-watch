// Third-party collectors, against entries copied on 28 December 2026 from the real answers (long lists shortened).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {shared,server} from '../scripts/assemble.mjs';
const w=await import('data:text/javascript;base64,'+Buffer.from('const PAGE="";\n'+shared()+server()+'\nexport {parseGazetteParts,readGazetteParts,externalJobs,EXTERNAL,tenderDetail,awardInfo,storeRecords}').toString('base64'));
const open=()=>{const s=new DatabaseSync(':memory:');for(const f of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())s.exec(fs.readFileSync('drizzle/'+f,'utf8'));return s};
const d1=sql=>{const stmt=(q,args=[])=>({bind:(...a)=>stmt(q,a),async run(){const s=sql.prepare(q),n=()=>sql.prepare('SELECT total_changes() c').get().c,b=n(),read=/^\s*(SELECT|WITH)/i.test(q),results=read?s.all(...args):(s.run(...args),[]);return {results,meta:{rows_written:n()-b}}},all(){return this.run()},async first(){return (await this.run()).results[0]??null}});return {prepare:q=>stmt(q),batch:async l=>{const o=[];for(const s of l)o.push(await s.run());return o}}};
const doc=(tail,description)=>({identifier:'in.gazette.tamilnadu.'+tail,date:tail.slice(0,10)+'T00:00:00Z',description});
const old=(date,n,part,said,head)=>`Tamil Nadu Gazette Date: ${date} Gazette Number: ${n} Gazette Type: Ordinary Part Number: ${part} Notifications: ${said} Subject: ${head} URL: Original Source`;
const heads='Notifications of interest to a section of the public issued by Heads of Departments, etc.',loss='GOVERNMENT EXAMINATIONS / EDUCATIONAL OFFICERS - Loss of Certificates';
const list=[
  doc('2016-03-30.Ordinary_13_Part-III_Section-1b',old('2016-3-30',13,'Part III—Section 1b','PUBLIC WORKS DEPARTMENT - Adhoc Rules Relating to the Temporary Post of Science Assistant in Seismological Observatory at Sholayar Nagar in Tamil Nadu Engineering Subordinate Service','Service Rules including Ad hoc Rules, Regulations, etc., issued by Secretariat Departments.')),
  doc('2016-03-30.Ordinary_13_Part-VI_Section-2',old('2016-3-30',13,'Part VI—Section 2',loss+' TAMIL NADU ELECTRICITY REGULATORY COMMISSION - Amendment to the Renewable Energy Purchase Obligation Regulation, 2010',heads)),
  doc('2016-03-30.Ordinary_13_Part-VI_Section-4',old('2016-3-30',13,'Part VI—Section 4','PRIVATE ADVERTISEMENTS - Change of Names PRIVATE ADVERTISEMENTS - Change of Names','Advertisements by private individuals and private institutions')),
  doc('2016-04-06.Ordinary_14_Part-I',old('2016-4-6',14,'Part I','I. NOTICE REGARDING GAZETTE EXTRAORDINARY ISSUES PUBLISHED DURING THE WEEK.','Notifications or Orders regarding first appointments, investiture of magisterial powers, etc., issued by Secretariat Departments.')),
  doc('2016-04-06.Ordinary_14_Part-VI_Section-2',old('2016-4-6',14,'Part VI—Section 2',loss,heads)),
  doc('2016-04-06.Ordinary_14_Part-IV_Section-2-T-Sup.',old('2016-4-6',14,'Part IV—Section 2-T-Sup.','Tamil Nadu Act No. 18 of 2016 to 27 of 2016','Tamil Nadu Acts'))];
const recent=(n,date,part,section,said)=>doc(`${date}.Ordinary_${n}_Part-${part}_Section-${section}`,`Gazette Type: Ordinary Gazette Number: ${n} Date: ${date} Subject: ${said} Part Number: Part ${part} Gazette Source: URL Notifications: ${said} Section: Section ${section}`);
const aadhaar='Notifications or Orders of specific character or of particular interest to the public issued by Secretariat Departments. ARTIFICIAL INTELLIGENCE, INFORMATION TECHNOLOGY AND DIGITAL SERVICES DEPARTMENT--Tamil Nadu e-Governance Agency (TNeGA) to perform Aadhaar Authentication - Notification No. II(1)/AIITDS/24/2026.--G.O. Ms. No.28, Artificial Intelligence, Information Technology and Digital Services (E1), 10th November 2026.';
const plan='Town and Country Planning, Chennai--Confirmation of variation to the Approved Karapettai Detailed Development Plan No. 3 of Kancheepuram Local Planning Area';
const planning=recent(50,'2026-12-16','VI','1','Notification of interest to the General Public issued by Heads of Department, etc. GENERAL NOTIFICATIONS--'+plan+' -- '+plan+' -- '+plan+' - Notification No. VI(1)/577/2026.--(Roc.No.23281/2025/TCP5) -- Notification No. VI(1)/578/2026.--(Roc.No.23282/2025/TCP5)');

let p=w.parseGazetteParts(list);assert.equal(p.skipped,3,'private notices, appointments and lost certificates are left out');
assert.deepEqual(p.records.map(r=>[r.id,r.ref,r.date,r.issue,r.origin,r.kind]),[
  ['gazette-part-2016-03-30-13-iii-1b','Ordinary Gazette 13 · Part III – Section 1b','2016-03-30',13,'archive-org','ordinary'],
  ['gazette-part-2016-03-30-13-vi-2','Ordinary Gazette 13 · Part VI – Section 2','2016-03-30',13,'archive-org','ordinary'],
  ['gazette-part-2016-04-06-14-iv-2-t-sup','Ordinary Gazette 14 · Part IV – Section 2-T-Sup','2016-04-06',14,'archive-org','ordinary']]);
assert.match(p.records[0].title,/· PUBLIC WORKS DEPARTMENT - Adhoc Rules .* Subordinate Service$/,'the weekly heading is not part of the subject');
assert.equal(p.records[0].source,'https://archive.org/details/in.gazette.tamilnadu.2016-03-30.Ordinary_13_Part-III_Section-1b');assert.match(p.records[0].archive,/^https:\/\/stationeryprinting\.tn\.gov\.in\//);
p=w.parseGazetteParts([recent(48,'2026-12-12','II','1',aadhaar),planning]);
assert.match(p.records[0].title,/· ARTIFICIAL INTELLIGENCE.*Aadhaar Authentication$/);assert.match(p.records[0].go_ref,/^Notification No\. II\(1\).*10th November 2026/);assert.equal(p.records[0].go_key,'ms-28-2026');
assert.equal(p.records[1].title.split('Karapettai').length,3,'a subject repeated in the list is written once; the first stands under its heading');assert.equal(p.records[1].go_key,null);
p=w.parseGazetteParts([recent(48,'2026-12-12','II','1',aadhaar),planning],new Map([[48,'2026-12-02'],[50,'2026-12-16']]));assert.deepEqual([p.records.length,p.conflicts],[1,1],'the official list gives issue 48 another date');
assert.equal(w.parseGazetteParts([list[0],{...list[0],identifier:'in.gazette.tamilnadu.2016-03-30.Ordinary.13.III-1b'}]).records.length,1,'two spellings of one address');
assert.equal(w.parseGazetteParts([{...list[0],date:'2016-03-31T00:00:00Z'},{...list[0],identifier:'in.gazette.tamilnadu.x"><script>'},{}]).records.length,0,'a date or address that does not fit is not guessed');

{ // Page by page, then nothing more to do. No list is read before the official one.
  const sql=open(),env={DB:d1(sql)},realFetch=globalThis.fetch,asked=[];let total=51;
  globalThis.fetch=async u=>{const q=new URL(String(u?.url||u)).searchParams;asked.push(q.get('page'));return Response.json({response:{numFound:total,docs:q.get('page')==='1'?list:[{...list[0],identifier:list[0].identifier.replace('-1b','-1a')}]}})};
  let j={part:'archive-org',year:2016,note:null,hash:null},r=await w.readGazetteParts(env,j);assert.equal(r.writes,undefined);assert.equal(sql.prepare('SELECT count(*) c FROM records').get().c,0);
  await w.storeRecords(env,[13,14].map(n=>({id:'gazette-ordinary-'+n,grp:'g',kind:'ordinary',ref:'Ordinary Gazette '+n,dept:'Stationery and Printing',title:'Ordinary Gazette issue '+n,date:n===13?'2016-03-30':'2016-04-06',issue:n,source:'https://stationeryprinting.tn.gov.in/x?'+n,archive:'https://stationeryprinting.tn.gov.in/y',origin:'gazette'})));
  const step=async()=>{r=await w.readGazetteParts(env,j);if(!r.same)j={...j,hash:r.hash,note:JSON.stringify(r.note)}};
  await step();assert.deepEqual([r.stats.added,r.note.next,r.listed],[3,50,51]);assert.ok(r.due<=new Date().toISOString());
  await step();assert.deepEqual([r.stats.added,r.note,r.stored],[1,{skipped:3,conflicts:0,kept:4},4]);assert.ok(r.due>new Date(Date.now()+80*86400000).toISOString());
  await step();assert.equal(r.same,true,'unchanged: one request and no write');assert.equal(asked.at(-1),'1');
  total=52;await step();assert.equal(r.writes,0,'stored parts are not written again');assert.equal(sql.prepare('SELECT count(*) c FROM records').get().c,6);
  globalThis.fetch=async()=>Response.json({response:{numFound:99,docs:[{identifier:'x'}]}});await assert.rejects(step(),/earlier records kept/);globalThis.fetch=async()=>Response.json({error:'x'});await assert.rejects(step(),/Invalid archive response/);globalThis.fetch=realFetch;
  const jobs=w.externalJobs();assert.ok(jobs.every(x=>w.EXTERNAL[x[2]]&&x[5]===3));assert.equal(jobs.at(-1)[0],'external:archive-org:2009');
}
{ // Tender 2024_TWAD_411238_1: the accepted bid and the award differ, and must not be mixed up.
  const file=(id,filename,section,status,sha256)=>({document_id:id,filename,section,status,sha256,download_url:null,text_url:'https://api.reclaim.city/tenders/v1/documents/'+id+'/text'});
  const d={status:'awarded',value_inr:973000000,awarded_at:'2025-01-03T15:49:15',awarded_to:null,award_value_inr:null,award:{awarded_to:null,value_inr:null},bids:[
    {bidder:'CHENNAI RADHA ENGINEERING WORKS PRIVATE LIMITED',status:'Accepted-AOC',rank:'L1',value_inr:1294587962.09,awarded_value_inr:1127953442},{bidder:'I.P.L PRODUCTS',status:'Rejected-Finance',rank:'L2',value_inr:1504664054.66,awarded_value_inr:null}],
    documents:[file(1,'cptcsworkorder.pdf','Award of Contract','released','a'),file(2,'cptcsworkorder.pdf','Stage summary','released','a'),file(3,'technical_489362.pdf','Stage summary','released','b'),file(4,'finsummary_489362.pdf','Stage summary','released','c'),file(5,'BOQ Comparative Chart.xlsx','Stage summary','released','e'),file(6,'Tendernotice_1.pdf','NIT Document','lost',null)]},x=w.tenderDetail(d);
  assert.deepEqual(x.bids.map(b=>[b.rank,b.quoted_inr,b.awarded_inr]),[[1,1294587962.09,1127953442],[2,1504664054.66,null]]);assert.equal(w.awardInfo({...d,...x}).award_amount,1127953442);
  assert.deepEqual(x.documents.map(f=>[f.document_id,f.stage,!!f.text_only]),[[1,'award',true],[3,'technical',true],[4,'financial',true],[5,'financial',true],[6,'notice',false]]);assert.equal(x.documents.at(-1).download_url,null);
  assert.deepEqual(w.tenderDetail({}),{});assert.equal(w.tenderDetail({bids:[{rank:null,value_inr:''}]}).bids[0].quoted_inr,null);
}
console.log('Third-party collector checks passed');
