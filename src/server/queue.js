async function budget(env,add=0){const day=new Date().toISOString().slice(0,10),old=(await readCache(env,'writes'))?.data,n=(old?.day===day?old.n:0)+add;if(add)await writeCache(env,'writes',{day,n});return n}
// Every minute: a few due jobs, limited by page size so that each run stays within the free CPU allowance.
async function runQueue(env){
  const now=new Date().toISOString(),used=await budget(env),{results,meta}=await env.DB.prepare('SELECT * FROM (SELECT *,row_number() OVER (PARTITION BY kind ORDER BY prio,year DESC,name) k FROM jobs WHERE due<=?) WHERE k<=12 ORDER BY prio,k,year DESC LIMIT 30').bind(now).all(),size=meta?.size_after||0;
  if(!results.length&&!await env.DB.prepare('SELECT 1 FROM jobs LIMIT 1').first()){await seedJobs(env);return ['seeded']}
  const failures={},tally={added:0,updated:0,unchanged:0,duplicates:0,pages_unchanged:0,pages_read:0};let bytes=0,writes=0,ran=0;const start=Date.now(),report=[];
  for(const j of results){
    if(ran&&(bytes>450000||Date.now()-start>25000))break;
    // Two failures mean that source is struggling: leave it until the next run and use the time for the others.
    if(failures[j.kind]>=2)continue;
    if(j.prio>0&&!['tcount','depts','links','site'].includes(j.kind)&&(used+writes>WRITE_BUDGET||size>STORAGE_LIMIT))continue;ran++;
    // Leased first: a run that is cut off is retried later instead of repeating at once.
    await env.DB.prepare('UPDATE jobs SET due=?,tries=tries+1 WHERE name=?').bind(later(Math.min(DAY,180000*2**j.tries)),j.name).run();
    if(!JOBS[j.kind]){await env.DB.prepare('UPDATE jobs SET due=?,tries=0 WHERE name=?').bind('9999',j.name).run();continue}
    try{const r=await JOBS[j.kind](env,j);bytes+=r.bytes;writes+=(r.writes||0)+4;const due=r.due||(j.kind==='depts'?later(7*DAY):j.kind==='watch'?nextNight(15):nextDue(j.year));if(r.same)tally.pages_unchanged++;else if(r.stats){tally.pages_read++;for(const k of ['added','updated','unchanged','duplicates'])tally[k]+=r.stats[k]}
      await (r.same?env.DB.prepare('UPDATE jobs SET due=?,tries=0,error=NULL,done_at=? WHERE name=?').bind(due,now,j.name):env.DB.prepare('UPDATE jobs SET due=?,tries=0,error=NULL,done_at=?,listed=?,stored=?,hash=?,note=? WHERE name=?').bind(due,now,r.listed,r.stored,r.hash||null,r.note?JSON.stringify(r.note):null,j.name)).run();report.push(j.name)}
    catch(e){failures[j.kind]=(failures[j.kind]||0)+1;bytes+=50000;await env.DB.prepare('UPDATE jobs SET error=? WHERE name=?').bind(str(e.message).slice(0,150),j.name).run();report.push(j.name+' failed')}
  }
  if(tally.pages_read||tally.pages_unchanged)await env.DB.prepare('INSERT INTO daily(day,added,updated,unchanged,duplicates,pages_unchanged,pages_read) VALUES(?1,?2,?3,?4,?5,?6,?7) ON CONFLICT(day) DO UPDATE SET added=added+?2,updated=updated+?3,unchanged=unchanged+?4,duplicates=duplicates+?5,pages_unchanged=pages_unchanged+?6,pages_read=pages_read+?7').bind(todayIST(),tally.added,tally.updated,tally.unchanged,tally.duplicates,tally.pages_unchanged,tally.pages_read).run();
  if(writes)await budget(env,writes);
  const minute=new Date().getUTCMinutes();
  // Counts are rebuilt every quarter of an hour during a long load, and once more within five minutes of its end.
  if(!ran||minute%15===0){const c=await readCache(env,'coverage'),age=c?Date.now()-Date.parse(c.updated):Infinity;
    if(ran?age>14*60000:!c||age>6*3600000||c.data.working||minute%5===0&&(await env.DB.prepare('SELECT max(done_at) d FROM jobs').first()).d>c.updated)await buildCoverage(env,ran>0)}
  return report;
}
