const COLS=['id','grp','kind','ref','dept','title','date','issue','amount','amb','source','archive','origin','go_key','go_ref','ukey','added_at'];
const FACTS=['ref','dept','title','date','source','go_ref'];
const written=rs=>(Array.isArray(rs)?rs:[rs]).reduce((n,r)=>n+(r?.meta?.rows_written||0),0);
// Official identity of an order: department, series, number and exact date. The database keeps it unique.
const orderKey=r=>r.go_key&&!r.go_key.startsWith('x-')&&/^\d{4}-\d{2}-\d{2}$/.test(r.date)?slug(canonDept(r.dept))+'|'+r.go_key+'|'+r.date:null;
const titleWords=t=>new Set(str(t).toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(w=>w.length>3));
// Two entries with one official identity are the same order unless their subjects clearly differ (a numbering slip on the list).
function sameOrder(a,b){if(a.kind==='cited'||b.kind==='cited')return true;const x=titleWords(a.title),y=titleWords(b.title);let n=0;for(const w of x)if(y.has(w))n++;const least=Math.min(x.size,y.size);return !least||n/least>=(least<3?.01:.5)}
// The lists also repeat one order under a second series ("(D) 662" and "(Ms) 662"), or once with only its year. That is one order
// when department, number and the whole subject agree, and the date too, as far as it is stated. Two known series never match on a year alone.
const wholeTitle=t=>str(t).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,'');
function sameListing(a,b){if(!a.go_key||!b.go_key)return false;const [s,n,y]=a.go_key.split('-'),[s2,n2,y2]=b.go_key.split('-'),t=wholeTitle(a.title);if(n!==n2||y!==y2||t.length<12||t!==wholeTitle(b.title)||canonDept(a.dept)!==canonDept(b.dept))return false;return a.date===b.date?a.date.length>4||s===s2:(a.date.length===4||b.date.length===4)&&(s===s2||s==='x'||s2==='x')}
// Some official lists do not name the department. Such an entry is another order's copy only when series, number and full date are the same
// and at least two words and half of the shorter subject agree.
const unnamed=r=>r.dept==='Not stated';
function sameUnnamed(a,b){if(unnamed(a)===unnamed(b)||!a.go_key||a.go_key!==b.go_key||a.go_key.startsWith('x-')||a.date!==b.date||a.date.length<10)return false;const x=titleWords(a.title),y=titleWords(b.title);let n=0;for(const w of x)if(y.has(w))n++;return n>=2&&n/Math.min(x.size,y.size)>=.5}
async function unnamedPairs(env,rows){const l=rows.filter(r=>r.go_key&&!r.go_key.startsWith('x-')&&r.date.length===10).map(r=>[r.go_key,r.date,unnamed(r)?1:0]);
  if(!l.length)return [];return (await env.DB.prepare("SELECT r.n,r.id,r.kind,r.ref,r.dept,r.title,r.date,r.source,r.go_ref,r.archive,r.origin,r.go_key,r.ukey,r.same_as FROM json_each(?1) j CROSS JOIN records r ON r.go_key=j.value->>0 WHERE r.date=j.value->>1 AND r.grp='o' AND (r.dept='Not stated')<>j.value->>2").bind(JSON.stringify(l)).all()).results}
// Stored orders of the same department and day (or year, where only that is known).
async function neighbours(env,rows){const spans=new Set();for(const r of rows){if(!r.go_key)continue;const y=r.date.slice(0,4);spans.add(JSON.stringify([r.dept,y,r.date.length===4?y+'-99':y]));if(r.date.length>4)spans.add(JSON.stringify([r.dept,r.date,r.date]))}
  if(!spans.size)return [];return (await env.DB.prepare("SELECT r.n,r.id,r.kind,r.ref,r.dept,r.title,r.date,r.source,r.go_ref,r.archive,r.origin,r.go_key,r.ukey,r.same_as FROM json_each(?1) j CROSS JOIN records r ON r.dept=j.value->>0 AND r.date BETWEEN j.value->>1 AND j.value->>2 WHERE r.grp='o'").bind('['+[...spans].join(',')+']').all()).results}
// Every row is compared with what is stored first. Identical rows cost nothing, changed facts are corrected with the old
// values kept in "revisions", and a second listing of a known order becomes an extra source instead of a second record.
async function storeRecords(env,records){
  const stats={added:0,updated:0,unchanged:0,duplicates:0,writes:0};if(!records.length)return stats;
  for(const r of records)if(r.grp==='o')r.ukey=orderKey(r);
  const ids=JSON.stringify(records.flatMap(r=>r.alt?[r.id,r.id+'-'+r.alt]:[r.id])),keys=JSON.stringify([...new Set(records.map(r=>r.ukey).filter(Boolean))]);
  const {results}=await env.DB.prepare('SELECT id,kind,ref,dept,title,date,source,go_ref,archive,origin,ukey,same_as FROM records WHERE id IN (SELECT value FROM json_each(?1)) UNION SELECT id,kind,ref,dept,title,date,source,go_ref,archive,origin,ukey,same_as FROM records WHERE ukey IN (SELECT value FROM json_each(?2))').bind(ids,keys).all();
  const byId=new Map(results.map(x=>[x.id,x])),byKey=new Map(results.filter(x=>x.ukey).map(x=>[x.ukey,x])),at=new Date().toISOString(),fresh=[],changed=[],before=[],extra=[],names=[],replaced=[],unseen=records.filter(r=>r.grp==='o'&&!byId.has(r.id)&&!byKey.has(r.ukey)),near=[...await neighbours(env,unseen),...await unnamedPairs(env,unseen)];
  for(const r of records){
    let e=byId.get(r.id);
    // One file listed for two different orders: the second order gets its own address.
    if(e&&r.alt&&e.archive!==r.archive&&e.origin!=='index'&&(e.ref!==r.ref||e.date!==r.date)){r.id+='-'+r.alt;e=byId.get(r.id)}
    if(e){
      const own=e.archive===r.archive||e.origin==='index',diff=own&&!e.same_as?FACTS.filter(k=>(e[k]??null)!==(r[k]??null)):[];
      if(!diff.length){stats.unchanged++;continue}
      stats.updated++;changed.push(r);before.push({id:r.id,before:JSON.stringify(Object.fromEntries(diff.map(k=>[k,e[k]])))});continue}
    const k=r.ukey&&byKey.get(r.ukey),twin=k&&sameOrder(k,r)?k:r.grp==='o'?near.find(x=>!x.same_as&&(sameListing(x,r)||unnamed(r)&&sameUnnamed(x,r))):null;
    if(twin){const k=twin;stats.duplicates++;names.push([r.id,k.id]);if(k.source!==r.source||k.ref!==r.ref)extra.push({id:k.id,source:r.source,ref:r.ref,title:r.title,date:r.date,origin:r.origin,archive:r.archive});continue}
    if(k)r.ukey+='|'+slug(r.title).slice(0,24);
    // The entry that names the department becomes the main record; the earlier one without a department points to it.
    if(r.grp==='o'&&!unnamed(r)){const x=near.find(x=>x.n&&!x.same_as&&sameUnnamed(x,r));if(x){x.same_as=r.id;replaced.push({...x,main:r.id})}}
    r.added_at=at;stats.added++;fresh.push(r);byId.set(r.id,r);if(r.ukey)byKey.set(r.ukey,r);if(r.grp==='o')near.push(r)}
  const run=[],pick=cols=>cols.map(c=>"value->>'"+c+"' "+c).join(',');
  if(fresh.length)run.push(env.DB.prepare('INSERT OR IGNORE INTO records('+COLS+') SELECT '+pick(COLS)+' FROM json_each(?1)').bind(JSON.stringify(fresh)));
  run.push(...linkCopies(env,replaced,at));
  if(changed.length){run.push(env.DB.prepare('INSERT OR IGNORE INTO revisions(record_id,at,before) SELECT value->>\'id\',?2,value->>\'before\' FROM json_each(?1)').bind(JSON.stringify(before),at));
    const set=[...FACTS,'archive','origin','go_key','amount','amb'];run.push(env.DB.prepare('UPDATE records SET '+set.map(c=>c+'=j.'+c).join(',')+',changed_at=?2,ukey=CASE WHEN j.ukey IS NULL OR EXISTS(SELECT 1 FROM records o WHERE o.ukey=j.ukey AND o.id<>records.id) THEN records.ukey ELSE j.ukey END FROM (SELECT '+pick(['id','ukey',...set])+' FROM json_each(?1)) j WHERE records.id=j.id').bind(JSON.stringify(changed),at))}
  if(extra.length)run.push(env.DB.prepare("INSERT OR IGNORE INTO record_sources(record_id,source,ref,title,date,origin,archive,added_at) SELECT value->>'id',value->>'source',value->>'ref',value->>'title',value->>'date',value->>'origin',value->>'archive',?2 FROM json_each(?1)").bind(JSON.stringify(extra),at));
  if(names.length)run.push(env.DB.prepare('INSERT OR IGNORE INTO aliases(old_id,id) SELECT value->>0,value->>1 FROM json_each(?1)').bind(JSON.stringify(names)));
  if(run.length)stats.writes=written(await env.DB.batch(run));return stats;
}
// Points copies to their main record and keeps their addresses as further sources.
function linkCopies(env,copies,at){if(!copies.length)return [];const b=JSON.stringify(copies);return [env.DB.prepare("UPDATE records SET same_as=j.m FROM (SELECT value->>'n' n,value->>'main' m FROM json_each(?1)) j WHERE records.n=j.n").bind(b),env.DB.prepare("INSERT OR IGNORE INTO record_sources(record_id,source,ref,title,date,origin,archive,added_at) SELECT value->>'main',value->>'source',value->>'ref',value->>'title',value->>'date',value->>'origin',value->>'archive',?2 FROM json_each(?1)").bind(b,at)]}
// Reads stored subjects and references again after a rule here has improved, 500 rows at a time from number "after".
// Only what these rules work out is written (amount, order key, order or letter); official facts, dates and links are not touched.
// Safe to repeat: a second run finds nothing to write.
async function recheckRecords(env,after=0,size=500){
  const {results}=await env.DB.prepare("SELECT n,id,grp,kind,ref,dept,title,date,amount,amb,go_key,go_ref,ukey,source,origin,archive,same_as FROM records WHERE n>? AND grp IN ('o','g') ORDER BY n LIMIT ?").bind(after,size).all(),fixed=[],keys=[],copies=[];
  for(const r of results){const a=cleanGO({title:r.title}),year=r.date.slice(0,4),order=r.grp==='o',cut=str(r.go_ref).length>=299&&r.go_key?.slice(-4)<=year,now={ // a citation is stored up to 300 characters; a key read from the whole text is kept
      kind:order&&r.kind==='letter'&&isOrder(r.ref)?'go':r.kind,amount:a.amount??null,amb:a.amountAmbiguous?1:null,go_key:order?r.kind==='cited'?r.go_key:goKey(r.ref,year):cut?r.go_key:citedKey(r.go_ref,year)};
    if(Object.keys(now).some(k=>(r[k]??null)!==now[k]))fixed.push({n:r.n,...now});
    if(order&&!r.same_as&&now.go_key!==r.go_key){r.ukey=orderKey({...r,...now});keys.push([r.n,r.ukey])}
    Object.assign(r,now)}
  const orders=results.filter(r=>r.grp==='o'&&!r.same_as),near=await neighbours(env,orders),linked=new Set();
  for(const r of orders)for(const x of near){if(x.n===r.n||x.same_as||linked.has(x.id)||linked.has(r.id)||!sameListing(x,r))continue;
    // The entry with the full date stays, then the one stored first.
    const first=r.date.length===x.date.length?r.n<x.n:r.date.length>x.date.length,[main,copy]=first?[r,x]:[x,r];linked.add(copy.id);
    for(const y of [copy,...near.filter(y=>y.same_as===copy.id)])copies.push({...y,main:main.id})}
  const at=new Date().toISOString(),run=[];
  if(fixed.length)run.push(env.DB.prepare("UPDATE records SET kind=j.kind,amount=j.amount,amb=j.amb,go_key=j.go_key FROM (SELECT value->>'n' n,value->>'kind' kind,value->>'amount' amount,value->>'amb' amb,value->>'go_key' go_key FROM json_each(?1)) j WHERE records.n=j.n").bind(JSON.stringify(fixed)));
  if(keys.length)run.push(env.DB.prepare('UPDATE OR IGNORE records SET ukey=j.k FROM (SELECT value->>0 n,value->>1 k FROM json_each(?1)) j WHERE records.n=j.n').bind(JSON.stringify(keys)));
  run.push(...linkCopies(env,copies,at));
  return {read:results.length,changed:fixed.length,linked:copies.length,writes:run.length?written(await env.DB.batch(run)):0,next:results.at(-1)?.n??after,done:results.length<size};
}
