// Records compared with the text of their own documents: what counts as verified, what never does, and how results reach the database.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import {server,shared} from '../scripts/assemble.mjs';
import os from 'node:os';
import {checkDocument,datesIn,rules,main,madeOn} from '../scripts/check-documents.mjs';
const t=rules(),page=(text,n=1,method='text')=>({page:n,method,text}),title='Improvement of 125 road works in Town Panchayats at a cost of Rs.200 Crore',rec=(x={})=>({id:'a',ref:'G.O.(Ms).No.656',title,date:'2026-12-14',amount:2e9,recordType:'go',...x});
const doc=(no='G.O.(Ms) No.656',date='14.12.2026',sum='Rs.200 Crore')=>'ABSTRACT\nImprovement of 125 road works in Town Panchayats at a cost of '+sum+' as in G.O.(D) No.99, dated 01.01.2020\nWater Supply Department\n'+no+' Dated: '+date+'\nRead:\n1. G.O.(Ms) No.700, dated 02.02.2026',check=(r,...p)=>checkDocument(r,p,t);
assert.equal(check(rec(),page(doc())).s,'official');
// A document that opens but does not name the facts verifies nothing.
assert.equal(check(rec(),page('Annexure. List of works.')).s,'unread');assert.equal(check(rec()).s,'unread');assert.equal(check(rec(),{page:1,method:'failed',text:''}).s,'unread');
// One missing fact keeps it from being verified; orders that are only cited do not count as the document's own number.
assert.deepEqual({...check(rec(),page(doc(undefined,undefined,'Rs.20 Crore'))).f},{ref:'ok',date:'ok',amount:'missing',subject:'ok'});assert.equal(check(rec(),page(doc(undefined,undefined,'Rs.20 Crore'))).s,'partial');
assert.notEqual(check(rec({ref:'G.O.(Ms) No.700'}),page(doc())).f.ref,'ok');assert.equal(check(rec({title:'Appointment of teachers in hostels for students',amount:null}),page(doc())).s,'partial');
// Another series, number or date is a difference. From a scan it needs two pages that agree.
let d=check(rec(),page(doc('G.O.(D) No.656')));assert.equal(d.s,'conflict');assert.equal(d.docRef,'G.O.(D) No.656');
d=check(rec(),page(doc('G.0.(D) No.656'),1,'ocr'));assert.equal(d.s,'partial');assert.equal(d.f.ref,'missing');assert.equal(check(rec(),page(doc('G.0.(D) No.656'),1,'ocr'),page('G.O (D) No.656 Dated 14.12.2026',3,'ocr')).s,'conflict');
d=check(rec(),page(doc(undefined,'15.12.2026')));assert.equal(d.f.date,'differs');assert.equal(d.docDate,'2026-12-15');
// As recognised in real orders. An unreadable series confirms the date only; "(20)" can only be 2D; a date set beside the number may come out above it.
{const scan=(h,x={})=>check(rec(x),page('ABSTRACT\n'+title+'\nENERGY DEPARTMENT\n'+h+'\nRead:\n1. Letter dated 02.02.2026',1,'ocr'));
 d=scan('.0. (145). No.656 Dated: 14.12.2026');assert.equal(d.s,'partial');assert.deepEqual({...d.f},{ref:'missing',date:'ok',amount:'ok',subject:'ok'});assert.equal(scan('.0. (145). No.656 Dated: 15.12.2026').s,'unread');assert.equal(scan('.0. (145). No.655 Dated: 14.12.2026').s,'unread');
 assert.equal(scan('0.0.(20) No.656 Dated: 14.12.2026',{ref:'G.O.(2D)No.656'}).s,'official');assert.equal(scan('G.O. (30) No.656 Dated:14.12.2026',{ref:'G.O.(2D)No.656'}).f.ref,'missing');
 const above=(a,b='')=>check(rec(),page('ABSTRACT\n'+title+'\n'+a+'\nRead:\n\nG.0.(Ms)No. 656\n\n4. The Minutes, dated 27.01.2025.'+b,1,'ocr'));assert.equal(above('Dated: 14.12.2026').s,'official');assert.equal(above('Dated: 13.12.2026').f.date,'missing');assert.equal(above('Dated: 14.12.2026\nDated: 13.12.2026').f.date,'missing')}
// Tamil orders, letters, the Gazette, and records without an amount.
assert.equal(check(rec({ref:'அரசாணை (நிலை) எண்.10',date:'2023-01-23',title:'நகராட்சி நிர்வாகம் பணியிடங்களை தோற்றுவித்தல்',amount:null}),page('சுருக்கம்\nநகராட்சி நிர்வாகம் – பணியிடங்களை தோற்றுவித்தல் – ஆணை\nஅரசாணை (நிலை) எண்.10   நாள் 23.01.2023\nபடிக்க')).s,'official');
assert.equal(check(rec({ref:'Letter No.11465/ME2/2022-13',recordType:'letter',title:'Standard Operating Procedures for desludging septic tanks',amount:null}),page('Letter No.11465/ME2/2022-13, dated 14.12.2026\nStandard Operating Procedures for desludging of septic tanks')).s,'official');
assert.equal(check(rec({edition:'extraordinary',issueNumber:538,date:'2026-12-22',title:'Declaration of districts affected by drought',amount:null}),page('No. 538] CHENNAI, TUESDAY, DECEMBER 22, 2026\nDeclaration of districts as affected by drought')).s,'official');
assert.deepEqual(datesIn('31.02.2026 and 22nd December 2026').map(x=>x.v),['2026-12-22']);
// The saved text of a real order whose list entry has the wrong series.
{const s=JSON.parse(fs.readFileSync('data/documents/go-maws-e-696-2026.json','utf8'));d=check({id:s.id,ref:s.ref,date:s.date,title:'Town Panchayats NABARD Scheme Improvement and Strengthening of 125 road Works in 125 Town Panchayats of 28 Districts',amount:2e9,recordType:'go'},...s.text.slice(0,3));assert.equal(d.s,'conflict');assert.equal(d.docRef,'G.O.(D) No.656');assert.deepEqual({...d.f},{ref:'differs',date:'ok',amount:'ok',subject:'ok'})}
// A night: a saved text needs no download, a silent source is asked twice, the limit counts all runs of the day, and refusals end the run.
{const s=JSON.parse(fs.readFileSync('data/documents/go-maws-e-696-2026.json','utf8')),dir=fs.mkdtempSync(os.tmpdir()+'/night-'),real=globalThis.fetch,log=console.log,day=new Date(Date.now()+19800000).toISOString().slice(0,10),file=dir+'/'+day.slice(0,7)+'.json',known={id:s.id,rev:s.rev,source:s.source,ref:s.ref,title,date:s.date,amount:2e9,recordType:'go'},far=n=>({...known,id:'far'+n,rev:'1',source:'x'}),rows=()=>JSON.parse(fs.readFileSync(file,'utf8'));let asked=[],status=502,given=[known,far(1),far(2)];
 globalThis.fetch=async url=>{if(/to-check$/.test(url))return Response.json({results:given});asked.push(url);return new Response('',{status})};console.log=()=>{};
 try{const run=most=>main(most,1,{pause:0,readers:1,dir});await run(2);assert.deepEqual(rows().map(x=>x.id+x.s),[s.id+'conflict','far1unread']);assert.equal(asked.length,2);assert.equal(madeOn(rows(),day),1);
  asked=[];await run(2);assert.equal(asked.length,0,'the day is full');await run(3);assert.equal(asked.length,2);assert.equal(rows().length,3);await run(600);assert.equal(asked.length,2,'nothing is left');
  asked=[];status=503;given=[3,4,5,6,7].map(far);await run(600);assert.equal(asked.length,2,'refused twice');assert.ok(!rows().some(x=>x.id==='far5'))}finally{globalThis.fetch=real;console.log=log;fs.rmSync(dir,{recursive:true,force:true})}}
// The database side, with the real SQL.
const db=new DatabaseSync(':memory:');for(const f of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(fs.readFileSync('drizzle/'+f,'utf8'));
const stmt=(q,a=[])=>({bind:(...x)=>stmt(q,x),async run(){const n=()=>db.prepare('SELECT total_changes() c').get().c,b=n(),read=/^\s*(SELECT|WITH|EXPLAIN)/i.test(q),s=db.prepare(q),results=read?s.all(...a):(s.run(...a),[]);return {results,meta:{rows_written:n()-b}}},all(){return this.run()},async first(){return (await this.run()).results[0]??null}});
let file='[]';const env={DB:{prepare:q=>stmt(q),batch:async l=>{const o=[];for(const s of l)o.push(await s.run());return o}},ASSETS:{fetch:async()=>new Response(file)}};
const c=vm.createContext({URL,URLSearchParams,Response,Request,TextEncoder,crypto,console,setTimeout,clearTimeout,AbortSignal,atob,btoa});
vm.runInContext('const PAGE="";'+(shared()+server()).replace(/export default/,'globalThis.worker=')+';globalThis.t={JOBS,getRecord,documentsToCheck,todayIST,readCache,nextDay}',c);const w=c.t,today=w.todayIST();
const add=(id,x={})=>{const r={ref:'G.O.(Ms).No.656',title,date:'2026-12-14',amount:2e9,kind:'go',origin:'portal',source:'https://cms.tn.gov.in/a/'+id+'.pdf',...x};db.prepare("INSERT INTO records(id,grp,kind,ref,dept,title,date,amount,source,archive,origin) VALUES(?,'o',?,?,'Finance',?,?,?,?,'a',?)").run(id,r.kind,r.ref,r.title,r.date,r.amount,r.source,r.origin)};
add('one');add('small',{amount:null,date:'2026-12-20'});add('page',{source:'https://www.tn.gov.in/list.php'});add('year',{date:'2025'});add('other',{source:'https://example.com/x.pdf'});
const list=async()=>JSON.parse(JSON.stringify(await w.documentsToCheck(env))),job=async j=>JSON.parse(JSON.stringify(await w.JOBS.checks(env,{part:today.slice(0,7),...j})));
let l=await list();assert.deepEqual(l.map(r=>r.id),['one','small']);const one=l[0];
assert.equal((await w.getRecord(env,'one')).verification.status,'listed');
const good={ref:'ok',date:'ok',amount:'ok',subject:'ok'},put=(...rows)=>{file=JSON.stringify(rows)};
put({id:'one',rev:one.rev,on:today,s:'official',f:good,m:'text'});let r=await job({});assert.equal(db.prepare("SELECT json_extract(extra,'$.check.s') s FROM records WHERE id='one'").get().s,'official');
const v=(await w.getRecord(env,'one')).verification;assert.equal(v.status,'official');assert.equal(v.facts.amount,'ok');assert.equal(v.checkedAt,today);assert.equal([...(await w.readCache(env,'to_check')).data.results].map(x=>x.id).join(),'small');
// The same file again costs nothing, and the same results in a changed file are not written again.
const note=JSON.stringify(r.note);assert.equal((await job({hash:r.hash,note})).same,true);file+=' ';const again=await job({hash:r.hash,note});assert.equal(again.writes,0);
// A changed amount makes the comparison void until the document is read again.
db.exec("UPDATE records SET amount=3e9,changed_at='"+today+"T09:00:00Z' WHERE id='one'");assert.equal((await w.getRecord(env,'one')).verification.status,'listed');assert.ok((await list()).some(x=>x.id==='one'));db.exec("UPDATE records SET amount=2e9 WHERE id='one'");
// Unreadable: not a conflict, tried again later, with growing gaps.
put({id:'small',rev:'x',on:today,s:'unread',why:'HTTP 503'});await job({hash:'z'});let k=JSON.parse(db.prepare("SELECT extra FROM records WHERE id='small'").get().extra).check;assert.equal(k.tries,1);assert.equal(k.next,w.nextDay(today,3));assert.equal((await w.getRecord(env,'small')).verification.status,'listed');assert.ok(!(await list()).some(x=>x.id==='small'));
db.exec("UPDATE records SET extra=json_set(extra,'$.check.next','2020-01-01','$.check.on','2020-01-01') WHERE id='small'");assert.ok((await list()).some(x=>x.id==='small'));await job({hash:'y'});k=JSON.parse(db.prepare("SELECT extra FROM records WHERE id='small'").get().extra).check;assert.equal(k.tries,2);assert.equal(k.next,w.nextDay(today,6));
// The list is wrong and a person has read the document: its number is shown, with the list's own beside it.
put({id:'one',rev:one.rev,on:today,s:'conflict',f:{...good,ref:'differs'},m:'ocr',docRef:'G.O.(D) No.656'});await job({hash:'q'});let g=await w.getRecord(env,'one');assert.equal(g.verification.status,'conflict');assert.equal(g.ref,'G.O.(Ms).No.656');
db.exec("UPDATE records SET extra=json_set(extra,'$.docRef','G.O.(D) No.656') WHERE id='one'");g=await w.getRecord(env,'one');assert.equal(g.verification.status,'official');assert.equal(g.ref,'G.O.(D) No.656');assert.equal(g.verification.listRef,'G.O.(Ms).No.656');assert.equal(db.prepare("SELECT ref FROM records WHERE id='one'").get().ref,'G.O.(Ms).No.656','the stored list entry stays as it is');
console.log('Document comparison checks passed');
