// Correction reports cannot be collected again, so they are copied to a second private database. Nothing from them is published.
async function backupCorrections(env){
  if(!env.BACKUP)return {ok:false,reason:'No backup database'};
  const {results}=await env.DB.prepare('SELECT id,created_at,record_ref,description,evidence_url,status FROM correction_submissions ORDER BY created_at DESC LIMIT 2000').all();
  if(results.length)await env.BACKUP.prepare("INSERT INTO correction_submissions(id,created_at,record_ref,description,evidence_url,status) SELECT value->>'id',value->>'created_at',value->>'record_ref',value->>'description',value->>'evidence_url',value->>'status' FROM json_each(?1) WHERE true ON CONFLICT(id) DO UPDATE SET status=excluded.status WHERE status<>excluded.status").bind(JSON.stringify(results)).run();
  const main=(await env.DB.prepare('SELECT count(*) c FROM correction_submissions').first()).c,copy=(await env.BACKUP.prepare('SELECT count(*) c FROM correction_submissions').first()).c;
  return {ok:copy>=main,main,copy};
}
// Counts only, for the daily report. No text from any correction report is included.
async function health(env,backup){
  const day=new Date(Date.now()-DAY).toISOString(),q=await env.DB.batch([
    env.DB.prepare("SELECT count(*) total,coalesce(sum(status='pending'),0) unresolved,coalesce(sum(created_at>?),0) new_24h FROM correction_submissions").bind(day),
    env.DB.prepare("SELECT count(*) c FROM (SELECT 1 FROM records WHERE grp='o' AND same_as IS NULL AND go_key IS NOT NULL AND go_key NOT LIKE 'x-%' GROUP BY dept,go_key,date,title HAVING count(*)>1)"),
    env.DB.prepare('SELECT count(*) c FROM records WHERE same_as IS NOT NULL'),
    env.DB.prepare("SELECT kind,count(*) lists,sum(done_at IS NOT NULL) read_ok,sum(error IS NOT NULL AND error<>'"+RUNNING+"') failing,sum(done_at IS NOT NULL AND listed IS NOT NULL AND listed>coalesce(stored,0)) partly FROM jobs GROUP BY 1"),
    env.DB.prepare("SELECT name,error,tries FROM jobs WHERE error IS NOT NULL AND error<>'"+RUNNING+"' ORDER BY tries DESC LIMIT 20"),
    env.DB.prepare('SELECT * FROM daily ORDER BY day DESC LIMIT 3')]);
  const r=q.map(x=>x.results),links=(await readCache(env,'links'))?.data||null,data={corrections:r[0][0],backup,possible_duplicates:r[1][0].c,linked_duplicates:r[2][0].c,jobs:r[3],failing:r[4],daily:r[5],links:links&&{checked:links.checked,ok:links.ok,unknown:links.unknown,broken:links.broken.length,broken_ids:links.broken.slice(0,20)},storage_bytes:q.at(-1).meta?.size_after||null};
  await writeCache(env,'health',data);return data;
}
// Once a night: open new jobs, copy private reports, take the health reading.
async function nightly(env){const opened=await seedJobs(env);let backup;try{backup=await backupCorrections(env)}catch(e){backup={ok:false,reason:str(e.message).slice(0,120)}}return {opened,health:await health(env,backup)}}
