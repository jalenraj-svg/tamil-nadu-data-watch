// Correction reports cannot be collected again, so they are copied to a second private database. Nothing from them is published.
async function backupCorrections(env,id=null){
  if(!env.BACKUP)return {ok:false,reason:'No backup database'};
  // A submission copies just itself. Nightly reconciliation walks a stable key, independent of timestamps.
  const cols=['id','created_at','record_ref','description','evidence_url','status'],fields=cols.join(',');
  const count=async db=>(await db.prepare('SELECT count(*) c FROM correction_submissions').first()).c;
  const main=id?1:await count(env.DB);
  let after='',verified=0;
  for(;;){
    const {results}=await env.DB.prepare('SELECT id,created_at,record_ref,description,evidence_url,status FROM correction_submissions WHERE id'+(id?'=':'>')+'?1 ORDER BY id LIMIT 100').bind(id||after).all();
    if(!results.length)break;
    const sent=JSON.stringify(results),pick=cols.map(k=>"value->>'"+k+"'").join(',');
    const change=cols.slice(1).map(k=>k+'=excluded.'+k).join(','),diff=cols.slice(1).map(k=>k+' IS NOT excluded.'+k).join(' OR ');
    const [,check]=await env.BACKUP.batch([
      env.BACKUP.prepare('INSERT INTO correction_submissions('+fields+') SELECT '+pick+' FROM json_each(?1) WHERE true ON CONFLICT(id) DO UPDATE SET '+change+' WHERE '+diff).bind(sent),
      env.BACKUP.prepare('SELECT count(*) c FROM json_each(?1) j JOIN correction_submissions b ON '+cols.map(k=>"b."+k+" IS (j.value->>'"+k+"')").join(' AND ')).bind(sent)
    ]);
    verified+=check.results[0].c;
    if(id||results.length<100)break;
    after=results.at(-1).id;
  }
  return {ok:verified===main,main,copy:await count(env.BACKUP)};
}
// A private copy of everything that could not be collected again, or only with much work: records with their checks and contributor readings,
// their sources, history and old addresses, and the contributors. A few rows each run, one round a day. Nothing is deleted from the copy,
// and a row that changes keeps its earlier version. Restoring is described in RESTORE.md.
const COPIED={records:['n'],record_sources:['record_id','source'],revisions:['record_id','at'],aliases:['old_id'],partners:['code_hash'],partner_tasks:['task'],
  tender_watch:['tender_id'],daily:['day'],verify_queue:['record_id']},COPY_ROWS=200;
JOBS.backup=async function(env,j){
  if(!env.BACKUP)throw Error('No backup database');
  let note=j.note?JSON.parse(j.note):{};if(!(note.table in COPIED)){
    await env.BACKUP.batch(['CREATE TABLE IF NOT EXISTS copy(tbl TEXT NOT NULL,k TEXT NOT NULL,body TEXT NOT NULL,saved_at TEXT NOT NULL,PRIMARY KEY(tbl,k)) WITHOUT ROWID',
      'CREATE TABLE IF NOT EXISTS earlier(tbl TEXT NOT NULL,k TEXT NOT NULL,saved_at TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(tbl,k,saved_at)) WITHOUT ROWID'].map(s=>env.BACKUP.prepare(s)));
    note={table:'records',after:null,rows:0,changed:0,finished:note.finished,total:note.total}}
  const table=note.table,keys=COPIED[table],list=keys.join(','),marks=keys.map((k,i)=>'?'+(i+1)).join(',');
  const {results}=await env.DB.prepare('SELECT * FROM '+table+(note.after?' WHERE ('+list+')>('+marks+')':'')+' ORDER BY '+list+' LIMIT '+COPY_ROWS).bind(...(note.after||[])).all();
  let writes=0,bytes=1000;
  if(results.length){
    const sent=JSON.stringify(results.map(r=>[JSON.stringify(keys.map(k=>r[k])),JSON.stringify(r)])),now=new Date().toISOString();bytes+=sent.length;
    const out=await env.BACKUP.batch([
      env.BACKUP.prepare("INSERT OR IGNORE INTO earlier(tbl,k,saved_at,body) SELECT c.tbl,c.k,c.saved_at,c.body FROM json_each(?2) v CROSS JOIN copy c ON c.tbl=?1 AND c.k=v.value->>0 WHERE c.body<>v.value->>1").bind(table,sent),
      env.BACKUP.prepare("INSERT INTO copy(tbl,k,body,saved_at) SELECT ?1,value->>0,value->>1,?3 FROM json_each(?2) WHERE true ON CONFLICT(tbl,k) DO UPDATE SET body=excluded.body,saved_at=excluded.saved_at WHERE copy.body<>excluded.body").bind(table,sent,now)]);
    writes=written(out[1]);note.rows+=results.length;note.changed+=writes;note.after=keys.map(k=>results.at(-1)[k])}
  let due=later(0);
  if(results.length<COPY_ROWS){const names=Object.keys(COPIED),next=names[names.indexOf(table)+1];note.after=null;
    if(next)note.table=next;else{note={finished:new Date().toISOString(),total:note.rows,changed:note.changed};due=nextNight(60)}}
  // The queue counts writes to the main database only; these go to the copy.
  return {bytes,writes:0,listed:note.total??null,stored:note.rows??note.total??null,note,due}};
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
async function nightly(env){const opened=await seedJobs(env);let backup;try{backup=await backupCorrections(env)}catch(e){backup={ok:false,reason:'Correction backup incomplete'}}return {opened,health:await health(env,backup)}}
