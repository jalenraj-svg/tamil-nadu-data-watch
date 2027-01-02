// The automatic refresh: how often, what an outage, a partial answer, a duplicate or a failed write does, and the month's budget.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {server,shared} from '../scripts/assemble.mjs';
const w=await import('data:text/javascript;base64,'+Buffer.from('const PAGE="";\n'+shared()+server()+'\nexport {runQueue,JOBS,soon,backoff,paceOf,budgetState,BUDGET,meteredDb,saveUsage,usageTally,freshness,dayDigest,preparePlace,seedJobs,todayIST,monthIST};').toString('base64'));
let failWrites=false;
const open=()=>{const db=new DatabaseSync(':memory:');for(const f of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(fs.readFileSync('drizzle/'+f,'utf8'));
  const stmt=(q,a=[])=>({bind:(...x)=>stmt(q,x),async run(){if(failWrites&&/tender_watch/.test(q)&&/INSERT/.test(q))throw Error('D1_ERROR: database is busy');const s=db.prepare(q);if(/^\s*(SELECT|WITH)/i.test(q)){const results=s.all(...a);return {results,meta:{rows_written:0,rows_read:results.length}}}const n=Number(s.run(...a).changes);return {results:[],meta:{rows_written:n,rows_read:0}}},all(){return this.run()},async first(){return (await this.run()).results[0]??null}});
  return {db,env:{DB:{prepare:q=>stmt(q),batch:async l=>{const o=[];for(const s of l)o.push(await s.run());return o}}}}};
const HOUR=3600000,day=n=>new Date(Date.now()+19800000+n*86400000).toISOString().slice(0,10),T=(n,x={})=>({tender_id:'2027_T_'+n,title:'Work '+n,organisation:'Highways',status:'live',published_at:day(-1)+'T10:00:00',closing_at:day(5)+'T15:00:00',corrigendum_count:0,value_inr:100000,...x});
let asked=[],route;globalThis.fetch=async(u,o)=>{const x=new URL(u);asked.push(x);return route(x,o)};
const get=(x,q,...a)=>{const r=x.db.prepare(q).get(...a);return r&&{...r}},job=(x,name,kind,part,more={})=>x.db.prepare("INSERT OR REPLACE INTO jobs(name,kind,part,label,year,prio,due,tries,stored,listed,done_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)").run(name,kind,part,more.label||null,more.year??null,more.prio??0,'2000',more.tries||0,more.stored??null,more.listed??null,more.done??null);
const plan=x=>x.db.exec("DELETE FROM source_cache WHERE name='writes'");

{ // How often.
  const within=(t,h)=>{const d=Date.parse(t)-Date.now();return d>0&&d<=h*HOUR+1000};
  for(const [k,h] of [['go',3],['newest',2],['soonest',2],['cancelled',2],['awards',6],['awarded',6],['ordinary',6],['extraordinary',6]]){assert.ok(within(w.soon(k),h),k);assert.ok(within(w.soon(k,2),2*h),k+' at half pace')}
  assert.ok(Date.parse(w.backoff(3))-Date.now()>23*60000);assert.ok(Date.parse(w.backoff(20,3*HOUR))-Date.now()<=3*HOUR,'a list asked often is back soon after a long outage');
  assert.equal(w.paceOf({kind:'go',year:2015}),86400000,'old lists still wait up to a day');
}
{ // New tenders: only until a page holds nothing new. The same answer again writes nothing.
  const x=open(),all=Array.from({length:230},(_,i)=>T(i));route=u=>{const o=+u.searchParams.get('offset'),l=+u.searchParams.get('limit');return Response.json({count:230,results:all.slice(o,o+l)})};
  job(x,'newest:tenders','newest','tenders');for(let i=0;i<4;i++)await w.runQueue(x.env);
  assert.equal(get(x,'SELECT count(*) c FROM tender_watch').c,230);const j=get(x,"SELECT * FROM jobs WHERE name='newest:tenders'");assert.equal(j.error,null);assert.equal(JSON.parse(j.note).last,230);assert.ok(j.due>new Date(Date.now()+HOUR).toISOString());
  assert.ok(get(x,"SELECT 1 FROM source_cache WHERE name='tenders'"),'the copy behind the home page is renewed without a deployment');
  x.db.exec("UPDATE jobs SET due='2000'");plan(x);asked=[];all.unshift(T('new'),T('new'));await w.runQueue(x.env);assert.equal(get(x,'SELECT count(*) c FROM tender_watch').c,231,'one row for a tender listed twice');assert.ok(asked.length>=1);
  const before=JSON.stringify(x.db.prepare('SELECT * FROM tender_watch ORDER BY 1').all());x.db.exec("UPDATE jobs SET due='2000'");plan(x);asked=[];await w.runQueue(x.env);assert.equal(JSON.stringify(x.db.prepare('SELECT * FROM tender_watch ORDER BY 1').all()),before);assert.equal(asked.filter(u=>u.searchParams.get('limit')==='100').length,1,'nothing new: one page is enough');
  // Outage, nonsense, an empty answer and a failed write all keep what is stored, and say so.
  for(const [name,r] of [['timeout',()=>{throw Error('The operation was aborted due to timeout')}],['502',()=>new Response('bad gateway',{status:502})],['not a list',()=>Response.json({detail:'x'})],['empty',()=>Response.json({count:0,results:[]})],['cut off',()=>new Response('{"count":231,"results":[{"tend',{status:200})]]){
    x.db.exec("UPDATE jobs SET due='2000',tries=0,error=NULL");plan(x);route=r;await w.runQueue(x.env);const j=get(x,'SELECT * FROM jobs');assert.ok(j.error,name);assert.ok(j.due>new Date().toISOString()&&j.due<=new Date(Date.now()+2*HOUR+1000).toISOString(),name+': tried again later, within the usual pace');assert.equal(JSON.stringify(x.db.prepare('SELECT * FROM tender_watch ORDER BY 1').all()),before,name+' changes nothing')}
  route=()=>Response.json({count:1,results:[T('late')]});failWrites=true;x.db.exec("UPDATE jobs SET due='2000',tries=0,error=NULL");plan(x);await w.runQueue(x.env);failWrites=false;assert.match(get(x,'SELECT error FROM jobs').error,/busy/);
  x.db.exec("UPDATE jobs SET due='2000'");plan(x);await w.runQueue(x.env);assert.equal(get(x,'SELECT error FROM jobs').error,null,'the next run makes it good');assert.equal(get(x,"SELECT count(*) c FROM tender_watch WHERE tender_id='2027_T_late'").c,1);
}
{ // A dead archive: after two failures it rests, the other servers go on, and prepared copies do not press it.
  const x=open();route=u=>{if(/reclaim/.test(u.hostname))throw Error('The operation was aborted due to timeout');return new Response('No Data Found for current Year')};
  for(let i=0;i<8;i++)job(x,'watch:'+i,'watch',String(i));for(let i=1;i<9;i++)job(x,'go:'+i+':'+day(0).slice(0,4),'go',String(i),{year:+day(0).slice(0,4)});
  asked=[];for(let i=0;i<5;i++)await w.runQueue(x.env);const archive=asked.filter(u=>/reclaim/.test(u.hostname)).length,portal=asked.filter(u=>/tn\.gov\.in/.test(u.hostname)).length;
  assert.equal(archive,2,'two unanswered requests, then a rest');assert.equal(portal,8,'every other list was still read');asked=[];assert.equal(await w.preparePlace(x.env,0),null);assert.equal(asked.length,0);
}
{ // At most so many requests a minute to one server.
  const x=open();route=()=>new Response('No Data Found for current Year');for(let i=1;i<20;i++)job(x,'go:'+i+':'+day(0).slice(0,4),'go',String(i),{year:+day(0).slice(0,4)});asked=[];await w.runQueue(x.env);assert.equal(asked.length,4);
}
{ // A tender missing from an unbroken page was extended or cancelled: found within the two hours, once.
  const x=open(),at=h=>day(1)+'T'+h+':00:00',l=['10','11','12','13','14'].map((h,i)=>T('p'+i,{closing_at:at(h)}));let page=l;const detail={};
  route=u=>{const id=/\/tenders\/(2027[^/]+)$/.exec(u.pathname)?.[1];return id?(detail[id]?Response.json(detail[id]):new Response('',{status:404})):Response.json({count:page.length,results:page})};
  const run=async()=>{const j=get(x,"SELECT * FROM jobs WHERE name='watch:0'")||{part:'0',note:null};return w.JOBS.watch(x.env,j)};
  await run();page=[l[0],l[4]];detail['2027_T_p1']={...l[1],closing_at:day(9)+'T15:00:00',corrigendum_count:1};detail['2027_T_p2']={...l[2],status:'cancelled',cancelled_at:day(0)+'T09:00:00'};detail['2027_T_p3']={...l[3],status:'closed'};
  asked=[];const r=await run();assert.equal(asked.length,4);
  const row=n=>get(x,'SELECT closing_at c,first_closing_at f,changed_at IS NOT NULL ch,outcome o FROM tender_watch WHERE tender_id=?','2027_T_'+n);
  assert.deepEqual(row('p1'),{c:day(9)+'T15:00:00',f:at('11'),ch:1,o:null},'the first closing date is kept');assert.equal(row('p2').o,'cancelled');assert.deepEqual([row('p3').o,row('p3').c],[null,at('13')],'nothing is guessed');
  asked=[];await w.JOBS.watch(x.env,{part:'0',note:JSON.stringify(r.note)});assert.equal(asked.length,1,'not asked again the same day');
  page=[l[4],l[0]];asked=[];await run();assert.equal(asked.length,1,'an answer out of order proves nothing');assert.equal(get(x,'SELECT count(*) c FROM tender_watch').c,5,'nothing is deleted');
}
{ // The month's budget: half of what the plan includes. The levels are 50, 75 and 90 per cent of it.
  const now=Date.parse('2027-01-20T06:00:00Z'),u=(k,share)=>({month:'2027-01',from:'2026-12-31T18:30:00Z',requests:0,read:0,written:0,[k]:w.BUDGET[k]*share});
  const at=(share,t=now)=>w.budgetState(u('read',share),0,t).level;const end=Date.parse('2027-01-31T17:00:00Z');assert.deepEqual([at(.1),at(.5,end),at(.76,end),at(.91,end)],[0,1,2,3]);assert.equal(at(.49),2,'on course for 78 per cent');
  assert.equal(at(.05,Date.parse('2027-01-01T06:00:00Z')),0,'one busy morning is no forecast');assert.equal(w.budgetState({...u('read',.95),month:'2026-12'},0,now).level,0,'a new month starts at nothing');assert.equal(w.budgetState(null,2.4e9,now).level,3,'storage counts too');
  const x=open();route=()=>new Response('No Data Found for current Year');const y=+day(0).slice(0,4);job(x,'go:1:'+y,'go','1',{year:y});job(x,'go:2:2015','go','2',{year:2015,prio:1});
  x.db.prepare("INSERT INTO source_cache VALUES('usage',?,'x')").run(JSON.stringify({month:w.monthIST(),from:new Date(Date.now()-60000).toISOString(),requests:0,read:w.BUDGET.read*.8,written:0}));
  assert.deepEqual(await w.runQueue(x.env),['go:1:'+y],'old lists wait, the current ones go on');const s=JSON.parse(get(x,"SELECT body b FROM source_cache WHERE name='writes'").b);assert.deepEqual([s.level,s.alert.level],[2,2]);
}
{ // Rows are counted on the way, and saved once for many visits. A failed save loses nothing.
  const x=open(),db=w.meteredDb(x.env.DB);assert.equal(w.meteredDb(db),db);Object.assign(w.usageTally,{requests:3,read:0,written:0});
  await db.prepare("INSERT INTO daily(day) VALUES('a')").run();assert.equal((await db.prepare('SELECT day FROM daily').first()).day,'a');assert.equal(await db.prepare('SELECT day FROM daily').first('day'),'a');await db.batch([db.prepare('SELECT * FROM daily WHERE day=?').bind('a')]);assert.equal(await db.prepare("SELECT 1 FROM daily WHERE day='z'").first(),null);
  assert.deepEqual([w.usageTally.read,w.usageTally.written],[3,1]);await w.saveUsage({DB:{prepare(){throw Error('down')}}},0);assert.equal(w.usageTally.requests,3);
  await w.saveUsage(x.env,0);w.usageTally.requests=2;await w.saveUsage(x.env,0);const u=JSON.parse(get(x,"SELECT body b FROM source_cache WHERE name='usage'").b);assert.deepEqual([u.month,u.requests,u.read,u.written],[w.monthIST(),5,3,1]);
}
{ // What the site says about it.
  const x=open(),y=+day(0).slice(0,4),now=new Date().toISOString();job(x,'go:1:'+y,'go','1',{year:y,done:now});job(x,'go:2:'+y,'go','2',{year:y,done:new Date(Date.now()-20*HOUR).toISOString()});job(x,'newest:tenders','newest','tenders',{done:now});job(x,'awards:recent','awards','recent');
  const f=await w.freshness(x.env),s=Object.fromEntries(f.sources.map(s=>[s.key,s.state]));assert.deepEqual(s,{orders:'delayed',tenders:'ok',awards:'waiting'});assert.equal(f.sources[0].checked,now);assert.equal(f.sources[0].every,3);
}
{ // The day's digest: the last 24 hours only, and small.
  const x=open(),now=new Date().toISOString(),old=new Date(Date.now()-3*86400000).toISOString(),r=(id,at,what)=>({id,title:'T '.repeat(200),ref:'G.O. 1',department:'Public',date:day(0),at,what});
  x.db.prepare("INSERT INTO source_cache VALUES('changes',?,'x')").run(JSON.stringify({results:[...Array.from({length:40},(_,i)=>r('n'+i,now,'new')),r('o',now,'older'),r('gone',old,'new')]}));
  x.db.prepare("INSERT INTO tender_watch(tender_id,title,published_at,closing_at,first_closing_at,changed_at) VALUES('a','A',?,'2999','2999',?),('b','B','2020-01-01T10:00:00','2999','2999',NULL),('c','C','2999-01-01T10:00:00','2999','2999',NULL)").run(new Date(Date.now()+19800000-HOUR).toISOString().slice(0,19),now);
  const d=await w.dayDigest(x.env);assert.deepEqual([d.records.new,d.records.older_found,d.records.list.length],[40,1,15]);assert.deepEqual(d.tenders,{published:1,deadline_changed:1,cancelled:0});assert.equal(d.waiting,null);assert.ok(JSON.stringify(d).length<8000);
}
console.log('Refresh checks passed');
