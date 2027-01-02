// The queue's memory, one row called "writes": rows written today ("by" kind, with "got", the records these added), the jobs to do next, sources that need a rest, and when a job last ran.
// Choosing the next jobs means reading every waiting one, so the choice is kept for some minutes instead of made each minute.
const PLAN_FOR=600000,PLAN_SIZE=200,RUN_LISTS=6,RUN_BYTES=3e6,ALWAYS=['depts','links','site'],RUNNING='running';
// While all wait, order lists get half of the backfill's row writes, files from the import inbox a third and open tenders a sixth.
// What one does not need goes to the others. Imported files belong to the backfill whatever priority they ask for.
const SHARE={go:3,import:2,watch:1};
// Nothing is collected beyond this many writes, so that readers' correction reports and saved searches always have room below the free limit.
const DAY_STOP=1200000;
const isBackfill=j=>j.kind==='import'||j.prio>0&&!ALWAYS.includes(j.kind),line=j=>j.kind==='import'?1:j.prio;
// Lists that come from one server share its bad days.
const SERVER_OF={go:'portal',docs:'portal',depts:'portal',circular:'portal',extraordinary:'gazette',ordinary:'gazette',watch:'archive',outcome:'archive',newest:'archive',awards:'archive'},serverOf=name=>SERVER_OF[name.split(':')[0]]||name;
// The backfill's allowance grows through the day, from a tenth at 05:30 IST (when Cloudflare's counter starts again) to all of it at about 20:00.
// The rest of the free limit, 15,000 rows, stays for the nightly update.
const allowance=(at=Date.now())=>Math.round(WRITE_BUDGET*Math.min(1,.1+at%DAY/(16*3600000)));
// A failed list waits longer each time. One that is asked several times a day waits no longer than its usual pace, so that it is back soon after an outage.
const backoff=(tries,most=DAY)=>later(Math.min(most,180000*2**Math.min(tries,20)));
const paceOf=j=>j.kind==='watch'?PACE[+j.part<SOONEST_PAGES?'soonest':'watch']:j.kind==='outcome'?PACE[j.part]:PACE[j.kind]&&(j.year==null||stillCurrent(j.year))?PACE[j.kind]:DAY;
// At most so many requests a minute to one server.
const RUN_SERVER={portal:4,archive:2,gazette:2};
// Imported files take no more than half of the allowance until 18:00 IST, even when the portal does not answer: when it is back, its lists still
// find room. What is left after that hour is free for all, so nothing of the day is lost.
const HOLD_UNTIL=12.5*3600000,importMost=(at=Date.now())=>at%DAY<HOLD_UNTIL?allowance(at)/2:allowance(at);
// Next in line; between orders, imported files and tenders of equal priority, the one further below its share.
function takeNext(list,by){let at=0;const first=list[0];if(line(first)>0&&SHARE[first.kind])for(const k in SHARE){const i=list.findIndex(j=>j.kind===k&&line(j)===line(first));if(i>=0&&(by[k]||0)/SHARE[k]<(by[list[at].kind]||0)/SHARE[list[at].kind])at=i}return list.splice(at,1)[0]}
// Every minute: a few due jobs, limited by number and page size so that each run stays within the free allowance.
async function runQueue(env){
  const now=new Date().toISOString(),day=now.slice(0,10),state=(await readCache(env,'writes'))?.data||{},same=state.day===day,used=same?state.n:0,by=same&&state.by||{},got=same&&state.got||{},rest=state.rest||{},usage=budgetState((await readCache(env,'usage'))?.data,state.size),level=usage.level,paused=level>=2||used>WRITE_BUDGET||(state.size||0)>STORAGE_LIMIT,most=allowance();
  let plan=state.plan||[],chosen=false,size=state.size||0,list=[];
  // An empty plan is looked at again each minute, which costs nothing when nothing is due. While the backfill is paused, much is due but may not run.
  // Lists never read come before those read once, the newest year first, for every department alike.
  if(!(state.planAt>later(-PLAN_FOR))||paused!==!!state.paused||!plan.length&&!paused){chosen=true;
    plan=(await env.DB.prepare('SELECT name FROM (SELECT name,kind,prio,year,row_number() OVER (PARTITION BY kind ORDER BY prio,done_at IS NOT NULL,year DESC,CAST(part AS INTEGER),name) k FROM jobs WHERE due<=?1'+(paused?" AND kind<>'import' AND (prio=0 OR kind IN ('"+ALWAYS.join("','")+"'))":'')+') WHERE k<=60 ORDER BY CASE kind WHEN \'import\' THEN 1 ELSE prio END,k,year DESC LIMIT '+PLAN_SIZE).bind(now).all()).results.map(r=>r.name);
    if(!plan.length&&!paused&&!await env.DB.prepare('SELECT 1 FROM jobs LIMIT 1').first()){await seedJobs(env);return ['seeded']}}
  // The date is checked again here: a job that is done has a later one. Lists of a resting server are chosen again after its rest.
  const awake=n=>!(rest[serverOf(n)]?.until>now),next=plan.filter(awake).slice(0,30),order=new Map(next.map((n,i)=>[n,i]));
  if(next.length){const r=await env.DB.prepare('SELECT * FROM jobs WHERE name IN (SELECT value FROM json_each(?1)) AND due<=?2').bind(JSON.stringify(next),now).all();list=r.results.sort((a,b)=>order.get(a.name)-order.get(b.name));size=r.meta?.size_after||size}
  const waiting=new Set(list.map(j=>j.name)),down=new Set(),tally={added:0,updated:0,unchanged:0,duplicates:0,pages_unchanged:0,pages_read:0};let bytes=0,writes=0,ran=0,changedAt=state.changedAt||'';const start=Date.now(),report=[],perServer={};
  const save=async(set,...values)=>{const n=written(await env.DB.prepare('UPDATE jobs SET '+set+' WHERE name=?').bind(...values).run());writes+=n;return n};
  while(list.length){
    if(ran&&(ran>=RUN_LISTS||bytes>RUN_BYTES||Date.now()-start>25000))break;
    const j=takeNext(list,by),server=serverOf(j.name);
    // One unanswered request is enough for this run: the time goes to the other servers.
    if(down.has(server)||perServer[server]>=RUN_SERVER[server]||level>=2&&isBackfill(j))continue;
    if(used+writes>DAY_STOP||isBackfill(j)&&(used+writes>most||size>STORAGE_LIMIT)||j.kind==='import'&&(by.import||0)>importMost())continue;
    waiting.delete(j.name);
    // Marked before the reading starts. A mark still there means that run was cut off (or is not finished): the list waits and the others go on.
    if(j.error===RUNNING){await save('due=?,error=?',backoff(Math.max(0,j.tries-1),paceOf(j)),'The last reading was cut off',j.name);report.push(j.name+' cut off');continue}
    if(!JOBS[j.kind]){await save('due=?,tries=0','9999',j.name);continue}
    // The mark is also the claim: when two runs reach one list together, only the first changes the row and reads it.
    const before=writes,claim=await env.DB.prepare('UPDATE jobs SET tries=tries+1,error=?1,due=?3 WHERE name=?2 AND error IS NOT ?1').bind(RUNNING,j.name,later(240000)).run();if(!written(claim))continue;writes+=written(claim);ran++;perServer[server]=(perServer[server]||0)+1;j.level=level;
    try{const r=await JOBS[j.kind](env,j);bytes+=r.bytes;writes+=r.writes||0;const due=r.due||(j.kind==='depts'?later(7*DAY):nextDue(j.year,j.kind,level));if(r.same)tally.pages_unchanged++;else if(r.stats){tally.pages_read++;for(const k of ['added','updated','unchanged','duplicates'])tally[k]+=r.stats[k];if(r.stats.added)got[j.kind]=(got[j.kind]||0)+r.stats.added}
      await (r.same?save('due=?,tries=0,error=NULL,done_at=?',due,now,j.name):save('due=?,tries=0,error=NULL,done_at=?,listed=?,stored=?,hash=?,note=?',due,now,r.listed,r.stored,r.hash||null,r.note?JSON.stringify(r.note):null,j.name));delete rest[server];if(due<=new Date().toISOString())waiting.add(j.name);report.push(j.name)} // asks to go on at once
    catch(e){bytes+=50000;await save('due=?,error=?',backoff(j.tries,paceOf(j)),str(e.message).slice(0,600)||'Failed',j.name);report.push(j.name+' failed');
      // A page that came but could not be used is that list's own problem. No page at all is the server's: after two in a row, with nothing
      // read in between, it rests for 5 minutes, then 10, 20, 40 and at most 60.
      if(/earlier records kept|list layout|expected list/i.test(e.message))delete rest[server];else{down.add(server);const fails=(rest[server]?.fails||0)+1;rest[server]={fails,until:fails<2?'':later(Math.min(60,5*2**(fails-2))*60000)}}}
    by[j.kind]=(by[j.kind]||0)+writes-before;if(writes-before>4)changedAt=new Date().toISOString(); // more than the job's own bookkeeping
  }
  if(tally.pages_read||tally.pages_unchanged)writes+=written(await env.DB.prepare('INSERT INTO daily(day,added,updated,unchanged,duplicates,pages_unchanged,pages_read) VALUES(?1,?2,?3,?4,?5,?6,?7) ON CONFLICT(day) DO UPDATE SET added=added+?2,updated=updated+?3,unchanged=unchanged+?4,duplicates=duplicates+?5,pages_unchanged=pages_unchanged+?6,pages_read=pages_read+?7').bind(todayIST(),tally.added,tally.updated,tally.unchanged,tally.duplicates,tally.pages_unchanged,tally.pages_read).run());
  plan=plan.filter(n=>awake(n)&&(!order.has(n)||waiting.has(n)));
  const ranAt=ran?new Date().toISOString():state.ranAt;
  if(level>(state.alert?.month===monthIST()?state.alert.level:0)){state.alert={month:monthIST(),level,at:now,percent:usage.expected};console.error('Budget: '+Math.round(LEVELS[level-1]*100)+'% reached',JSON.stringify(usage.rows))}
  if(ran||next.length>waiting.size||chosen&&(plan.length||paused))await writeCache(env,'writes',{day,n:used+writes+1,by,got,rest,size,plan,planAt:chosen?now:state.planAt,paused,ranAt,changedAt,level,alert:state.alert});
  // Counts are rebuilt every quarter of an hour during a long load, and once more within five minutes of its end.
  const minute=new Date().getUTCMinutes();
  if(!ran||minute%15===0){const c=await env.DB.prepare("SELECT updated_at u,substr(body,1,15)='{\"working\":true' working FROM source_cache WHERE name='coverage'").first(),age=c?Date.now()-Date.parse(c.u):Infinity;
    if(ran?age>14*60000:age>6*3600000||c.working||minute%5===0&&(changedAt>c.u||ranAt>c.u&&age>HOUR))await buildCoverage(env,ran>0,!c)}
  return report;
}
