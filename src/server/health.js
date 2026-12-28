// Correction reports cannot be collected again, so they are copied to a second private database. Nothing from them is published.
async function backupCorrections(env){
  if(!env.BACKUP)return {ok:false,reason:'No backup database'};
  const {results}=await env.DB.prepare('SELECT id,created_at,record_ref,description,evidence_url,status FROM correction_submissions ORDER BY created_at DESC LIMIT 2000').all();
  if(results.length)await env.BACKUP.prepare("INSERT INTO correction_submissions(id,created_at,record_ref,description,evidence_url,status) SELECT value->>'id',value->>'created_at',value->>'record_ref',value->>'description',value->>'evidence_url',value->>'status' FROM json_each(?1) WHERE true ON CONFLICT(id) DO UPDATE SET status=excluded.status WHERE status<>excluded.status").bind(JSON.stringify(results)).run();
  const main=(await env.DB.prepare('SELECT count(*) c FROM correction_submissions').first()).c,copy=(await env.BACKUP.prepare('SELECT count(*) c FROM correction_submissions').first()).c;
  return {ok:copy>=main,main,copy};
}
// What is missing or doubtful in the stored records. Counted in one reading of the table, once a night.
const QUALITY="SELECT count(*) records,coalesce(sum(same_as IS NOT NULL),0) linked,"+Object.entries({year_only:'length(date)<10',date_invalid:"date NOT GLOB '[12][0-9][0-9][0-9]*' OR date>?1",department_missing:"dept='Not stated'",number_missing:"grp='o' AND kind<>'letter' AND go_key IS NULL",
  link_invalid:"source NOT LIKE 'https://%'",link_to_list_only:'source=archive',amount_too_small:'amount<1000',amount_too_large:'amount>=1e12',amount_ambiguous:'amb=1'}).map(([k,w])=>'coalesce(sum(same_as IS NULL AND ('+w+')),0) '+k).join(',')+' FROM records';
// Copies: series, number, date and subject alike. Doubtful: the subjects agree but the series differs. Nothing is merged from here.
function duplicateGroups(rows){let copies=0;const doubtful=[];for(const {l} of rows){const g=JSON.parse(l).map(([id,go_key,title])=>({id,go_key,title})),key=r=>r.go_key+'|'+r.title;
  if(g.some((r,i)=>known(r)&&g.findIndex(x=>key(x)===key(r))<i))copies++;
  else g.forEach((a,i)=>g.slice(i+1).forEach(b=>{if(subjectsAgree(a,b))doubtful.push([a.id,b.id])}))}return {copies,doubtful}}
// Counts only, for the daily report. No text from any correction report is included.
async function health(env,backup){
  const day=new Date(Date.now()-DAY).toISOString(),q=await env.DB.batch([
    env.DB.prepare("SELECT count(*) total,coalesce(sum(status='pending'),0) unresolved,coalesce(sum(created_at>?),0) new_24h FROM correction_submissions").bind(day),
    // Orders of one department with one number and date. Read once for both answers: exact copies, and pairs that a person should look at.
    env.DB.prepare("SELECT json_group_array(json_array(id,go_key,title)) l FROM records WHERE grp='o' AND same_as IS NULL AND go_key IS NOT NULL AND length(date)=10 GROUP BY dept,substr(go_key,instr(go_key,'-')+1),date HAVING count(*)>1 LIMIT 200"),
    // One pass over the table: links to a main record and the facts that are missing or cannot be right.
    env.DB.prepare(QUALITY).bind(todayIST()),
    env.DB.prepare("SELECT kind,count(*) lists,sum(done_at IS NOT NULL) read_ok,sum(error IS NOT NULL AND error<>'"+RUNNING+"') failing,sum(done_at IS NOT NULL AND listed IS NOT NULL AND listed>coalesce(stored,0)) partly FROM jobs GROUP BY 1"),
    env.DB.prepare("SELECT name,error,tries FROM jobs WHERE error IS NOT NULL AND error<>'"+RUNNING+"' ORDER BY tries DESC LIMIT 20"),
    env.DB.prepare('SELECT * FROM daily ORDER BY day DESC LIMIT 3')]);
  const r=q.map(x=>x.results),links=(await readCache(env,'links'))?.data||null,{copies,doubtful}=duplicateGroups(r[1]),{records,linked,...missing}=r[2][0],data={corrections:r[0][0],backup,possible_duplicates:copies,linked_duplicates:linked,quality:{records,...missing,doubtful_pairs:doubtful.length,doubtful_ids:doubtful.slice(0,20)},jobs:r[3],failing:r[4],daily:r[5],links:links&&{checked:links.checked,ok:links.ok,unknown:links.unknown,broken:links.broken.length,broken_ids:links.broken.slice(0,20)},storage_bytes:q.at(-1).meta?.size_after||null};
  await writeCache(env,'health',data);return data;
}
// Once a night: open new jobs, copy private reports, take the health reading.
async function nightly(env){const opened=await seedJobs(env);let backup;try{backup=await backupCorrections(env)}catch(e){backup={ok:false,reason:str(e.message).slice(0,120)}}return {opened,health:await health(env,backup)}}
