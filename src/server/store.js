const COLS=['id','grp','kind','ref','dept','title','date','issue','amount','amb','source','archive','origin','go_key','go_ref','ukey','added_at'];
const FACTS=['ref','dept','title','date','source','go_ref'];
const written=rs=>(Array.isArray(rs)?rs:[rs]).reduce((n,r)=>n+(r?.meta?.rows_written||0),0);
// Official identity of an order: department, series, number and exact date. The database keeps it unique.
const orderKey=r=>r.go_key&&!r.go_key.startsWith('x-')&&/^\d{4}-\d{2}-\d{2}$/.test(r.date)?slug(canonDept(r.dept))+'|'+r.go_key+'|'+r.date:null;
const titleWords=t=>new Set(str(t).toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(w=>w.length>3));
// Two entries with one official identity are the same order unless their subjects clearly differ (a numbering slip on the list).
function sameOrder(a,b){if(a.kind==='cited'||b.kind==='cited')return true;const x=titleWords(a.title),y=titleWords(b.title);if(x.size<3||y.size<3)return true;let n=0;for(const w of x)if(y.has(w))n++;return n/Math.min(x.size,y.size)>=.5}
// Every row is compared with what is stored first. Identical rows cost nothing, changed facts are corrected with the old
// values kept in "revisions", and a second listing of a known order becomes an extra source instead of a second record.
async function storeRecords(env,records){
  const stats={added:0,updated:0,unchanged:0,duplicates:0,writes:0};if(!records.length)return stats;
  for(const r of records)if(r.grp==='o')r.ukey=orderKey(r);
  const ids=JSON.stringify(records.flatMap(r=>r.alt?[r.id,r.id+'-'+r.alt]:[r.id])),keys=JSON.stringify([...new Set(records.map(r=>r.ukey).filter(Boolean))]);
  const {results}=await env.DB.prepare('SELECT id,kind,ref,dept,title,date,source,go_ref,archive,origin,ukey,same_as FROM records WHERE id IN (SELECT value FROM json_each(?1)) UNION SELECT id,kind,ref,dept,title,date,source,go_ref,archive,origin,ukey,same_as FROM records WHERE ukey IN (SELECT value FROM json_each(?2))').bind(ids,keys).all();
  const byId=new Map(results.map(x=>[x.id,x])),byKey=new Map(results.filter(x=>x.ukey).map(x=>[x.ukey,x])),at=new Date().toISOString(),fresh=[],changed=[],before=[],extra=[],names=[];
  for(const r of records){
    let e=byId.get(r.id);
    // One file listed for two different orders: the second order gets its own address.
    if(e&&r.alt&&e.archive!==r.archive&&e.origin!=='index'&&(e.ref!==r.ref||e.date!==r.date)){r.id+='-'+r.alt;e=byId.get(r.id)}
    if(e){
      const own=e.archive===r.archive||e.origin==='index',diff=own&&!e.same_as?FACTS.filter(k=>(e[k]??null)!==(r[k]??null)):[];
      if(!diff.length){stats.unchanged++;continue}
      stats.updated++;changed.push(r);before.push({id:r.id,before:JSON.stringify(Object.fromEntries(diff.map(k=>[k,e[k]])))});continue}
    const k=r.ukey&&byKey.get(r.ukey);
    if(k&&sameOrder(k,r)){stats.duplicates++;names.push([r.id,k.id]);if(k.source!==r.source||k.ref!==r.ref)extra.push({id:k.id,source:r.source,ref:r.ref,title:r.title,date:r.date,origin:r.origin,archive:r.archive});continue}
    if(k)r.ukey+='|'+slug(r.title).slice(0,24);
    r.added_at=at;stats.added++;fresh.push(r);byId.set(r.id,r);if(r.ukey)byKey.set(r.ukey,r)}
  const run=[],pick=cols=>cols.map(c=>"value->>'"+c+"' "+c).join(',');
  if(fresh.length)run.push(env.DB.prepare('INSERT OR IGNORE INTO records('+COLS+') SELECT '+pick(COLS)+' FROM json_each(?1)').bind(JSON.stringify(fresh)));
  if(changed.length){run.push(env.DB.prepare('INSERT OR IGNORE INTO revisions(record_id,at,before) SELECT value->>\'id\',?2,value->>\'before\' FROM json_each(?1)').bind(JSON.stringify(before),at));
    const set=[...FACTS,'archive','origin','go_key','amb'];run.push(env.DB.prepare('UPDATE records SET '+set.map(c=>c+'=j.'+c).join(',')+',amount=coalesce(j.amount,records.amount),changed_at=?2,ukey=CASE WHEN j.ukey IS NULL OR EXISTS(SELECT 1 FROM records o WHERE o.ukey=j.ukey AND o.id<>records.id) THEN records.ukey ELSE j.ukey END FROM (SELECT '+pick(['id','amount','ukey',...set])+' FROM json_each(?1)) j WHERE records.id=j.id').bind(JSON.stringify(changed),at))}
  if(extra.length)run.push(env.DB.prepare("INSERT OR IGNORE INTO record_sources(record_id,source,ref,title,date,origin,archive,added_at) SELECT value->>'id',value->>'source',value->>'ref',value->>'title',value->>'date',value->>'origin',value->>'archive',?2 FROM json_each(?1)").bind(JSON.stringify(extra),at));
  if(names.length)run.push(env.DB.prepare('INSERT OR IGNORE INTO aliases(old_id,id) SELECT value->>0,value->>1 FROM json_each(?1)').bind(JSON.stringify(names)));
  if(run.length)stats.writes=written(await env.DB.batch(run));return stats;
}
