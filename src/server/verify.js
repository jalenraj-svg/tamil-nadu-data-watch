// Verification statuses and the queue that compares third-party facts with official documents.
// listed: an official list says so, the document itself is not compared yet. official: number, date, amount and subject were found in the official document.
// pending: only a third party says so. partial: some facts are confirmed, the others are not. conflict: sources, or the list and its document, differ.
// unavailable: the official document could not be reached. A link that opens is noted, but it never changes a status by itself.
const VSTATES=['listed','official','pending','partial','conflict','unavailable'],LARGE_AMOUNT=1e9,GIVE_UP=4,NEVER='9999';
const noSchema=e=>/no such (table|column)/i.test(e.message);
// One spelling for the many forms of one address: http or https, www, capitals in the host, a closing slash, %20.
function linkKey(url){try{const u=new URL(url);let p=u.pathname;try{p=decodeURIComponent(p)}catch{}return u.host.replace(/^www\./,'')+p.replace(/\s+/g,' ').replace(/\/+$/,'')+u.search}catch{return null}}
// How another source's facts stand to the main record: "conflict" for facts that differ, "added" for facts the main record does not state.
function compareFacts(main,x){const out={conflict:[],added:[]},put=(k,missing)=>out[missing?'added':'conflict'].push(k);
  if(x.date&&!main.date.startsWith(x.date))put('date',x.date.startsWith(main.date));
  if(x.amount!=null&&(main.amount==null||Math.abs(x.amount-main.amount)>=1))put('amount',main.amount==null);
  if(x.dept)if(main.dept==='Not stated')put('dept',true);
  return out}
// Only the facts worth keeping beside the main record, in a fixed order so that the same difference is never written twice.
function otherFacts(main,r){const x={date:r.date,amount:r.amb?null:r.amount??null,dept:r.dept==='Not stated'?null:canonDept(r.dept)},c=compareFacts(main,x);return Object.fromEntries([...c.conflict,...c.added].sort().map(k=>[k,x[k]]))}
const notesOf=q=>{try{return Object.entries(JSON.parse(q?.result||'{}')).filter(([k])=>k[0]!=='_')}catch{return []}};
// The state that other sources give to a record, or null when they agree with it.
function noted(main,notes){const all=notes.map(([,x])=>compareFacts(main,x)),of=k=>[...new Set(all.flatMap(c=>c[k]))];const conflict=of('conflict'),added=of('added');return conflict.length?{status:'conflict',fields:conflict}:added.length&&!isThird(main)?{status:'partial',fields:added}:null}
// The answer for one record or tender. q is its row in the queue, when known. fields: the facts that differ, or are not confirmed yet.
function verification(r,q=null){
  if(r.verification)return r.verification;
  const third=!!r.tender_id||isThird(r),status=['partial','conflict','unavailable'].includes(r.vstate)?r.vstate:third?'pending':'listed',out={status};
  if(q?.checked_at)out.linkOpenedAt=q.checked_at;
  if(q&&(status==='conflict'||status==='partial')){const notes=notesOf(q),n=noted(r,notes);if(n?.status===status){out.fields=n.fields;out.values=notes.flatMap(([origin,x])=>n.fields.filter(k=>x[k]!=null).map(field=>({field,value:x[field],origin})))}}
  return out;
}
// True when the only difference is the number, and a person has read the same number in the original.
function settledNumber({c,person,date}){const k=JSON.parse(c);return !!(person&&k.docRef&&k.f?.ref==='differs'&&!Object.entries(k.f).some(([n,v])=>n!=='ref'&&v!=='ok'&&v!=='none')&&goKey(person,String(date).slice(0,4))===goKey(k.docRef,String(date).slice(0,4)))}
// Adds the comparison with the document (scripts/check-documents.mjs), when it was made for the record as it stands now.
// "docRef" in the reviewed notes means that a person read the number in the original: the list's number is then the known mistake, not an open question.
function withDocument(v,x,rev,ref,date){const c=x.check;if(!c||c.stale||c.rev!==rev||c.s==='unread')return v;
  const settled=x.docRef&&c.f.ref==='differs'&&goKey(x.docRef,date.slice(0,4))===goKey(c.docRef,date.slice(0,4)),f=settled?{...c.f,ref:'ok'}:c.f,all=Object.values(f),s=all.includes('differs')?'conflict':all.every(k=>k==='ok'||k==='none')?'official':'partial';
  return {...v,status:v.status==='conflict'?'conflict':s,facts:f,checkedAt:c.on,method:c.m,...(c.docRef?{documentRef:c.docRef}:{}),...(c.docDate?{documentDate:c.docDate}:{}),...(settled?{listRef:ref}:{})}}
// Financial results are separate from the official index and apply only to the exact revision of that
// index record. No overwrite of records.amount (nor an extra row). Only a page-attributed, explicit
// sanction found after matching the document's identity can fill a missing single amount.
function checkedFinancial(r,x,rev){
  const c=x.check,f=c?.financial;
  if(r.kind!=='go'||r.amount!=null||!officialLink(r.source)||!c||c.stale||c.rev!==rev||c.s==='unread'||!f)return null;
  const pages={pagesChecked:f.pagesChecked,pagesTotal:f.pagesTotal};
  if(f.status==='found'&&c.f?.ref==='ok'&&c.f?.date==='ok'&&c.f?.subject==='ok'&&c.f?.amount==='ok'&&
    c.s!=='conflict'&&Number.isSafeInteger(f.value)&&f.value>0&&Number.isInteger(f.page)&&f.page>0&&
    (!f.pagesTotal||f.page<=f.pagesTotal)&&['text','ocr'].includes(f.method)&&['sanction','financial-sanction'].includes(f.kind)){
    const items=f.items;
    if(r.amb&&(!Array.isArray(items)||items.length<1||items.length>2||f.kind!=='financial-sanction'))return {status:'review',...pages};
    if(items&&(!Array.isArray(items)||items.length<1||items.length>2||!items.every(a=>['financial-sanction','administrative-sanction'].includes(a.kind)&&Number.isSafeInteger(a.value)&&a.value>0&&Number.isInteger(a.page)&&a.page>0&&(!f.pagesTotal||a.page<=f.pagesTotal)&&['text','ocr'].includes(a.method))||!items.some(a=>a.kind===f.kind&&a.value===f.value&&a.page===f.page)||new Set(items.map(a=>a.kind)).size!==items.length||items.length===1&&subjectFinancial(r.title)?.primary.value!==f.value))return {status:'review',...pages};
    return {status:'found',value:f.value,page:f.page,method:f.method,kind:f.kind,type:f.type,evidence:str(f.evidence).slice(0,100),...(items?{items}:{}),...pages};
  }
  return {status:['not_found','partial','review'].includes(f.status)?f.status:'review',...pages};
}
// Priority announcements first, then orders missing a single amount (newest first), then the existing
// comparison queue. A legacy comparison without financial extraction is eligible for one new pass.
const MISSING_FINANCIAL="r.kind='go' AND r.amount IS NULL";
// Extraordinary Gazette entries are compared by scripts/check-gazette.mjs instead. A document that could not be read is tried again after 3, 6, 12 … days.
// Match the URL path before query or fragment, not a .pdf appearing inside query parameters.
// SQLite LIKE is case-insensitive for ASCII, so .PDF remains eligible.
const CHECKABLE="r.kind IN ('go','letter') AND r.same_as IS NULL AND length(r.date)=10 AND substr(r.source,1,min(instr(r.source||'?', '?'),instr(r.source||'#', '#'))-1) LIKE 'https://%.pdf'";
// The list is long enough for several runs between two rebuilds. Only as many rows are worked out as the list takes.
const CHECK_LIST=600;
async function documentsToCheck(env,most=CHECK_LIST){
  const first=((await readCache(env,'priority'))?.data?.results||[]).map(r=>r.id),today=todayIST();
  const {results}=await env.DB.prepare("SELECT r.* FROM records r WHERE "+CHECKABLE+" AND (r.extra IS NULL OR json_extract(r.extra,'$.check') IS NULL OR json_extract(r.extra,'$.check.next')<=?1 OR substr(r.changed_at,1,10)>=date(json_extract(r.extra,'$.check.on'),'-1 day') AND r.changed_at IS NOT json_extract(r.extra,'$.check.at') OR ("+MISSING_FINANCIAL+" AND json_extract(r.extra,'$.check.s')<>'unread' AND json_extract(r.extra,'$.check.financial') IS NULL)) ORDER BY r.id IN (SELECT value FROM json_each(?2)) DESC,("+MISSING_FINANCIAL+") DESC,coalesce(r.amount,0) DESC,r.grp='g',r.date DESC,r.n LIMIT ?3").bind(today,JSON.stringify(first),most+100).all(),out=[];
  for(const r of results){if(out.length>=most)break;if(!officialLink(r.source))continue;
    const x=r.extra?JSON.parse(r.extra).check:null,s=shape(r,false,false);if(x&&!x.stale&&x.s!=='unread'&&x.rev===s.rev&&!(s.recordType==='go'&&s.amount==null&&!x.financial))continue;
    out.push(Object.fromEntries(['id','ref','title','date','amount','amountAmbiguous','recordType','edition','issueNumber','source','rev'].filter(k=>s[k]!=null).map(k=>[k,k==='ref'?s.verification.listRef||s.ref:s[k]])))}
  return out;
}
// Stores new comparisons, one write for each record whose result changed. A record that was added or changed around the day of its check (days here are Indian, the stored times are UTC) keeps
// the time of that change ("at") when the comparison is of its present version, or it would stay in the list above for ever.
// The list leads and finds each record by its id: joined the other way round, every comparison reads the whole table (tests/plans.mjs).
async function storeChecks(env,rows,missing=new Set()){
  if(!rows.length)return 0;const old=new Map((await env.DB.prepare("SELECT r.* FROM json_each(?1) v CROSS JOIN records r ON r.id=v.value").bind(JSON.stringify([...new Set(rows.map(r=>r.id))])).all()).results.map(r=>[r.id,r])),list=[];
  for(const row of rows){
    const {id,...c}=row,r=old.get(id);if(!r){missing.add(row);continue}const k=(r.extra?JSON.parse(r.extra).check:null)||{},{at,...same}=k;
    const current=shape(r,false,false).rev;
    // A new comparison may arrive before a replacement under the same ID. Track
    // individual rows so retrying this revision does not queue every older one.
    if(c.rev!==current){
      // Two replacements on the same day have no reliable time ordering.
      if(c.rev&&(k.stale||k.rev!==current||k.on<=c.on))missing.add(row);
      continue;
    }
    if(!k.stale&&k.rev===current&&(k.on>c.on||k.on===c.on&&(
      k.s==='conflict'&&c.s!=='conflict'||k.s!=='unread'&&c.s==='unread')))continue;
    if(c.s==='unread'?!k.stale&&k.rev===current&&k.on===c.on:JSON.stringify(same)===JSON.stringify(c))continue;
    if(c.s==='unread'){c.tries=(k.rev===current?k.tries||0:0)+1;c.next=nextDay(c.on,Math.min(60,3*2**(c.tries-1)))}
    else if((r.changed_at||'').slice(0,10)>=nextDay(c.on,-1)&&shape(r,false,false).rev===c.rev)c.at=r.changed_at;
    list.push({id,c,previous:r.extra?JSON.parse(r.extra).check||null:null})}
  if(!list.length)return 0;
  return written(await env.DB.prepare("UPDATE records SET extra=json_set(coalesce(records.extra,'{}'),'$.check',json(j.c)) FROM (SELECT value->>'id' id,value->'c' c,value->>'previous' previous FROM json_each(?1)) j WHERE records.id=j.id AND json_extract(records.extra,'$.check') IS j.previous AND records.extra IS NOT json_set(coalesce(records.extra,'{}'),'$.check',json(j.c))").bind(JSON.stringify(list)).run())}
// The same with the date of the last check and the differing facts, for a record's own page.
async function verificationOf(env,r){let q=null;try{q=await env.DB.prepare('SELECT checked_at,result FROM verify_queue WHERE record_id=?').bind(r.id).first()}catch(e){if(!noSchema(e))throw e}return verification(r,q)}
// 0 priority announcements, 1 large amounts and conflicts, 2 awards, 3 the rest. The party in office is never an input.
const verifyPrio=r=>r.prio??(priorityOf({...r,edition:r.edition||r.kind}).score>=4?0:r.amount>=LARGE_AMOUNT?1:/award/.test(r.kind||'')?2:3);
// A record is queued once; only a higher importance changes its row.
const enqueueStatement=(env,rows,at)=>env.DB.prepare("INSERT INTO verify_queue(record_id,reason,prio,due) SELECT value->>0,value->>1,value->>2,?2 FROM json_each(?1) WHERE true ON CONFLICT(record_id) DO UPDATE SET prio=excluded.prio WHERE excluded.prio<verify_queue.prio").bind(JSON.stringify(rows.map(r=>{const p=verifyPrio(r);return [r.id,r.reason||(r.origin&&isThird(r)?'third':['priority','amount'][p]||'check'),p]})),at);
async function enqueueVerify(env,rows){if(!rows.length)return 0;try{return written(await enqueueStatement(env,rows,new Date().toISOString()).run())}catch(e){if(noSchema(e))return 0;throw e}}
// Notes what other sources say. The record is checked again only when something new was said.
function noteStatements(env,notes,at){
  if(!notes.length)return [];const b=JSON.stringify(notes);
  return [env.DB.prepare("UPDATE records SET vstate=j.v FROM (SELECT value->>'id' id,value->>'v' v,value->>'force' f FROM json_each(?1)) j WHERE records.id=j.id AND records.vstate IS NOT j.v AND (j.f OR j.v='conflict' OR j.v='partial' AND records.vstate IS NULL)").bind(b),
    env.DB.prepare("INSERT INTO verify_queue(record_id,reason,prio,due,result) SELECT value->>'id','differs',1,?2,json_object(value->>'origin',json(value->'x')) FROM json_each(?1) WHERE value->>'keep' ON CONFLICT(record_id) DO UPDATE SET due=excluded.due,prio=min(verify_queue.prio,excluded.prio),result=(SELECT json_set(coalesce(verify_queue.result,'{}'),'$.\"'||key||'\"',json(value)) FROM json_each(excluded.result)) WHERE (SELECT json_extract(coalesce(verify_queue.result,'{}'),'$.\"'||key||'\"') IS NOT value FROM json_each(excluded.result))").bind(b,at)];
}
// main keeps its facts; r is another source for the same record.
function noteFor(main,r,force=false){const x=otherFacts(main,r),n=noted(main,[[r.origin,x]]),some=Object.keys(x).length>0;return some||force||main.vstate?{id:main.id,v:n?.status||null,force:force?1:0,origin:r.origin,x,keep:some||main.vstate?1:0}:null}
// Opens the official document or list. "gone" only for a clear answer; slow or blocking sites are "failed" and never count against a fact.
async function checkLink(url){
  try{const x=await fetch(url,{method:'HEAD',headers:{'User-Agent':AGENT},signal:AbortSignal.timeout(8000)});
    if(x.status===404||x.status===410)return 'gone';
    return x.ok&&(!x.url||officialLink(x.url))&&!(/\.pdf$/i.test(new URL(url).pathname)&&/^text\/html/i.test(x.headers.get('content-type')||''))?'ok':'failed'}catch{return 'failed'}
}
// A few due records: compared with the official records already stored, then the official link is opened. Each row is claimed first,
// so two runners never do the same work, and a run that is cut off is repeated after ten minutes.
async function runVerify(env,limit=20){
  const done={checked:0,changed:0,writes:0,bytes:0},now=new Date().toISOString(),token=later(600000)+'#'+crypto.randomUUID();limit=whole(limit,1,20,20);let rows;
  try{
    done.writes+=await enqueueVerify(env,((await readCache(env,'priority'))?.data?.results||[]).map(r=>({...r,prio:0,reason:'priority'})));
    const ids=JSON.stringify((await env.DB.prepare('SELECT record_id FROM ('+[0,1,2,3].map(p=>'SELECT * FROM (SELECT record_id,prio,due FROM verify_queue WHERE prio='+p+' AND due<=?1 AND (claimed_until IS NULL OR claimed_until<?1) ORDER BY due LIMIT '+limit+')').join(' UNION ALL ')+') ORDER BY prio,due LIMIT '+limit).bind(now).all()).results.map(r=>r.record_id));
    if(ids==='[]')return done;
    done.writes+=written(await env.DB.prepare('UPDATE verify_queue SET claimed_until=?2 WHERE record_id IN (SELECT value FROM json_each(?1)) AND due<=?3 AND (claimed_until IS NULL OR claimed_until<?3)').bind(ids,token,now).run());
    rows=(await env.DB.prepare('SELECT q.record_id,q.tries,q.result,q.checked_at,r.* FROM json_each(?1) j CROSS JOIN verify_queue q ON q.record_id=j.value LEFT JOIN records r ON r.id=q.record_id WHERE q.claimed_until=?2').bind(ids,token).all()).results;
  }catch(e){if(noSchema(e))return done;throw e}
  const live=rows.filter(r=>r.id&&!r.same_as),third=live.filter(isThird),near=third.length?(await candidates(env,third)).filter(x=>!isThird(x)&&!x.same_as):[],alike=lookup(near),linked=[],notes=[],ends=[],failures={},queue=[];
  for(const r of rows){
    // Merged into another record since it was queued, or gone from the table: nothing left to check.
    if(!r.id||r.same_as){ends.push({id:r.record_id,due:NEVER,tries:0});continue}
    const main=isThird(r)&&bestMatch(alike(r),r);
    if(main){linked.push(copyOf(r,main));const n=noteFor(main,r);if(n)notes.push(n);ends.push({id:r.id,due:NEVER,tries:0,link:'merged',at:now});done.changed++;continue}
    queue.push(r)}
  const states=[],finish=(r,link)=>{
    const third=isThird(r),n=noted(r,notesOf(r)),bad=link==='gone'||link==='failed',tries=bad?r.tries+1:0,gap=bad?Math.min(30,2**r.tries):Math.min(360,Math.max(30,r.checked_at?2*(Date.now()-Date.parse(r.checked_at))/DAY:0));
    // An official fact stays official while its site is merely slow; only a document that is clearly gone, several times, changes that.
    const lost=bad&&tries>=GIVE_UP&&(third||link==='gone'),v=n?.status==='conflict'?'conflict':lost?'unavailable':bad?(r.vstate==='conflict'?null:r.vstate):n?.status||null;
    if((v??null)!==(r.vstate??null)){states.push({id:r.id,v:v??null,force:1});done.changed++}
    ends.push({id:r.id,due:later(gap*DAY),tries,link,...(bad?{}:{at:now})})};
  await Promise.all(Array.from({length:4},async()=>{for(let r;r=queue.shift();){
    const url=[r.source,r.archive].find(officialLink);if(!url){finish(r,'none');continue}
    const host=new URL(url).hostname;
    // Two failures mean the site is struggling: the others are left for later without counting as tried.
    if(failures[host]>=2){ends.push({id:r.id,due:later(6*3600000),tries:r.tries});continue}
    const link=await checkLink(url);if(link==='failed')failures[host]=(failures[host]||0)+1;finish(r,link)}}));
  done.checked=ends.filter(e=>e.link).length;done.bytes=rows.length*10000;
  const run=[...linkCopies(env,linked,now),...noteStatements(env,[...notes,...states],now),
    env.DB.prepare("UPDATE verify_queue SET due=j.due,tries=j.tries,claimed_until=NULL,checked_at=coalesce(j.at,checked_at),result=CASE WHEN j.link IS NULL THEN result ELSE json_set(coalesce(result,'{}'),'$._link',j.link) END FROM (SELECT value->>'id' id,value->>'due' due,value->>'tries' tries,value->>'link' link,value->>'at' at FROM json_each(?1)) j WHERE verify_queue.record_id=j.id AND claimed_until=?2").bind(JSON.stringify(ends),token)];
  done.writes+=written(await env.DB.batch(run));return done;
}
