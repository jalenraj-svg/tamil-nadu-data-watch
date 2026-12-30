// Source register, verification statuses, merging of official and third-party records, and the verification queue, with the real SQL.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import {shared,server} from '../scripts/assemble.mjs';
let answer=()=>new Response(null,{headers:{'content-type':'application/pdf'}}),asked=[];
const context=vm.createContext({URL,URLSearchParams,Date,console,btoa,atob,AbortSignal,AbortController,Response,Request,crypto,TextEncoder,setTimeout,clearTimeout,PAGE:'',fetch:async(u,o)=>{asked.push([String(u),o?.method,o?.headers?.Range]);return answer(String(u))}});
vm.runInContext(shared()+server().replace(/^export default /m,()=>'const handler = ')+';globalThis.test={SOURCES,SITES,sourceList,trustOf,officialLink,linkKey,verification,verificationOf,storeRecords,recheckRecords,documentsToCheck,storeChecks,todayIST,shape,recordRoutes,enqueueVerify,runVerify,goKey,getRecord}',context);
const f=context.test;
// Two made-up third-party sources of different reliability.
vm.runInContext("SOURCES.open={name:'Open',nameTa:'Open',type:'third',trust:2,status:'active'};SOURCES.blog={name:'Blog',nameTa:'Blog',type:'third',trust:1,status:'active'}",context);
const files=fs.readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort();
function site(upTo=files.length,before=()=>{}){
  const sql=new DatabaseSync(':memory:');files.slice(0,upTo).forEach(x=>{if(x.startsWith('0006'))before(sql);sql.exec(fs.readFileSync('drizzle/'+x,'utf8'))});
  const n=()=>sql.prepare('SELECT total_changes() c').get().c,stmt=(q,args=[])=>({bind:(...a)=>stmt(q,a),async all(){const b=n(),read=/^\s*(SELECT|WITH)/i.test(q),results=read?sql.prepare(q).all(...args):(sql.prepare(q).run(...args),[]);return {results,meta:{rows_written:n()-b}}},run(){return this.all()},async first(){return (await this.all()).results[0]??null}});
  return {sql,env:{DB:{prepare:q=>stmt(q),batch:async l=>{const o=[];for(const s of l)o.push(await s.all());return o}}},one:(q,...a)=>sql.prepare(q).get(...a),rec:id=>sql.prepare('SELECT * FROM records WHERE id=?').get(id),count:()=>sql.prepare('SELECT count(*) c FROM records WHERE same_as IS NULL').get().c};
}
const title='Establishment of cold storage units at Madurai market - Orders',pdf='https://cms.tn.gov.in/cms_migrated/document/GO/agri_e_12_2026.pdf';
const order=(x={})=>{const r={id:'go-agri-e-12-2026',grp:'o',kind:'go',ref:'G.O.(Ms) No.12',dept:'Finance',title,date:'2026-03-04',amount:null,amb:null,source:pdf,archive:'https://www.tn.gov.in/go.php?dep_id=OQ==',origin:'portal',...x};return {go_key:f.goKey(r.ref,r.date.slice(0,4)),...r}};
const third=(x={})=>order({id:'open-1',origin:'open',source:'https://open.example/item/1',archive:'https://open.example/list',...x});
const store=(s,...l)=>f.storeRecords(s.env,l.map(x=>({...x})));

// Register.
for(const id of ['portal','gazette','tnpcb','dte','cma','index','reclaim'])assert.ok(f.SOURCES[id],id);
for(const [id,s] of Object.entries(f.SOURCES)){assert.ok(s.name&&s.nameTa&&['official','third'].includes(s.type),id);assert.equal(s.trust===3,s.type==='official',id)}
for(const site of Object.keys(f.SITES))assert.ok(f.SOURCES[site==='acts'?'portal':site],site);
assert.ok(f.sourceList().every(s=>s.id&&s.url!==''&&!('trust' in s)&&!('hosts' in s)));assert.equal(f.trustOf('nobody'),1);assert.equal(f.trustOf('constructor'),1);
assert.ok(f.officialLink(pdf)&&!f.officialLink('https://tn.gov.in.example/x.pdf')&&!f.officialLink('https://open.example/tn.gov.in')&&!f.officialLink('ftp://tn.gov.in/x'));
// One address in many spellings.
for(const u of ['http://www.CMS.tn.gov.in/a%20b.pdf','https://cms.tn.gov.in/a b.pdf/','https://cms.tn.gov.in/a%20b.pdf#page=2'])assert.equal(f.linkKey(u),'cms.tn.gov.in/a b.pdf',u);
assert.notEqual(f.linkKey('https://x.in/a?id=1'),f.linkKey('https://x.in/a?id=2'));assert.equal(f.linkKey('no address'),null);
// Statuses without anything stored.
const status=(r,q)=>f.verification(r,q).status;
assert.equal(status(order()),'listed');assert.equal(status(third()),'pending');assert.equal(status({origin:'nobody'}),'pending');assert.equal(status({tender_id:'1',status:'awarded',award_amount:5}),'pending');
assert.equal(status(third({vstate:'official'})),'pending','a third-party fact is never called official');assert.equal(status(order({vstate:'conflict'})),'conflict');assert.equal(status(order({vstate:'nonsense'})),'listed');assert.equal(status(order({vstate:'official'})),'listed','only a comparison with the document makes a record official');

// Official first: the third-party listing becomes a further source; nothing official changes; a repeat writes nothing.
{const s=site();await store(s,order());const was=JSON.stringify(s.rec('go-agri-e-12-2026'));let r=await store(s,third());assert.equal(r.duplicates,1);assert.equal(s.count(),1);assert.equal(JSON.stringify(s.rec('go-agri-e-12-2026')),was);
 assert.equal(s.one('SELECT source x FROM record_sources').x,'https://open.example/item/1');assert.equal(s.one('SELECT id x FROM aliases').x,'go-agri-e-12-2026');
 for(const x of [order(),third()])assert.equal((await store(s,x)).writes,0)}
// Differing date and amount: kept and noted, the official values stay. Several sources do not disturb each other, and nothing is written twice.
{const s=site();await store(s,order({amount:5e7}));await store(s,third({date:'2026-04-04',amount:6e7}));let m=s.rec('go-agri-e-12-2026');assert.equal(m.vstate,'conflict');assert.equal(m.date,'2026-03-04');assert.equal(m.amount,5e7);assert.equal(s.count(),1);
 let v=await f.verificationOf(s.env,m);assert.deepEqual([...v.fields].sort(),['amount','date']);assert.equal(v.values.find(x=>x.field==='date').value,'2026-04-04');assert.equal(s.one('SELECT date x FROM record_sources').x,'2026-04-04');
 const blog=third({id:'blog-1',origin:'blog',source:'https://blog.example/1',archive:'https://blog.example/',amount:7e7});await store(s,blog);v=await f.verificationOf(s.env,m);assert.equal(v.values.filter(x=>x.field==='amount').length,2);
 for(const x of [order({amount:5e7}),third({date:'2026-04-04',amount:6e7}),blog])assert.equal((await store(s,x)).writes,0);
 // The official list is corrected later and now agrees: the next check removes the note.
 await store(s,order({date:'2026-04-04',amount:6e7,title:title+' - Issued'}));s.sql.exec("DELETE FROM record_sources WHERE origin='blog';UPDATE verify_queue SET result=json_remove(result,'$.blog')");await f.runVerify(s.env,20);assert.equal(s.rec('go-agri-e-12-2026').vstate,null)}
// A fact the official list lacks is shown beside it, never inside it.
{const s=site();await store(s,order());await store(s,third({amount:6e7}));const m=s.rec('go-agri-e-12-2026');assert.equal(m.amount,null);assert.equal(m.vstate,'partial');const v=await f.verificationOf(s.env,m);assert.deepEqual([...v.fields],['amount']);assert.deepEqual({...v.values[0]},{field:'amount',value:6e7,origin:'open'});
 await f.runVerify(s.env,20);assert.equal(s.rec(m.id).vstate,'partial');assert.equal((await store(s,third({amount:6e7}))).writes,0)}
// Third party first: the official entry becomes the main record, the old values are history, the old address still works.
for(const x of [{},{date:'2026-04-04'},{amount:9e7}]){const s=site();await store(s,third(x));assert.equal(status(s.rec('open-1')),'pending');await store(s,order());assert.equal(s.count(),1);
 const m=s.rec('go-agri-e-12-2026');assert.equal(m.origin,'portal');assert.equal(m.date,'2026-03-04');assert.equal(m.amount,null);assert.equal(m.ukey,'finance|ms-12-2026|2026-03-04');assert.equal(status(m),x.date?'conflict':x.amount?'partial':'listed');
 assert.equal(s.rec('open-1').same_as,m.id);assert.equal(s.one('SELECT source x FROM record_sources WHERE record_id=?',m.id).x,'https://open.example/item/1');const old=JSON.parse(s.one('SELECT before x FROM revisions WHERE record_id=?',m.id).x);assert.equal(old.origin,'open');if(x.date)assert.equal(old.date,x.date);
 assert.equal((await f.getRecord(s.env,'open-1')).id,m.id);for(const y of [order(),third(x)])assert.equal((await store(s,y)).writes,0)}
// Both orders give the same main record, also when the two share the address made from the official file name.
for(const flip of [false,true]){const s=site(),l=[order(),third({id:'go-agri-e-12-2026',source:pdf.replace('https','http'),title:'வேறு மொழித் தலைப்பு'})];for(const x of flip?l.reverse():l)await store(s,x);
 assert.equal(s.count(),1);const m=s.rec('go-agri-e-12-2026');assert.equal(m.origin,'portal');assert.equal(m.title,title);assert.equal(m.link_key,null);assert.equal(s.one('SELECT source x FROM record_sources').x,'https://open.example/list','the third party’s own page is the further link');for(const x of l)assert.equal((await store(s,x)).writes,0)}
// The document's address joins letters without a number, both ways; also a Gazette entry on the same day.
for(const flip of [false,true]){const s=site(),l=[order({ref:'Letter No.5'}),third({ref:'Letter',source:pdf+'#p1'})];for(const x of flip?l.reverse():l)await store(s,x);assert.equal(s.count(),1);assert.equal(s.one('SELECT origin x FROM records WHERE same_as IS NULL').x,'portal')}
for(const flip of [false,true]){const s=site(),g={grp:'g',kind:'extraordinary',ref:'Extraordinary Gazette 12 · Part II',go_key:null},l=[order({...g,id:'gazette-extra-2026-03-04-12-1',origin:'gazette',source:'https://stationeryprinting.tn.gov.in/extraordinary/2026/12.pdf'}),third(g)];for(const x of flip?l.reverse():l)await store(s,x);assert.equal(s.count(),1)}
// Two third-party sources: the more reliable one leads whichever came first; an equal difference is a conflict, not an overwrite.
for(const flip of [false,true]){const s=site(),l=[third(),third({id:'blog-1',origin:'blog',source:'https://blog.example/1',archive:'https://blog.example/',date:'2026-05-05'})];for(const x of flip?l.reverse():l)await store(s,x);assert.equal(s.count(),1);const m=s.one('SELECT * FROM records WHERE same_as IS NULL');assert.equal(m.origin,'open');assert.equal(m.vstate,'conflict')}
// Never merged: only a similar subject or amount, another number, another department, another year, one file with two numbers, two equal matches.
for(const x of [{ref:'Letter'},{ref:'G.O.(Ms) No.13'},{ref:'G.O.(D) No.12',date:'2026-03-05'},{dept:'Law'},{date:'2025-03-04'},{ref:'G.O.(Ms) No.13',source:pdf},{title:'Transfer of two officers in the secretariat'},{ref:'Notice',source:'https://open.example/list'}])for(const flip of [false,true]){const s=site(),l=[order({amount:5e7}),third({amount:5e7,...x})];for(const y of flip?l.reverse():l)await store(s,y);assert.equal(s.count(),2,JSON.stringify(x));assert.ok(s.rec('go-agri-e-12-2026').vstate==null);for(const y of l)assert.equal((await store(s,y)).writes,0)}
{const s=site();await store(s,order({id:'go-agri-e-12-2026',ref:'Letter A',alt:'a'}),order({id:'go-agri-e-12-2026',ref:'Letter B',alt:'b',archive:'https://www.tn.gov.in/other',date:'2026-06-06'}));assert.equal(s.count(),2);await store(s,third({ref:'Letter',source:pdf,date:'2026-07-07'}));assert.equal(s.count(),3,'in doubt nothing is merged')}
// One address, two different documents: the later one gets its own address and keeps it.
for(const flip of [false,true]){const s=site(),l=[order(),third({id:'go-agri-e-12-2026',ref:'G.O.(Ms) No.99'})];for(const x of flip?l.reverse():l)await store(s,x);assert.equal(s.count(),2);for(const x of l)assert.equal((await store(s,x)).writes,0)}
// The repair of amounts reads subjects only of official records.
{const s=site();await store(s,third({amount:6e7}));await f.recheckRecords(s.env);assert.equal(s.rec('open-1').amount,6e7)}
// Everything works before the migration, too.
{const s=site(files.findIndex(x=>x.startsWith('0006')));await store(s,order());assert.equal((await store(s,third({date:'2026-04-04'}))).duplicates,1);assert.equal(s.rec('go-agri-e-12-2026').date,'2026-03-04');assert.equal((await store(s,order())).writes,0);assert.equal(await f.enqueueVerify(s.env,[order()]),0);assert.deepEqual({...await f.runVerify(s.env,5)},{checked:0,changed:0,writes:0,bytes:0});assert.equal((await f.verificationOf(s.env,order())).status,'listed')}
// The migration queues the entries of the old index and large official amounts, and marks nothing else.
{const s=site(files.length,sql=>{for(const [id,o,a] of [['i1','index',null],['big','portal',2e9],['small','portal',5]])sql.prepare("INSERT INTO records(id,grp,kind,ref,dept,title,date,amount,source,archive,origin) VALUES(?,'o','go','r','d','t','2026-01-01',?,'https://cms.tn.gov.in/x.pdf','a',?)").run(id,a,o)});
 assert.deepEqual(s.sql.prepare('SELECT record_id r,prio p FROM verify_queue ORDER BY 1').all().map(x=>({...x})),[{r:'big',p:1},{r:'i1',p:3}]);assert.equal(s.rec('i1').link_key,f.linkKey('https://cms.tn.gov.in/x.pdf'))}

// Queue. New third-party records and large official amounts are queued by themselves, ordinary official ones are not.
const due=s=>s.sql.exec("UPDATE verify_queue SET due='2000-01-01'"),q=(s,id)=>s.one('SELECT * FROM verify_queue WHERE record_id=?',id),many=n=>Array.from({length:n},(_,i)=>third({id:'t'+i,ref:'G.O.(Ms) No.'+(i+1),title:'Subject number '+i+' about library building '+i,source:'https://cms.tn.gov.in/t'+i+'.pdf'}));
{const s=site();await store(s,order(),order({id:'x2',ref:'G.O.(Ms) No.2',amount:2e9,title:'Loan for metro rail'}));assert.equal(s.one('SELECT count(*) c FROM verify_queue').c,1);assert.equal(q(s,'x2').prio,1);
 const w=await f.enqueueVerify(s.env,[{id:'x2',prio:0}]);assert.ok(w>0);assert.equal(await f.enqueueVerify(s.env,[{id:'x2',prio:2}]),0);assert.equal(q(s,'x2').prio,0)}
// Importance decides; two runners share the work without repeating it; a claim that was abandoned is taken up again.
{const s=site();await store(s,...many(6));s.sql.exec("UPDATE verify_queue SET prio=0 WHERE record_id='t5';UPDATE verify_queue SET prio=1 WHERE record_id='t4'");due(s);asked=[];await f.runVerify(s.env,2);assert.deepEqual(asked.map(x=>x[0].match(/t\d/)[0]).sort(),['t4','t5']);assert.ok(asked.every(x=>x[1]==='HEAD'));
 asked=[];const both=await Promise.all([f.runVerify(s.env,3),f.runVerify(s.env,3)]);assert.equal(new Set(asked.map(x=>x[0])).size,asked.length);assert.ok(both[0].checked+both[1].checked<=4);await f.runVerify(s.env,20);assert.equal(s.one('SELECT count(*) c FROM verify_queue WHERE checked_at IS NULL').c,0);
 due(s);s.sql.exec("UPDATE verify_queue SET claimed_until='2999'");assert.equal((await f.runVerify(s.env,20)).checked,0);s.sql.exec("UPDATE verify_queue SET claimed_until='2001'");assert.equal((await f.runVerify(s.env,20)).checked,6)}
// The official document opens: that is noted, but it verifies nothing. The next check is further away each time. Nothing due costs nothing.
{const s=site();await store(s,third({source:pdf}));const r=await f.runVerify(s.env,20);assert.equal(r.checked,1);assert.equal(r.changed,0);assert.equal(s.rec('open-1').vstate,null);const days=()=>(Date.parse(q(s,'open-1').due)-Date.now())/864e5;assert.ok(days()>29);
 assert.equal((await f.runVerify(s.env,20)).writes,0);due(s);s.sql.prepare('UPDATE verify_queue SET checked_at=?').run(new Date(Date.now()-50*864e5).toISOString());const again=await f.runVerify(s.env,20);assert.ok(days()>95);assert.equal(again.changed,0)}
// Failures: tried again with growing gaps, never a conflict, "unavailable" only after several tries, and back once the document opens.
for(const bad of [()=>new Response('',{status:403}),()=>new Response('',{status:404}),()=>{throw Error('timeout')},()=>new Response('page',{headers:{'content-type':'text/html'}})]){const s=site(),good=answer;await store(s,third({source:pdf}),order({id:'off',ref:'G.O.(Ms) No.2',title:'Loan for metro rail',amount:2e9}));answer=bad;let last=0;
 for(let i=0;i<4;i++){due(s);await f.runVerify(s.env,20);const gap=Date.parse(q(s,'open-1').due)-Date.now();assert.ok(gap>last*1.5);last=gap;assert.equal(s.rec('open-1').vstate,i<3?null:'unavailable')}
 assert.equal(q(s,'open-1').checked_at,null);let gone=false;try{gone=bad().status===404}catch{}assert.equal(status(s.rec('off')),gone?'unavailable':'listed','an official fact is not doubted because its site is slow');
 answer=good;due(s);await f.runVerify(s.env,20);assert.equal(s.rec('open-1').vstate,null);assert.equal(s.rec('off').vstate,null)}
// A struggling site is left alone after two failures; the others are not counted as tried.
{const s=site(),good=answer;await store(s,...many(12));answer=()=>new Response('',{status:503});asked=[];await f.runVerify(s.env,20);assert.ok(asked.length<=5);assert.ok(s.one('SELECT count(*) c FROM verify_queue WHERE tries=0').c>=7);answer=good}
// Without an official link and without a match it stays pending. A later official match in the table is linked by the queue itself.
{const s=site();await store(s,third({title:'Completely different wording here'}));asked=[];await f.runVerify(s.env,20);assert.equal(asked.length,0);assert.equal(status(s.rec('open-1')),'pending');await store(s,order());assert.equal(s.count(),2);
 s.sql.prepare("UPDATE records SET title=?,date='2026-04-04' WHERE id='open-1'").run(title);due(s);const r=await f.runVerify(s.env,20);assert.equal(r.changed,1);assert.equal(s.count(),1);assert.equal(s.rec('open-1').same_as,'go-agri-e-12-2026');assert.equal(s.rec('go-agri-e-12-2026').vstate,'conflict');due(s);await f.runVerify(s.env,20);assert.equal(s.rec('go-agri-e-12-2026').date,'2026-03-04')}
// The queue is read through its index.
{const s=site(),plan=s.sql.prepare("EXPLAIN QUERY PLAN SELECT record_id,prio,due FROM verify_queue WHERE prio=1 AND due<='x' AND (claimed_until IS NULL OR claimed_until<'x') ORDER BY due LIMIT 5").all().map(x=>x.detail).join();assert.match(plan,/verify_queue_due \(prio=\? AND due<\?\)/);assert.ok(!/TEMP B-TREE/.test(plan));assert.match(s.sql.prepare("EXPLAIN QUERY PLAN SELECT r.id FROM json_each('[]') j CROSS JOIN records r ON r.link_key=j.value").all().map(x=>x.detail).join(),/records_link_key/)}
// The list of documents to compare. A record checked on the day it arrived leaves the list, comes back when its facts change, and a repeated file writes nothing.
{const s=site(),day=f.todayIST(),now=new Date().toISOString(),ids=async most=>Array.from(await f.documentsToCheck(s.env,most),r=>r.id),good=r=>({id:r.id,rev:f.shape(r).rev,on:day,s:'official',f:{ref:'ok',date:'ok',amount:'none',subject:'ok'},m:'text',financial:{status:'not_found'}});
 await store(s,...many(8).map((r,i)=>({...r,id:'c'+i,origin:'portal'})));s.sql.prepare('UPDATE records SET changed_at=?').run(now);assert.equal((await ids()).length,8);assert.equal((await ids(3)).length,3);
 const rows=[0,1,2,3,4].map(i=>good(s.rec('c'+i)));assert.equal(await f.storeChecks(s.env,rows),5);assert.deepEqual((await ids()).sort(),['c5','c6','c7']);assert.equal((await ids(3)).length,3,'finished records do not crowd out the others');
 assert.equal(await f.storeChecks(s.env,rows),0);assert.equal(await f.storeChecks(s.env,[{...rows[0],id:'nobody'}]),0);
 s.sql.prepare("UPDATE records SET date='2020-01-01',changed_at=? WHERE id='c1'").run(new Date(Date.now()+1000).toISOString());assert.ok((await ids()).includes('c1'),'changed later on the same day');
 // Changed between the comparison and the storing: the comparison is of the old version, so the record stays on the list.
 s.sql.exec("UPDATE records SET date='2020-02-02' WHERE id='c5'");await f.storeChecks(s.env,[{...good(s.rec('c5')),rev:'old'}]);assert.ok((await ids()).includes('c5'))}
// Eligibility must inspect the PDF path, including URLs with query strings or fragments.
{const s=site();await store(s,...many(8).map((r,i)=>({...r,id:'pdf-path-'+i,origin:'portal'})));
 const urls=['https://cms.tn.gov.in/a.pdf','https://cms.tn.gov.in/b.PDF?download=1','https://cms.tn.gov.in/c.pdf#page=2','https://cms.tn.gov.in/d.pdf?x=1#page=2','https://cms.tn.gov.in/list?name=not-a.pdf','https://cms.tn.gov.in/e.pdf.js?download=1','http://cms.tn.gov.in/f.pdf?download=1','https://outside.example/g.pdf?download=1'];
 urls.forEach((url,i)=>s.sql.prepare('UPDATE records SET source=? WHERE id=?').run(url,'pdf-path-'+i));
 assert.deepEqual(Array.from(await f.documentsToCheck(s.env),r=>r.id).sort(),['pdf-path-0','pdf-path-1','pdf-path-2','pdf-path-3'],'only official HTTPS PDF paths are queued');}
// The document itself: one on the list, whole or in part, passed on as it comes; the answers tell the reader whether to go on.
{const s=site(),before=answer,file='go-"x%"-1',get=(id,range,method='GET')=>f.recordRoutes(new Request('https://site.test/',{method,headers:range?{range}:{}}),s.env,new URL('https://site.test/api/priority/'+encodeURIComponent(id)+'.pdf'));
 await store(s,order({id:file}),order({id:'go-2',ref:'G.O.(Ms) No.2',title:'Loan for metro rail',source:pdf.replace('_12_','_2_')}));s.sql.prepare("INSERT INTO source_cache VALUES('to_check',?,'x')").run(JSON.stringify({results:[{id:file,ref:'go-2'}]}));asked=[];
 assert.equal((await get('go-2')).status,404);assert.equal((await get('go-"x')).status,404);assert.deepEqual(asked,[],'a document that is not on the list is never asked for');
 answer=()=>new Response('%PDF-1.4',{headers:{'content-type':'application/pdf','content-length':'8'}});let r=await get(file);assert.equal(r.status,200);assert.equal(r.headers.get('x-source-size'),'8');assert.equal(await r.text(),'%PDF-1.4');assert.equal(asked.at(-1)[2],undefined);
 answer=()=>new Response('%PDF',{status:206,headers:{'content-type':'application/pdf','content-length':'4','content-range':'bytes 0-3/90000000'}});r=await get(file,'bytes=0-3');assert.equal(r.status,206);assert.equal(r.headers.get('x-source-size'),'90000000');assert.equal(asked.at(-1)[2],'bytes=0-3');
 for(const x of ['bytes=0-','bytes=-5','bytes=0-1,5-6','bytes=9-3','bytes=0-99999999','x']){await get(file,x);assert.equal(asked.at(-1)[2],undefined,x)}
 answer=()=>new Response('x',{headers:{'content-type':'application/pdf','content-length':'20000000'}});assert.equal((await get(file)).status,413);assert.equal((await get(file,'bytes=0-9')).status,413,'a server without ranges');assert.equal((await get(file,null,'HEAD')).headers.get('x-source-size'),'20000000');
 for(const [a,b] of [[404,404],[410,404],[403,503],[429,503],[503,503],[500,502],[522,502]]){answer=()=>new Response('',{status:a});assert.equal((await get(file)).status,b,'source '+a)}
 answer=()=>{throw Error('timeout')};assert.equal((await get(file)).status,504);answer=before}
console.log('Verification checks passed');
