// The collection queue over simulated days: order, fair share, steady use, failures, cut-off runs, and what the coverage page is told.
// Row writes are counted the way D1 does (a row plus each index entry), with a tenth of the real limit.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {server,shared} from '../scripts/assemble.mjs';
const SCALE=+process.env.SCALE||10,LISTS=Math.round(476/SCALE),PAGES=Math.round(80/SCALE),source='const PAGE="";\n'+shared()+server().replace('WRITE_BUDGET=1000000','WRITE_BUDGET='+85000/SCALE).replace('DAY_STOP=1200000','DAY_STOP=97000').replace('INBOX_STEP=250','INBOX_STEP=60').replace('RUN_BYTES=3e6','RUN_BYTES=450000')+'\nexport {runQueue,buildCoverage,JOBS,takeNext,allowance}';
const load=(extra='')=>import('data:text/javascript;base64,'+Buffer.from(source+extra).toString('base64'));
const w=await load(),RealDate=Date,realFetch=globalThis.fetch;let clock=RealDate.parse('2026-12-28T23:50:00Z');
globalThis.Date=class extends RealDate{constructor(...a){a.length?super(...a):super(clock)}static now(){return clock}};
const cost=q=>/INTO records\(/.test(q)?7:/INTO (tender_watch|jobs)\b/.test(q)||/UPDATE jobs SET due/.test(q)?2:1;
const open=()=>{const db=new DatabaseSync(':memory:');for(const f of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(fs.readFileSync('drizzle/'+f,'utf8'));let total=0;
  const stmt=(q,a=[])=>({bind:(...x)=>stmt(q,x),async run(){const s=db.prepare(q);if(/^\s*(SELECT|WITH)/i.test(q))return {results:s.all(...a),meta:{rows_written:0}};const n=Number(s.run(...a).changes)*cost(q);total+=n;return {results:[],meta:{rows_written:n}}},all(){return this.run()},async first(){return (await this.run()).results[0]??null}});
  return {db,total:()=>total,env:{DB:{prepare:q=>stmt(q),batch:async l=>{const o=[];for(const s of l)o.push(await s.run());return o}}}}};
const job=(x,name,kind,part,year,prio,more={})=>x.db.prepare('INSERT INTO jobs(name,kind,part,label,year,prio,due,done_at,stored,listed,tries,error) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(name,kind,part,'D'+part,year,prio,'2026-12-01',more.done??null,more.stored??null,more.listed??null,more.tries??0,more.error??null);
const mind=x=>JSON.parse(x.db.prepare("SELECT body b FROM source_cache WHERE name='writes'").get()?.b||'{}'),one=(x,q,...a)=>x.db.prepare(q).get(...a);
const orders=(d,y,n)=>Array.from({length:n},(_,i)=>`<div class="row go-list"><b>${String(i%28+1).padStart(2,'0')}-0${i%9+1}-${y}</b><h4 class="event-name"><a href='https://cms.tn.gov.in/d${d}_${y}_${i}.pdf'>G.O.(Ms) No.${i+1}</a></h4><p class="event-detail">Scheme number ${i} of department ${d} for the year</p></div>`).join('');
let calls=[],portal=()=>true;
globalThis.fetch=async u=>{const x=new URL(u);calls.push(x.pathname);if(x.pathname==='/go.php'){const d=atob(x.searchParams.get('dep_id')),y=atob(x.searchParams.get('year'));if(!portal(d,y))throw Error('The operation was aborted due to timeout');return new Response(d==='empty'?"No Data Found for current Year. <a href='go.php?year="+x.searchParams.get('year')+"'>":orders(d,y,29))}
  const o=+x.searchParams.get('offset');return Response.json({count:8000,results:Array.from({length:100},(_,i)=>({tender_id:'T_'+(o+i),title:'Work',closing_at:'2027-02-01T10:00:00',published_at:'2026-12-01'}))})};
{ // The whole backfill from ten minutes before the reset, minute by minute.
  const x=open(),read=[],used=[];for(let i=0;i<LISTS;i++)job(x,'go:'+(i%40+1)+':'+(2025-Math.floor(i/40)),'go',String(i%40+1),2025-Math.floor(i/40),1);for(let i=0;i<PAGES;i++)job(x,'watch:'+(i+20),'watch',String(i+20),null,1);
  x.db.prepare("INSERT INTO source_cache VALUES('writes',?,'x')").run(JSON.stringify({day:'2026-12-28',n:90718/SCALE,paused:true}));
  let minute=0,most=0,first=null,before=x.total(),half=null;const left=()=>one(x,'SELECT count(*) c FROM jobs WHERE done_at IS NULL').c;
  for(;left()&&minute<4320;minute++,clock+=60000){const t=x.total(),r=await w.runQueue(x.env);read.push(...r);if(r.length&&first===null)first=minute;assert.ok(r.length<=6);if(minute>=10)used.push(x.total()-t);if(minute>=11)most=Math.max(most,mind(x).n);if(half===null&&minute>200){half=mind(x).by}}
  assert.ok(first>=10&&first<=11,'nothing before the reset, and work within a minute after it');assert.equal(left(),0);assert.ok(most<=85000/SCALE+300,'the nightly reserve stays free');
  const go=read.filter(n=>n.startsWith('go:')).map(n=>+n.split(':')[2]);assert.deepEqual(go,[...go].sort((a,b)=>b-a),'newest missing year first');assert.equal(new Set(go.map((y,i)=>read.filter(n=>n.startsWith('go:'))[i])).size,go.length,'each order list once');
  assert.ok(half.go>1.5*half.watch&&half.watch>0,'orders and tenders both move');
  const hours=[];for(let h=0;h<4;h++)hours.push(used.slice(60+h*60,120+h*60).reduce((a,b)=>a+b,0));if(SCALE===10)assert.ok(Math.min(...hours)>0&&Math.max(...hours)<85000/SCALE/8,'steady through the day '+hours);
  const total=x.total()-before,real=mind(x);if(process.env.SCALE)console.log({lists:LISTS,pages:PAGES,minutes:minute,days:minute/1440,writes:total,orders:one(x,'SELECT count(*) c FROM records').c,hours,real:real.by});
}
{ // A year with no orders yet sends the visitor to the same department's other year: that is an empty list, not a fault. Any other odd page still is one.
  const x=open(),was=globalThis.fetch,page=to=>'<b>Keyword</b><div class="event-card"><script>window.location.href = \''+to+'\'</script></div>',b=v=>btoa(String(v));let to;globalThis.fetch=async()=>new Response(page(to));
  const j={name:'go:24:2027',kind:'go',part:'24',label:'Public',year:2027,stored:0};
  to='go.php?dep_id='+b(24)+'&year='+b(2026);const r=await w.JOBS.go(x.env,j);assert.deepEqual([r.listed,r.stored],[0,0]);
  for(to of ['go.php?dep_id='+b(24)+'&year='+b(2027),'go.php?dep_id='+b(11)+'&year='+b(2026),'login.php','go.php?dep_id=%%&year='+b('x')])await assert.rejects(()=>w.JOBS.go(x.env,j),/empty or unreadable/,to);
  to='go.php?dep_id='+b(24)+'&year='+b(2026);await assert.rejects(()=>w.JOBS.go(x.env,{...j,stored:3}),/came back empty/,'a list that held orders never turns empty');globalThis.fetch=was;
}
{ // Fair share: what one side does not need goes to the other, and urgent lists are never held back by it.
  const g={kind:'go',prio:1},t={kind:'watch',prio:1},d={kind:'docs',prio:4},n={kind:'go',prio:0};
  assert.equal(w.takeNext([g,t],{go:300,watch:90}),t);assert.equal(w.takeNext([t,g],{go:300,watch:110}),g);assert.equal(w.takeNext([g,d],{go:9e9}),g);assert.equal(w.takeNext([n,t],{go:9e9}),n);
  const f={kind:'import',prio:2},f0={kind:'import',prio:0};assert.equal(w.takeNext([g,t,f],{go:300,import:190,watch:110}),f);assert.equal(w.takeNext([g,t,f],{go:300,import:210,watch:110}),g);assert.equal(w.takeNext([f0,g],{import:300}),g,'a file cannot jump the line by its priority');
  const night=RealDate.parse('2026-12-29T18:31:00Z'),b=85000/SCALE;assert.equal(w.allowance(RealDate.parse('2026-12-29T00:00:00Z')),b/10);assert.equal(w.allowance(night),b,'all of it is allowed before midnight in India, and no more');
}
{ // Imported files share the day with orders and tenders, stop with the backfill, and never touch the nightly reserve. Nothing runs above the day's last limit.
  const x=open();clock=RealDate.parse('2026-12-29T14:30:00Z');const kinds=[];for(let i=0;i<70;i++){job(x,'go:'+i+':2020','go',String(i),2020,1);job(x,'watch:'+i,'watch',String(i),null,1)}for(let i=0;i<8;i++)job(x,'import:'+i,'import',String(i),null,2);
  w.JOBS.import=async()=>({bytes:10,writes:200,listed:60,stored:60,due:'9999'});for(let i=0;i<3;i++,clock+=60000)kinds.push(...await w.runQueue(x.env));assert.deepEqual([...new Set(kinds.map(n=>n.split(':')[0]))].sort(),['go','import','watch']);
  const only=async n=>{x.db.exec("UPDATE jobs SET due='9999'");x.db.exec("UPDATE jobs SET due='2026-01-01',prio=0 WHERE name IN ('import:7','go:69:2020')");x.db.prepare("UPDATE source_cache SET body=? WHERE name='writes'").run(JSON.stringify({day:'2026-12-29',n}));clock+=60000;return w.runQueue(x.env)};
  assert.deepEqual(await only(85000/SCALE+1),['go:69:2020']);assert.deepEqual(await only(97001),[]);
}
{ // Ten thousand imported records (a tenth of it here, like the limit) in the real reader, beside the portal's lists. The portal is silent until 13:00 IST.
  const x=open(),day=t=>new RealDate(t).toISOString().slice(0,10),start=RealDate.parse('2027-01-04T23:50:00Z'),FILES=5,ROWS=1000/FILES;clock=start;const real=(await load('/*real*/')).JOBS.import;w.JOBS.import=real;
  x.env.ASSETS={fetch:async r=>{const n=+new URL(r.url).pathname.match(/(\d+)\.json$/)[1];return new Response(JSON.stringify(Array.from({length:ROWS},(_,i)=>({id:'go-dte-i'+n+'-'+i,grp:'o',kind:'go',ref:'G.O.(Ms) No.'+(n*ROWS+i+1),dept:'Industries',title:'Imported order number '+n+' '+i+' about looms',date:'2015-03-'+String(i%28+1).padStart(2,'0'),source:'https://dte.tn.gov.in/i'+n+'_'+i+'.pdf',archive:'https://dte.tn.gov.in/Govt_orders',origin:'dte'}))))}};
  for(let i=0;i<LISTS;i++)job(x,'go:'+(i%40+1)+':'+(2025-Math.floor(i/40)),'go',String(i%40+1),2025-Math.floor(i/40),1);for(let i=0;i<PAGES;i++)job(x,'watch:'+(i+20),'watch',String(i+20),null,1);for(let i=0;i<FILES;i++)job(x,'import:dte/'+i+'.json:h','import','dte/'+i+'.json',null,0);
  x.db.prepare("INSERT INTO source_cache VALUES('writes',?,'x')").run(JSON.stringify({day:'2027-01-04',n:86000/SCALE,paused:true}));portal=()=>clock%86400000>=7.5*3600000&&clock%86400000<18.5*3600000;
  const per={},left=k=>one(x,'SELECT count(*) c FROM jobs WHERE kind=? AND '+(k==='import'?"due<'9'":'done_at IS NULL'),k).c;let early=0,resumed=null,atOpen=null;
  for(let i=0;i<4320&&(left('import')||left('go'));i++,clock+=60000){const r=await w.runQueue(x.env),m=mind(x),d=day(clock);if(i<10)early+=r.length;if(m.day===d)per[d]={n:m.n,...m.by};if(d==='2027-01-05'&&clock%86400000<7.5*3600000)atOpen=m;if(resumed===null&&d==='2027-01-06'&&r.some(n=>n.startsWith('import')))resumed=(clock%86400000)/60000}
  const [a,b]=[per['2027-01-05'],per['2027-01-06']],B=85000/SCALE;assert.equal(early,0,'nothing before the reset');assert.ok(atOpen.by.import<=w.allowance(RealDate.parse('2027-01-05T07:30:00Z'))/2+450,'files wait while the portal is silent');
  assert.ok(a.go>=a.import*.9,'the portal keeps its place '+JSON.stringify(per));assert.ok(a.n<=B+450&&b.n<=B+450,'the nightly reserve stays free '+JSON.stringify(per));assert.ok(resumed!==null&&resumed<=30,'files go on after the reset: minute '+resumed);
  assert.equal(left('import'),0);assert.equal(left('go'),0);assert.equal(one(x,"SELECT count(*) c FROM records WHERE origin='dte'").c,1000,'every imported record once');assert.equal(one(x,"SELECT count(*) c FROM records WHERE same_as IS NOT NULL").c,0);if(process.env.SHOW)console.log(per,resumed);portal=()=>true;
}
{ // Two runs that reach one list together: one of them reads it.
  const x=open();job(x,'go:3:2024','go','3',2024,1);calls=[];const both=await Promise.all([w.runQueue(x.env),w.runQueue(x.env)]);assert.equal(calls.filter(c=>c==='/go.php').length,1,JSON.stringify(both));assert.equal(one(x,'SELECT count(*) c FROM records').c,29);
}
{ // A server that does not answer rests for longer and longer; the others go on. It is asked once after each rest.
  const x=open();clock=RealDate.parse('2026-12-30T06:00:00Z');for(let i=0;i<16;i++)job(x,'go:'+i+':2024','go',String(i),2024,1);for(let i=0;i<6;i++)job(x,'watch:'+i,'watch',String(i),null,1);
  portal=()=>false;calls=[];const asked=[];for(let i=0;i<130;i++,clock+=60000){const n=calls.length;await w.runQueue(x.env);if(calls.slice(n).includes('/go.php'))asked.push(i)}
  assert.equal(one(x,"SELECT count(*) c FROM jobs WHERE kind='watch' AND done_at IS NOT NULL").c,6);const gaps=asked.slice(1).map((m,i)=>m-asked[i]);assert.ok(asked.length<=8,'asked at '+asked);assert.deepEqual(gaps,[...gaps].sort((a,b)=>a-b),'growing gaps '+gaps);
  portal=()=>true;for(let i=0;i<130;i++,clock+=60000)await w.runQueue(x.env);assert.equal(one(x,"SELECT count(*) c FROM jobs WHERE done_at IS NULL").c,0,'everything is read once the server answers');assert.deepEqual(mind(x).rest,{});
}
{ // One list that always fails does not hold up its neighbours. A run that was cut off is noticed, and its list waits.
  const x=open();portal=d=>d!=='1';for(let i=1;i<=9;i++)job(x,'go:'+i+':2024','go',String(i),2024,1);job(x,'go:cut:2025','go','cut',2025,1,{tries:3,error:'running'});
  let r=await w.runQueue(x.env);assert.ok(r.includes('go:cut:2025 cut off'));const cut=one(x,"SELECT * FROM jobs WHERE part='cut'");assert.match(cut.error,/cut off/);assert.equal(RealDate.parse(cut.due)-clock,12*60000);
  for(let i=0;i<6;i++,clock+=60000)await w.runQueue(x.env);assert.equal(one(x,"SELECT count(*) c FROM jobs WHERE done_at IS NULL AND part NOT IN ('1','cut')").c,0);assert.match(one(x,"SELECT error e FROM jobs WHERE part='1'").e,/timeout/);portal=()=>true;
}
{ // An unchanged list costs its two marks (three writes in D1), one line in the day's counts and one for the queue's memory.
  const x=open();job(x,'go:5:2025','go','5',2025,1);await w.runQueue(x.env);x.db.exec("UPDATE jobs SET due='2026-01-01'");const t=x.total(),coverage="SELECT count(*) c FROM source_cache";one(x,coverage);
  clock=RealDate.parse('2026-12-30T12:16:00Z');x.db.exec("UPDATE source_cache SET body=json_set(body,'$.plan',json('[]'),'$.planAt','2026') WHERE name='writes'");await w.runQueue(x.env);assert.equal(x.total()-t,5);assert.equal(one(x,'SELECT unchanged_pages p FROM (SELECT pages_unchanged unchanged_pages FROM daily ORDER BY day DESC LIMIT 1)').p,1);
}
{ // What the coverage page is told about each list.
  const x=open();job(x,'go:empty:2024','go','empty',2024,1);await w.runQueue(x.env);job(x,'go:1:2024','go','1',2024,1,{done:'2026-12-01',listed:7,stored:7});job(x,'go:2:2024','go','2',2024,1,{done:'2026-12-01',listed:3,stored:3,error:'Source HTTP 500'});job(x,'go:3:2024','go','3',2024,1);job(x,'go:4:2024','go','4',2024,1,{error:'running',tries:1});job(x,'go:5:2024','go','5',2024,1,{error:'timeout'});
  const add=x.db.prepare("INSERT INTO records(id,grp,kind,ref,dept,title,date,amount,source,archive,origin) VALUES(?,'o','go',?,'Finance',?,?,?,?,'a','portal')"),day=new Date(clock-5*86400000).toISOString().slice(0,10);for(let i=0;i<3;i++)add.run('s'+i,'G.O. '+i,'Office building - Sanction of Rs.'+(i+2)+' crore - Orders',day,(i+2)*1e7,'https://x.tn.gov.in/'+i+'.pdf');
  const c=await w.buildCoverage(x.env),by=Object.fromEntries(c.orders.map(o=>[o.dept,o.state]));assert.deepEqual(by,{Dempty:'empty',D1:'read',D2:'failing',D3:'unread',D4:'unread',D5:'failing'});assert.deepEqual(c.lists,{total:6,read:1,empty:1,failing:2,unread:2,everRead:3,percent:50});assert.equal(c.failing,2);
  const p=JSON.parse(one(x,"SELECT body b FROM source_cache WHERE name='priority'").b),all=[...p.results,...p.sanctions];assert.equal(new Set(all.map(r=>r.source)).size,all.length);assert.deepEqual(p.sanctions.map(r=>r.amount),[...p.sanctions.map(r=>r.amount)].sort((a,b)=>b-a));assert.equal(all.length,3);
}
{ // Yearly tender counts come from the saved file, need no job, and stay when the file cannot be read. The home totals then count dated tenders only, and say so.
  const x=open();let body=fs.readFileSync('public/data/tenders/summary.json','utf8');const S=JSON.parse(body);x.env.ASSETS={fetch:async()=>body?new Response(body):new Response('',{status:404})};
  await w.runQueue(x.env);assert.equal(one(x,"SELECT count(*) c FROM jobs WHERE kind='tcount'").c,0);const c=await w.buildCoverage(x.env),dated=S.totals.all-S.undated.all,home=()=>JSON.parse(one(x,"SELECT body b FROM source_cache WHERE name='home'").b);
  assert.equal(c.tenders.length,S.years.length);assert.equal(home().tenders,S.totals.all);assert.equal(home().awards,S.totals.awarded);assert.equal(home().tenderCountScope,'all');body='';assert.deepEqual((await w.buildCoverage(x.env)).tenders,c.tenders);assert.equal(home().tenders,dated);assert.equal(home().awards,S.totals.awarded-S.undated.awarded);assert.equal(home().tenderCountScope,'dated');
  const none=open();none.env.ASSETS=x.env.ASSETS;await w.buildCoverage(none.env);assert.equal('tenders' in JSON.parse(one(none,"SELECT body b FROM source_cache WHERE name='home'").b),false,'no zero is shown');
}
{ // The verification job runs only where that part exists.
  if(!/function runVerify/.test(server())){const none=await w.JOBS.verify({});assert.equal(none.same,true);const v=await load(';let left=1;async function runVerify(env,n){return {checked:left?n:(0),changed:left--,writes:4,bytes:9}}'),r=await v.JOBS.verify({});assert.deepEqual([r.listed,r.writes,r.bytes],[20,4,9])}
}
{ // #163: a completed pass from before amount revisions must run once, across batches.
  const {seedJobs,runQueue,getRecord,documentsToCheck,shape}=await load(';export {seedJobs,getRecord,documentsToCheck,shape}');
  const x=open(),{db,env}=x;
  clock=RealDate.parse('2026-12-30T18:04:00Z');
  await seedJobs(env);
  db.exec(`UPDATE jobs SET due='2099-01-01';
    UPDATE jobs SET done_at='2026-12-01',note='{"next":0,"amountRules":3}' WHERE kind='recheck'`);
  const insert=db.prepare(`INSERT INTO records(id,grp,kind,ref,dept,title,date,amount,source,archive,origin,go_key)
    VALUES(?1,'o','go','G.O.(Ms) No.'||?2,'Finance',?3,'2015-01-01',?4,'https://cms.tn.gov.in/'||?1||'.pdf','list',?5,'ms-'||?2||'-2015')`);
  const cases=[
    ['Sanction of a sum of Rs.90.50 laksh as the second Installment of matching grant',90.5,9050000],
    ['Sanction of Rs.2.90/- lakh for settlement of bills- Orders - Issued.',2.9,290000],
    ['Provision of 1200 Numbers of Non-Pneumatic Anti-Shock Garments at a cost of Rs.60/- lakhs - Administrative and Financial Sanction',60,6000000],
    ['Sanction of Rs.1,250 lakh',1250,125000000],
    ['Monthly subscription of Rs.70',70,70],
    ['Sanction of Rs.5 crore',50000000,50000000],
    ['Sanction of Rs.5 crore',5,5,'contributor'],
    ['Sanction of Rs.2 crore 50 lakh 25 thousand',20000000,25025000],
    ['Sanction of Rs.2 trillion',2,null],
    ['Sanction of Rs.5 crore and Rs.7 crore',50000000,null]
  ];
  for(let i=0;i<499;i++)insert.run('other'+i,String(i+1),'Guidelines',null,'portal');
  cases.forEach(([title,old,,origin='portal'],i)=>insert.run('case'+i,String(500+i),title,old,origin));
  const oldRev=shape(one(x,"SELECT * FROM records WHERE id='case0'"),false,false).rev;
  db.prepare("UPDATE records SET extra=? WHERE id='case0'").run(JSON.stringify({check:{rev:oldRev,s:'official',on:'2026-12-01'}}));
  db.prepare("UPDATE records SET extra=? WHERE id='case1'").run(JSON.stringify({check:{s:'unread',next:'2027-01-10'}}));
  const rejectedRev=shape(one(x,"SELECT * FROM records WHERE id='case8'"),false,false).rev;
  db.prepare("UPDATE records SET extra=? WHERE id='case8'").run(JSON.stringify({check:{rev:rejectedRev,s:'official',on:'2026-12-01',f:{ref:'ok',date:'ok',subject:'ok',amount:'ok'}}}));
  const jobState=()=>one(x,"SELECT * FROM jobs WHERE kind='recheck'");
  await seedJobs(env);
  assert.equal(one(x,"SELECT count(*) n FROM jobs WHERE kind='recheck'").n,1);
  db.prepare("INSERT INTO source_cache VALUES('writes',?,'x')").run(JSON.stringify({day:'2026-12-30',n:1000001}));
  await runQueue(env);
  assert.equal(one(x,'SELECT count(*) n FROM revisions').n,0,'paused at the write limit');
  assert.equal((await getRecord(env,'case0')).amount,9050000,'a clear subject is shown while writes are paused');
  assert.equal((await getRecord(env,'case0')).verification.status,'listed');
  assert.equal(one(x,"SELECT amount FROM records WHERE id='case0'").amount,90.5,'reading does not edit the record');
  assert.equal((await getRecord(env,'case6')).amount,5,'no reinterpretation of third-party values');
  assert.equal((await getRecord(env,'case7')).amount,25025000,'new compound rules apply before repair');
  const rejected=await getRecord(env,'case8');
  assert.equal(rejected.amount,null,'never show an unsupported scale as rupees while writes are paused');
  assert.equal(rejected.verification.status,'listed','old verification must not certify the held amount');
  assert.equal((await getRecord(env,'case9')).amountAmbiguous,true,'ambiguous subjects must not show an old single amount');
  assert.equal(one(x,"SELECT amount FROM records WHERE id='case8'").amount,2,'the public hold does not mutate the stored evidence');
  clock=RealDate.parse('2026-12-31T00:01:00Z');
  await runQueue(env);
  assert.equal(JSON.parse(jobState().note).next,500,jobState().error);
  assert.equal(jobState().stored,1);
  assert.equal(one(x,'SELECT count(*) n FROM revisions').n,1);
  await seedJobs(env);
  assert.equal(JSON.parse(jobState().note).next,500);
  clock+=60000;
  await runQueue(env);
  assert.equal(jobState().error,null);
  assert.equal(one(x,'SELECT count(*) n FROM revisions').n,7);
  assert.equal(JSON.parse(one(x,"SELECT extra FROM records WHERE id='case8'").extra).check.stale,1,'retain and invalidate the old comparison');
  const pending=await documentsToCheck(env);
  assert.ok(pending.some(r=>r.id==='case0'&&r.amount===9050000&&r.rev!==oldRev));
  assert.ok(!pending.some(r=>r.id==='case1'),'respect the existing unread retry date');
  assert.equal(JSON.parse(one(x,"SELECT extra FROM records WHERE id='case0'").extra).check.rev,oldRev);
  for(const [i,[title,old,expected]] of cases.entries()){
    const r=await getRecord(env,'case'+i);
    assert.equal(r.title,title);
    assert.equal(one(x,'SELECT amount FROM records WHERE id=?',r.id).amount,expected,title);
    assert.equal(r.amount,expected,title);
    assert.deepEqual((r.revisions||[]).map(v=>v.before),old===expected?[]:[{amount:old}]);
  }
  const done=jobState();
  assert.ok(done.due>'2030');
  assert.equal(JSON.parse(done.note).amountRules,5,'the new parser revision is recorded only on completion');
  await seedJobs(env);
  assert.deepEqual(jobState(),done,'nightly setup leaves the completed pass alone');
}
globalThis.Date=RealDate;globalThis.fetch=realFetch;console.log('Queue checks passed');
{ // An unread list of the new year is counted apart from an older list that fails. The test clock may be moved, so the year is read from it.
  const y=new Date(Date.now()+198e5).getUTCFullYear(),w2=await load('\nexport{listSummary as summary};'),n=w2.summary([{error:'x',year:y},{error:'x',year:y-1},{error:'x',year:y,done_at:'d'}]);
  assert.equal(n.failing,3);assert.equal(n.failingNew,1);assert.equal(n.newYear,y);
}
