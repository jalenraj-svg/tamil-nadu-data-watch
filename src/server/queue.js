// The queue's memory, one row called "writes": rows written today, the jobs to do next, and when a job last ran.
// Choosing the next jobs means reading every waiting one, so the choice is kept for some minutes instead of made each minute.
const PLAN_FOR=600000,PLAN_SIZE=200,ALWAYS=['tcount','depts','links','site'];
// Every minute: a few due jobs, limited by page size so that each run stays within the free CPU allowance.
async function runQueue(env){
  const now=new Date().toISOString(),day=now.slice(0,10),state=(await readCache(env,'writes'))?.data||{},used=state.day===day?state.n:0,paused=used>WRITE_BUDGET||(state.size||0)>STORAGE_LIMIT;
  let plan=state.plan||[],chosen=false,size=state.size||0,results=[];
  // An empty plan is looked at again each minute, which costs nothing when nothing is due. While the backfill is paused, much is due but may not run.
  if(!(state.planAt>later(-PLAN_FOR))||paused!==!!state.paused||!plan.length&&!paused){chosen=true;
    plan=(await env.DB.prepare('SELECT name FROM (SELECT name,prio,year,row_number() OVER (PARTITION BY kind ORDER BY prio,year DESC,name) k FROM jobs WHERE due<=?1'+(paused?" AND (prio=0 OR kind IN ('"+ALWAYS.join("','")+"'))":'')+') WHERE k<=60 ORDER BY prio,k,year DESC LIMIT '+PLAN_SIZE).bind(now).all()).results.map(r=>r.name);
    if(!plan.length&&!paused&&!await env.DB.prepare('SELECT 1 FROM jobs LIMIT 1').first()){await seedJobs(env);return ['seeded']}}
  // The date is checked again here: a job that is running or done has a later one.
  const next=plan.slice(0,30),order=new Map(next.map((n,i)=>[n,i]));
  if(next.length){const r=await env.DB.prepare('SELECT * FROM jobs WHERE name IN (SELECT value FROM json_each(?1)) AND due<=?2').bind(JSON.stringify(next),now).all();results=r.results.sort((a,b)=>order.get(a.name)-order.get(b.name));size=r.meta?.size_after||size}
  const waiting=new Set(results.map(j=>j.name));
  const failures={},tally={added:0,updated:0,unchanged:0,duplicates:0,pages_unchanged:0,pages_read:0};let bytes=0,writes=0,ran=0;const start=Date.now(),report=[];
  for(const j of results){
    if(ran&&(bytes>450000||Date.now()-start>25000))break;
    // Two failures mean that source is struggling: leave it until the next run and use the time for the others.
    if(failures[j.kind]>=2)continue;
    if(j.prio>0&&!ALWAYS.includes(j.kind)&&(used+writes>WRITE_BUDGET||size>STORAGE_LIMIT))continue;ran++;waiting.delete(j.name);
    // Leased first: a run that is cut off is retried later instead of repeating at once.
    await env.DB.prepare('UPDATE jobs SET due=?,tries=tries+1 WHERE name=?').bind(later(Math.min(DAY,180000*2**j.tries)),j.name).run();
    if(!JOBS[j.kind]){await env.DB.prepare('UPDATE jobs SET due=?,tries=0 WHERE name=?').bind('9999',j.name).run();continue}
    try{const r=await JOBS[j.kind](env,j);bytes+=r.bytes;writes+=(r.writes||0)+4;const due=r.due||(j.kind==='depts'?later(7*DAY):j.kind==='watch'?nextNight(15):nextDue(j.year));if(r.same)tally.pages_unchanged++;else if(r.stats){tally.pages_read++;for(const k of ['added','updated','unchanged','duplicates'])tally[k]+=r.stats[k]}
      await (r.same?env.DB.prepare('UPDATE jobs SET due=?,tries=0,error=NULL,done_at=? WHERE name=?').bind(due,now,j.name):env.DB.prepare('UPDATE jobs SET due=?,tries=0,error=NULL,done_at=?,listed=?,stored=?,hash=?,note=? WHERE name=?').bind(due,now,r.listed,r.stored,r.hash||null,r.note?JSON.stringify(r.note):null,j.name)).run();if(due<=new Date().toISOString())waiting.add(j.name);report.push(j.name)} // asks to go on at once
    catch(e){failures[j.kind]=(failures[j.kind]||0)+1;bytes+=50000;await env.DB.prepare('UPDATE jobs SET error=? WHERE name=?').bind(str(e.message).slice(0,150),j.name).run();report.push(j.name+' failed')}
  }
  if(tally.pages_read||tally.pages_unchanged)await env.DB.prepare('INSERT INTO daily(day,added,updated,unchanged,duplicates,pages_unchanged,pages_read) VALUES(?1,?2,?3,?4,?5,?6,?7) ON CONFLICT(day) DO UPDATE SET added=added+?2,updated=updated+?3,unchanged=unchanged+?4,duplicates=duplicates+?5,pages_unchanged=pages_unchanged+?6,pages_read=pages_read+?7').bind(todayIST(),tally.added,tally.updated,tally.unchanged,tally.duplicates,tally.pages_unchanged,tally.pages_read).run();
  plan=plan.filter((n,i)=>i>=next.length||waiting.has(n));
  const ranAt=ran?new Date().toISOString():state.ranAt;
  if(ran||next.length>waiting.size||chosen&&(plan.length||paused))await writeCache(env,'writes',{day,n:used+writes,size,plan,planAt:chosen?now:state.planAt,paused,ranAt});
  // Counts are rebuilt every quarter of an hour during a long load, and once more within five minutes of its end.
  const minute=new Date().getUTCMinutes();
  if(!ran||minute%15===0){const c=await env.DB.prepare("SELECT updated_at u,substr(body,1,15)='{\"working\":true' working FROM source_cache WHERE name='coverage'").first(),age=c?Date.now()-Date.parse(c.u):Infinity;
    if(ran?age>14*60000:age>6*3600000||c.working||minute%5===0&&ranAt>c.u)await buildCoverage(env,ran>0,!c)}
  return report;
}
