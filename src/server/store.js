const COLS=['id','grp','kind','ref','dept','title','date','issue','amount','amb','source','archive','origin','go_key','go_ref','ukey','added_at'];
const STORED='n,id,grp,kind,ref,dept,title,date,amount,amb,source,go_ref,archive,origin,go_key,ukey,same_as'.split(',').map(c=>'r.'+c).join(',');
// Columns of the search table: naming one in an update writes its entry again.
const TEXTS=['ref','dept','title','go_ref'];
const FACTS=['ref','dept','title','date','source','go_ref'];
const PORTAL_ORDER_FIELDS=[...FACTS,'amount','amb'];
const portalOrder=r=>r.origin==='portal'&&r.grp==='o'&&(r.kind==='go'||r.kind==='letter');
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
// Some official lists do not name the department that issued an order: they say nothing, name the directorate that reprints it, or use a short
// or former name ("Agriculture"). Such an entry is another order's copy only when series, number and full date are the same and at least two
// words and half of the shorter subject agree. A short name must begin the full one and not be a department itself ("Public", "Public Works").
const unnamed=r=>r.dept==='Not stated',reprinted=r=>unnamed(r)||/\(Directorate\)$/.test(r.dept),deptRank=r=>reprinted(r)?0:DEPT_KEYS.has(slug(canonDept(r.dept)))?2:1;
const shortFor=(a,b)=>{const x=slug(canonDept(a.dept)),y=slug(canonDept(b.dept));return x.length>5&&y.startsWith(x+'-')};
// Which of two entries says more: the department first, then the full date.
const fullness=r=>2*deptRank(r)+(r.date.length===10?1:0);
function sameUnnamed(a,b){const x=deptRank(a),y=deptRank(b);if(x===y||!a.go_key||a.go_key!==b.go_key||a.go_key.startsWith('x-')||a.date!==b.date||a.date.length<10)return false;return (!x||!y||(x<y?shortFor(a,b):shortFor(b,a)))&&subjectsAgree(a,b)}
async function otherDepts(env,rows){const l=rows.filter(r=>r.go_key&&!r.go_key.startsWith('x-')&&r.date.length===10).map(r=>[r.go_key,r.date,r.dept]);
  if(!l.length)return [];return (await env.DB.prepare("SELECT "+STORED+" FROM json_each(?1) j CROSS JOIN records r ON r.go_key=j.value->>0 WHERE r.date=j.value->>1 AND r.grp='o' AND r.dept<>j.value->>2").bind(JSON.stringify(l)).all()).results}
// Clearly two records: other numbers, or dates that exclude each other.
const refNumber=r=>r.go_key?r.go_key.split('-')[1]:str(r.ref).match(/\d+/)?.[0];
function apart(a,b){const x=refNumber(a),y=refNumber(b);return known(a)&&known(b)&&a.go_key!==b.go_key||!!x&&!!y&&Number(x)!==Number(y)||!(a.date.startsWith(b.date)||b.date.startsWith(a.date))}
// Two official lists may show one file, for example a department's own page and the portal. It is one record when nothing sets the entries apart
// and the subjects agree. A Gazette file holds many notices, so this is never used for the Gazette or the orders it cites.
function sameFile(a,b){return a.grp===b.grp&&a.grp!=='g'&&a.kind!=='cited'&&b.kind!=='cited'&&/\.pdf$/i.test(linkKey(a.source)||'')&&linkKey(a.source)===linkKey(b.source)&&!apart(a,b)&&(subjectsAgree(a,b)||wholeTitle(a.title)===wholeTitle(b.title))}
// Facts are compared without regard to spacing, and links without regard to http, www or %20: another spelling is not a change.
const plainFact=(k,v)=>typeof v!=='string'?v??null:k==='source'?linkKey(v)||v:v.normalize('NFC').replace(/\s+/g,' ').trim();
const differs=(k,a,b)=>(a??null)!==(b??null)&&plainFact(k,a)!==plainFact(k,b);
// Several notices of one Gazette issue and part are told apart by their place in the list. When a notice is added before them the places move:
// each notice then keeps the address it was stored under. A notice listed twice, alike in every fact and with one file, is stored once.
function keepPlaces(records,byId){
  const sets=new Map(),content=r=>[wholeTitle(r.title),str(r.go_ref),canonDept(r.dept),linkKey(r.source)].join('|');
  for(const r of records){const base=r.grp==='g'&&r.id.match(/^(gazette-extra-.+)-\d+$/)?.[1];if(base)sets.has(base)?sets.get(base).push(r):sets.set(base,[r])}
  for(const l of sets.values()){if(l.length<2)continue;
    const free=new Set(l.map(r=>r.id)),own=r=>{const e=byId.get(r.id);return e&&content(e)===content(r)},moved=l.filter(r=>own(r)?!free.delete(r.id):true),rest=[];
    for(const r of moved){const id=[...free].find(id=>byId.has(id)&&content(byId.get(id))===content(r));if(id){r.id=id;free.delete(id)}else rest.push(r)}
    for(const r of rest)if(free.has(r.id))free.delete(r.id);else r.id=null;
    for(const r of rest)if(!r.id){r.id=[...free][0];free.delete(r.id)}
    const first=new Map();for(const r of [...l].sort((a,b)=>!!byId.get(b.id)-!!byId.get(a.id))){const c=content(r);if(!first.has(c))first.set(c,r.id);else if(!byId.has(r.id))r.copy=first.get(c)}}
}
// Stored orders of the same department and day (or year, where only that is known).
async function neighbours(env,rows){const spans=new Set();for(const r of rows){if(!r.go_key)continue;const y=r.date.slice(0,4);spans.add(JSON.stringify([r.dept,y,r.date.length===4?y+'-99':y]));if(r.date.length>4)spans.add(JSON.stringify([r.dept,r.date,r.date]))}
  if(!spans.size)return [];return (await env.DB.prepare("SELECT "+STORED+" FROM json_each(?1) j CROSS JOIN records r ON r.dept=j.value->>0 AND r.date BETWEEN j.value->>1 AND j.value->>2 WHERE r.grp='o'").bind('['+[...spans].join(',')+']').all()).results}
// Is this the same record, listed by a source of another kind? Needs the official number with department and year, the Gazette reference
// with its date, or the document's own address. The subjects must agree too, and different numbers always mean different records.
// A similar subject or an equal amount alone is never enough.
const known=r=>r.go_key&&!r.go_key.startsWith('x-');
const sameLink=(a,b)=>{const x=linkKey(a.source);return !!x&&x===linkKey(b.source)&&x!==linkKey(a.archive)&&x!==linkKey(b.archive)};
function subjectsAgree(a,b){const x=titleWords(a.title),y=titleWords(b.title);let n=0;for(const w of x)if(y.has(w))n++;return n>=2&&n/Math.min(x.size,y.size)>=.5}
function sameRecord(a,b){
  if(a.grp!==b.grp)return false;const link=sameLink(a,b);
  if(known(a)&&known(b)){if(a.go_key!==b.go_key)return false;const dept=canonDept(a.dept)===canonDept(b.dept);return dept&&link||(dept||unnamed(a)||unnamed(b)||link)&&subjectsAgree(a,b)}
  if(a.go_key&&b.go_key&&a.go_key.split('-').slice(1).join()!==b.go_key.split('-').slice(1).join())return false;
  return (link||a.grp==='g'&&a.date.length===10&&a.date===b.date&&slug(a.ref)===slug(b.ref))&&subjectsAgree(a,b)}
// The stored record of another source that r belongs to: the most reliable one, then the one with the same date. In doubt, none.
function bestMatch(list,r){
  let l=list.filter(x=>x.id!==r.id&&!x.same_as&&x.origin!==r.origin&&(isThird(x)||isThird(r))&&sameRecord(x,r));if(l.length<2)return l[0];
  const top=Math.max(...l.map(x=>trustOf(x.origin)));l=l.filter(x=>trustOf(x.origin)===top);if(l.length>1)l=l.filter(x=>x.date===r.date);return l.length===1?l[0]:undefined}
// Official records take their address from the file name, so a file can be found without an index on links.
const LISTED=['','tnpcb','dte','cma'],idsOf=(url,sources)=>{const f=slug(docName(str(url).replace(/\/+$/,''))),path=linkKey(url)?.match(/\/document\/(.+)\.pdf$/i)?.[1];return f&&officialLink(url)?[...new Set([...sources.map(s=>'go-'+(s?s+'-':'')+f),'act-'+f,'doc-'+f,...(path?['doc-'+slug(path).slice(0,100)]:[])])].flatMap(p=>[[p,p],[p+'-',p+'.']]):[]};
const fileIds=url=>idsOf(url,LISTED);
// Entries of other official lists for the same files. The portal's numbered orders are found by their number, so they are not looked up here.
async function sameFiles(env,rows){
  const added=Object.keys(SOURCES).filter(k=>SOURCES[k].type==='official'&&!['portal','gazette',...LISTED].includes(k)),ids=rows.filter(r=>!isThird(r)&&r.grp!=='g'&&r.kind!=='cited'&&(r.origin!=='portal'||!known(r))).flatMap(r=>idsOf(r.source,[...LISTED,...added].filter(k=>k!==r.origin)));
  if(!ids.length)return [];return (await env.DB.prepare('SELECT DISTINCT '+STORED+' FROM json_each(?1) j CROSS JOIN records r ON r.id BETWEEN j.value->>0 AND j.value->>1').bind(JSON.stringify(ids)).all()).results.filter(x=>!isThird(x)&&!x.same_as)}
// Stored rows that may be the same record as one of these, found through indexes only.
async function candidates(env,rows,schema=true){
  const keys=rows.filter(r=>r.grp==='o'&&known(r)).map(r=>r.go_key),links=rows.map(r=>linkKey(r.source)).filter(Boolean),files=rows.filter(isThird).flatMap(r=>fileIds(r.source)),days=rows.filter(r=>r.grp==='g'&&r.date.length===10).map(r=>r.date),run=[];
  const ask=(list,join)=>{if(list.length)run.push(env.DB.prepare('SELECT '+STORED+(schema?',r.vstate':'')+' FROM json_each(?1) j CROSS JOIN records r ON '+join).bind(JSON.stringify([...new Set(list)])))};
  ask(keys,"r.go_key=j.value WHERE r.grp='o'");if(schema)ask(links,'r.link_key=j.value');ask(files,'r.id BETWEEN j.value->>0 AND j.value->>1');ask(days,"r.grp='g' AND r.date=j.value");
  if(!run.length)return [];return [...new Map((await env.DB.batch(run)).flatMap(x=>x.results).map(x=>[x.id,x])).values()]}
// The candidates that share a number, a file or a Gazette day with a row, so that long lists are not compared pair by pair.
function lookup(list){const m=new Map(),keys=r=>[known(r)&&'k'+r.go_key,'l'+linkKey(r.source),r.grp==='g'&&'d'+r.date].filter(Boolean);for(const x of list)for(const k of keys(x))m.has(k)?m.get(k).push(x):m.set(k,[x]);return r=>[...new Set(keys(r).flatMap(k=>m.get(k)||[]))]}
// Whether the verification columns exist yet, and whether any third-party record is stored. One row is read.
async function thirdStored(env){try{return {schema:true,any:(await env.DB.prepare('SELECT 1 x FROM records WHERE link_key IS NOT NULL LIMIT 1').all()).results.length>0}}catch(e){if(noSchema(e))return {schema:false,any:false};throw e}}
// A lower source as a copy of its main record. Where both name the same file, the lower source's own page is the further link.
const copyOf=(x,main)=>({...x,main:main.id,release:1,source:linkKey(x.source)===linkKey(main.source)?x.archive:x.source});
// Every row is compared with what is stored first. Identical rows cost nothing, changed facts are corrected with the old
// values kept in "revisions", and a second listing of a known order becomes an extra source instead of a second record.
// Ordinary issues can repeat a section, and even share a PDF across different subjects.
// Reserve every existing address before assigning a suffix to an insertion.
const partIdentity=r=>JSON.stringify([r.date.slice(0,4),r.ref,r.title,r.go_ref||'',r.source,r.origin]);
async function partNeighbours(env,rows){
  const parts=rows.filter(r=>r.kind==='part');
  if(!parts.length)return [];
  const years=[...new Set(parts.map(r=>r.date.slice(0,4)))].sort();
  return (await env.DB.prepare("SELECT "+STORED+" FROM records r WHERE grp='g' AND kind='part' AND date BETWEEN ?1 AND ?2 AND ref IN (SELECT value FROM json_each(?3)) ORDER BY n")
    .bind(years[0],years.at(-1)+'-12-31',JSON.stringify([...new Set(parts.map(r=>r.ref))])).all()).results;
}
function assignParts(rows,known){
  const used=new Map(known.map(r=>[r.id,r])),ids=new Map(known.map(r=>[r.date+partIdentity(r),r.id]));
  for(const r of rows){
    if(r.kind!=='part')continue;
    const key=r.date+partIdentity(r);
    if(ids.has(key)){r.id=ids.get(key);continue}
    const base=r.id.replace(/-n\d+$/,'');
    for(let i=2;used.has(r.id);i++)r.id=base+'-n'+i;
    ids.set(key,r.id);used.set(r.id,r);
  }
}
// A conflicting listing stays addressable. Neither listed date is independently verified.
function reconcileParts(env,rows,at){
  const first=new Map(),duplicates=[];
  for(const r of rows){
    if(r.kind!=='part'||r.same_as)continue;
    const key=partIdentity(r),main=first.get(key);
    if(!main)first.set(key,r);
    else if(r.id!==main.id&&r.date!==main.date)duplicates.push({...r,main:main.id});
  }
  if(!duplicates.length)return [];
  const ids=JSON.stringify(duplicates.map(r=>[r.id,r.main]));
  return [
    env.DB.prepare("UPDATE records SET same_as=j.main FROM (SELECT value->>0 id,value->>1 main FROM json_each(?1)) j WHERE records.id=j.id AND records.same_as IS NULL").bind(ids),
    env.DB.prepare("UPDATE records SET extra=json_set(coalesce(extra,'{}'),'$.dateConflict',1) WHERE id IN (SELECT value->>1 FROM json_each(?1)) AND json_extract(extra,'$.dateConflict') IS NOT 1").bind(ids),
    env.DB.prepare(ADD_SOURCES).bind(JSON.stringify(duplicates.map(r=>({...r,id:r.main,source:r.archive}))),at)
  ];
}
async function storeRecords(env,records,again=false){
  const stats={added:0,updated:0,unchanged:0,duplicates:0,writes:0};if(!records.length)return stats;
  for(const r of records)if(r.grp==='o'){r.ukey=orderKey(r);if(!r.alt){r.alt=slug(r.ref)+'-'+r.date;r.ownAlt=true}}
  const parts=await partNeighbours(env,records);
  assignParts(records,parts);
  const {schema,any}=await thirdStored(env),mixed=any||records.some(isThird);if(mixed)records=[...records].sort((a,b)=>trustOf(b.origin)-trustOf(a.origin));
  const ids=JSON.stringify(records.flatMap(r=>[r.id,...(r.alt?[r.id+'-'+r.alt]:[]),r.id+'-'+r.origin,...(portalOrder(r)?[r.id+'-dept-'+slug(canonDept(r.dept))]:[])])),keys=JSON.stringify([...new Set(records.map(r=>r.ukey).filter(Boolean))]);
  const stored=STORED+(schema?',r.vstate':''),{results}=await env.DB.prepare('SELECT '+stored+' FROM records r WHERE id IN (SELECT value FROM json_each(?1)) UNION SELECT '+stored+' FROM records r WHERE ukey IN (SELECT value FROM json_each(?2))').bind(ids,keys).all();
  const byId=new Map(results.map(x=>[x.id,x])),byKey=new Map(results.filter(x=>x.ukey).map(x=>[x.ukey,x])),at=new Date().toISOString(),fresh=[],changed=[],before=[],extra=[],names=[],replaced=[],one=x=>{const y=byId.get(x.id);if(!y){byId.set(x.id,x);return x}return Object.assign(y,x)},unseen=(keepPlaces(records,byId),records.filter(r=>{const e=byId.get(r.id);return r.grp!=='g'&&(!e||e.same_as&&e.origin!==r.origin)&&!byKey.has(r.ukey)})),orders=unseen.filter(r=>r.grp==='o'),near=[...await neighbours(env,orders),...await otherDepts(env,orders)].map(one),files=(await sameFiles(env,unseen)).map(one),cross=(mixed?await candidates(env,records.filter(r=>{const e=byId.get(r.id);return !e||e.same_as||trustOf(e.origin)!==trustOf(r.origin)}),schema):[]).map(one),alike=lookup(cross),notes=[],queue=[],added=new Set(),note=(main,r,force)=>{const n=noteFor(main,r,force);if(n)notes.push(n)};
  // A copy always leads to its main record, also when that one became a copy itself. "was" remembers what the database says now.
  const absent=[...new Set([...byId.values()].map(x=>x.same_as).filter(id=>id&&!byId.has(id)))];if(absent.length)for(const x of (await env.DB.prepare('SELECT '+stored+' FROM json_each(?1) j CROSS JOIN records r ON r.id=j.value').bind(JSON.stringify(absent)).all()).results)one(x);
  const listedIds=new Set(records.map(r=>r.id)),byOrder=new Map();
  for(const r of records)if(r.ukey)byOrder.set(r.ukey,(byOrder.get(r.ukey)||0)+1);
  const was=new Map([...byId.values()].map(x=>[x.id,x.same_as||null])),mainOf=x=>{x=byId.get(x.id)||x;for(let i=0;x.same_as&&i<9&&byId.has(x.same_as);i++)x=byId.get(x.same_as);return x};
  for(const r of records){
    r.link_key=isThird(r)?linkKey(r.source):null;let e=byId.get(r.id),same=null;
    // One address used by sources of different reliability: the same record when file or number agree, otherwise the later one gets its own address.
    if(e&&!e.same_as&&trustOf(e.origin)!==trustOf(r.origin)){
      if(!(known(e)&&known(r)&&e.go_key!==r.go_key)&&sameLink(e,r)||sameRecord(e,r)){
        if(trustOf(r.origin)<trustOf(e.origin))same=e;
        else{ // the official entry takes over the row; the earlier values and link are kept
          stats.updated++;changed.push(r);before.push({id:r.id,before:JSON.stringify(Object.fromEntries([...FACTS,'amount','origin'].filter(k=>(e[k]??null)!==(r[k]??null)).map(k=>[k,e[k]])))});
          r.n=e.n;const c=copyOf(e,r);extra.push({...c,id:r.id});note(r,e,true);byId.set(r.id,r);continue}
      }else{r.id+='-'+r.origin;e=byId.get(r.id)}}
    // The address belongs to a copy from another source: this entry is compared like any other, under its own address.
    else if(e?.same_as&&e.origin!==r.origin){r.id+='-'+r.origin;e=byId.get(r.id)}
    // Different departments can publish the same basename, number and date in separate folders.
    if(e&&portalOrder(e)&&portalOrder(r)&&canonDept(e.dept)!==canonDept(r.dept)&&!sameLink(e,r)){
      r.id+='-dept-'+slug(canonDept(r.dept));e=byId.get(r.id);
    }
    // Only a complete, single listing from the same portal page can replace an absent file.
    const prior=byKey.get(r.ukey);
    if(!e&&r.completeList&&prior&&!prior.same_as&&portalOrder(prior)&&prior.archive===r.archive&&
       !listedIds.has(prior.id)&&byOrder.get(r.ukey)===1&&sameOrder(prior,r)&&
       ['source','title','amount','amb'].some(k=>differs(k,prior[k],r[k]))){
      names.push([r.id,prior.id]);r.id=prior.id;e=prior;
      if(differs('source',prior.source,r.source))extra.push({...prior});
      byId.set(r.id,r);
      if(differs('amount',e.amount,r.amount))r.revisedAmount=true;
    }
    // One file listed for two different orders: the second order gets its own address.
    if(e&&r.alt&&e.archive!==r.archive&&e.origin!=='index'&&(r.ownAlt?apart(e,r):e.ref!==r.ref||e.date!==r.date)){r.id+='-'+r.alt;e=byId.get(r.id)}
    if(e&&!same){
      // The portal parser can recover a unit even when the official wording is unchanged.
      const fields=portalOrder(r)&&Object.hasOwn(r,'amount')
        ?PORTAL_ORDER_FIELDS:isThird(r)?[...FACTS,'amount']:FACTS;
      const own=e.archive===r.archive||e.origin==='index',diff=own&&!e.same_as?fields.filter(k=>differs(k,e[k],r[k])):[];
      if(!diff.length){stats.unchanged++;continue}
      stats.updated++;changed.push(r);r.touch=(TEXTS.some(k=>differs(k,e[k],r[k]))?1:0)+(isThird(r)||['dept','date','go_key'].some(k=>(e[k]??null)!==(r[k]??null))?2:0);before.push({id:r.id,before:JSON.stringify(Object.fromEntries(diff.map(k=>[k,e[k]])))});continue}
    const held=r.ukey&&byKey.get(r.ukey),k=held&&(sameOrder(held,r)?mainOf(held):held);const alsoHere=x=>x.n&&x.id!==r.id&&!x.same_as&&sameFile(x,r);
    let twin=same||r.copy&&byId.get(r.copy)||(k&&sameOrder(held,r)?k:r.grp==='o'?near.find(x=>!x.same_as&&(sameListing(x,r)||deptRank(r)<deptRank(x)&&sameUnnamed(x,r))):null)||files.find(x=>fullness(r)<=fullness(x)&&alsoHere(x));
    if(mixed&&!(twin&&!isThird(twin))){const x=bestMatch(alike(r),r);if(x&&(!twin||trustOf(x.origin)>trustOf(twin.origin)))twin=x}
    if(twin)twin=mainOf(twin);
    if(twin&&trustOf(twin.origin)<trustOf(r.origin)){
      // An official entry for a record known only from a third party: it becomes the main record. The earlier row stays, points to it, and its values are kept as history.
      const x=twin;x.same_as=r.id;replaced.push(copyOf(x,r));before.push({id:r.id,before:JSON.stringify(Object.fromEntries([...FACTS,'amount','origin'].filter(k=>(x[k]??null)!==(r[k]??null)).map(k=>[k,x[k]])))});note(r,x,true);
      if(k&&k.id!==x.id)r.ukey+='|'+slug(r.title).slice(0,24);
      r.added_at=at;stats.updated++;fresh.push(r);byId.set(r.id,r);if(r.ukey)byKey.set(r.ukey,r);if(r.grp==='o')near.push(r);continue}
    if(twin&&isThird(r)&&twin.origin!==r.origin){const c=copyOf(r,twin);stats.duplicates++;if(r.id!==twin.id)names.push([r.id,twin.id]);extra.push({...c,id:twin.id});note(twin,r);continue}
    if(twin){const k=twin;stats.duplicates++;names.push([r.id,k.id]);extra.push({id:k.id,source:r.source,ref:r.ref,title:r.title,date:r.date,origin:r.origin,archive:r.archive});continue}
    if(k)r.ukey+='|'+slug(r.title).slice(0,24);
    // The entry that names the department, or gives the full date, becomes the main record; the earlier one points to it.
    if(r.grp!=='g'){const x=near.find(x=>x.n&&!x.same_as&&trustOf(x.origin)<=trustOf(r.origin)&&deptRank(r)>deptRank(x)&&sameUnnamed(x,r))||files.find(x=>trustOf(r.origin)===trustOf(x.origin)&&alsoHere(x));if(x){x.same_as=r.id;replaced.push({...x,main:r.id})}}
    if(isThird(r)||r.amount>=LARGE_AMOUNT)queue.push(r);
    r.added_at=at;stats.added++;fresh.push(r);byId.set(r.id,r);if(r.ukey)byKey.set(r.ukey,r);if(r.grp==='o')near.push(r);added.add(r.id)}
  const run=[],pick=cols=>cols.map(c=>"value->>'"+c+"' "+c).join(',');
  const cols=schema?[...COLS,'link_key']:COLS;
  // Copies of a record that became a copy itself follow it to the new main record.
  for(const x of byId.values()){if(!x.n||!x.same_as||replaced.some(c=>c.id===x.id))continue;const m=mainOf(x).id;if(m!==was.get(x.id))replaced.push({...x,main:m,follows:1})}
  for(const c of replaced)c.main=mainOf({id:c.main}).id;for(const n of names)n[1]=mainOf({id:n[1]}).id;
  run.push(...pointCopies(env,replaced,at)); // first, because a copy gives up its unique key
  const sources=await furtherSources(env,replaced,extra,mainOf);
  if(fresh.length)run.push(env.DB.prepare('INSERT OR IGNORE INTO records('+cols+') SELECT '+pick(cols)+' FROM json_each(?1)').bind(JSON.stringify(fresh)));
  if(before.length)run.push(env.DB.prepare('INSERT OR IGNORE INTO revisions(record_id,at,before) SELECT value->>\'id\',?2,value->>\'before\' FROM json_each(?1)').bind(JSON.stringify(before),at));
  // D1 counts one write for the row, one for each index named in the statement and more for the search table, changed or not.
  // So the rows are written in groups that name only what changed: a corrected link costs 2 writes with its history line, not 8.
  for(let g=0;g<4;g++){const rows=changed.filter(r=>(r.touch??3)===g);if(!rows.length)continue;
    const set=[...new Set(['source','archive','origin','amount','amb',...(g&1?TEXTS:[]),...(g&2?['dept','date','go_key',...(schema?['link_key']:[])]:[])])];
    // Keep the comparison for auditing, but exclude it from coverage until the new facts are checked.
    const stale=",extra=CASE WHEN json_extract(records.extra,'$.check.rev') IS NOT NULL THEN json_set(records.extra,'$.check.stale',1,'$.check.next',substr(?2,1,10)) ELSE records.extra END";
    run.push(env.DB.prepare('UPDATE records SET '+set.map(c=>c+'=j.'+c).join(',')+stale+',changed_at=?2'+(g&2?',ukey=CASE WHEN j.ukey IS NULL OR EXISTS(SELECT 1 FROM records o WHERE o.ukey=j.ukey AND o.id<>records.id) THEN records.ukey ELSE j.ukey END':'')+' FROM (SELECT '+pick(['id','ukey',...set])+' FROM json_each(?1)) j WHERE records.id=j.id').bind(JSON.stringify(rows),at))}
  const revised=changed.filter(r=>r.revisedAmount);
  if(revised.length)run.push(env.DB.prepare("UPDATE records SET extra=json_set(coalesce(extra,'{}'),'$.revisedAmount',1) WHERE id IN (SELECT value FROM json_each(?1))").bind(JSON.stringify(revised.map(r=>r.id))));
  run.push(...reconcileParts(env,[...parts,...fresh.filter(r=>r.kind==='part')],at));
  if(sources.length)run.push(env.DB.prepare(ADD_SOURCES).bind(JSON.stringify(sources),at));
  if(names.length)run.push(env.DB.prepare('INSERT OR IGNORE INTO aliases(old_id,id) SELECT value->>0,value->>1 FROM json_each(?1)').bind(JSON.stringify(names)));
  if(schema){run.push(...noteStatements(env,notes,at));if(queue.length)run.push(enqueueStatement(env,queue,at));
    if(changed.length)run.push(env.DB.prepare('UPDATE verify_queue SET due=?2 WHERE record_id IN (SELECT value FROM json_each(?1)) AND due>?2').bind(JSON.stringify(changed.map(r=>r.id)),at))}
  if(!run.length)return stats;
  // Another worker may have stored one of these at the same moment; the database then ignores the later row. It is compared once more,
  // so that it becomes a further source of the stored record instead of being lost.
  const check=fresh.length&&!again;if(check)run.push(env.DB.prepare('SELECT j.value id FROM json_each(?1) j LEFT JOIN records r ON r.id=j.value WHERE r.added_at IS NOT ?2').bind(JSON.stringify(fresh.map(r=>r.id)),at));
  const out=await env.DB.batch(run),late=new Set(check?out.at(-1).results.map(x=>x.id):[]);stats.writes=written(out);
  if(late.size){const s=await storeRecords(env,fresh.filter(r=>late.has(r.id)),true);for(const id of late)added.has(id)?stats.added--:stats.updated--;for(const k in stats)stats[k]+=s[k]}
  return stats;
}
const ADD_SOURCES="INSERT OR IGNORE INTO record_sources(record_id,source,ref,title,date,origin,archive,added_at) SELECT value->>'id',value->>'source',value->>'ref',value->>'title',value->>'date',value->>'origin',value->>'archive',coalesce(value->>'added_at',?2) FROM json_each(?1)";
// The links to add to main records: those of repeated entries, and everything a record had when it became a copy. A link is kept once, however it is
// spelled. Where it is known already, a third party's own page (or the list of the entry that became a copy) is kept instead.
async function furtherSources(env,replaced,extra,mainOf){
  if(!replaced.length&&!extra.length)return [];
  const moved=new Set(replaced.map(c=>c.id)),rows=(await env.DB.prepare('SELECT s.* FROM json_each(?1) j CROSS JOIN record_sources s ON s.record_id=j.value').bind(JSON.stringify([...new Set([...moved,...replaced.map(c=>c.main),...extra.map(c=>mainOf(c).id)])])).all()).results,have=new Map(),out=[];
  const links=m=>{let h=have.get(m.id);if(!h)have.set(m.id,h=new Map([[linkKey(m.source)||m.source,m.origin]]));return h},add=(id,s,other)=>{const m=mainOf({id}),h=links(m),key=u=>linkKey(u)||u;
    let source=s.source,k=key(source);if(h.has(k)){if(k!==key(m.source)&&h.get(k)===s.origin)return;const number=goKey(s.ref,str(s.date).slice(0,4));
      // One file listed under two numbers: the second number is worth keeping.
      if(k===key(m.source)&&source!==undefined&&number&&m.go_key&&number!==m.go_key&&!other)k+='|'+number;else if(other&&s.archive&&key(s.archive)!==key(m.archive)){source=s.archive;k=key(source)}}
    if(h.has(k))return;h.set(k,s.origin);out.push({...s,id:m.id,source})};
  for(const s of rows)if(!moved.has(s.record_id)){const h=links(mainOf({id:s.record_id})),k=linkKey(s.source)||s.source;if(!h.has(k))h.set(k,s.origin);h.set(k+'|'+goKey(s.ref,str(s.date).slice(0,4)),s.origin)}
  for(const s of rows)if(moved.has(s.record_id))add(s.record_id,s,isThird(s));
  for(const {added_at,...c} of replaced)if(!c.follows)add(c.main,c,true);
  for(const {added_at,...c} of extra)add(c.id,c,isThird(c));
  return out}
// Points copies to their main record, together with their own copies and what other sources said about them.
function pointCopies(env,copies,at){if(!copies.length)return [];const b=JSON.stringify(copies);return [env.DB.prepare("UPDATE records SET same_as=j.m,ukey=CASE WHEN j.r THEN NULL ELSE ukey END FROM (SELECT value->>'n' n,value->>'main' m,value->>'release' r FROM json_each(?1)) j WHERE records.n=j.n").bind(b),
  env.DB.prepare("UPDATE records SET same_as=j.m FROM (SELECT value->>'id' id,value->>'main' m,value->>'go_key' k FROM json_each(?1) WHERE value->>'go_key' IS NOT NULL) j WHERE records.go_key=j.k AND records.same_as=j.id AND records.id<>j.m").bind(b),
  ...(copies.some(c=>!c.release&&!c.follows&&c.vstate)?[env.DB.prepare("INSERT OR IGNORE INTO verify_queue(record_id,reason,prio,due,result) SELECT j.value->>'main',q.reason,q.prio,?2,q.result FROM json_each(?1) j CROSS JOIN verify_queue q ON q.record_id=j.value->>'id' WHERE q.result IS NOT NULL AND j.value->>'release' IS NULL").bind(b,at)]:[])]}
// The same with their links, for repairs of stored rows.
function linkCopies(env,copies,at){if(!copies.length)return [];const b=JSON.stringify(copies);return [...pointCopies(env,copies,at),
  env.DB.prepare("INSERT OR IGNORE INTO record_sources(record_id,source,ref,title,date,origin,archive,added_at) SELECT j.value->>'main',s.source,s.ref,s.title,s.date,s.origin,s.archive,s.added_at FROM json_each(?1) j CROSS JOIN record_sources s ON s.record_id=j.value->>'id'").bind(b),
  env.DB.prepare(ADD_SOURCES).bind(JSON.stringify(copies.map(({added_at,...c})=>({...c,id:c.main}))),at)]}
// Reads stored subjects and references again after a rule here has improved, 500 rows at a time from number "after".
// Only what these rules work out is written (amount, order key, order or letter); official facts, dates and links are not touched.
// Safe to repeat: a second run finds nothing to write.
async function recheckRecords(env,after=0,size=500){
  const {results}=await env.DB.prepare("SELECT n,id,grp,kind,ref,dept,title,date,amount,amb,go_key,go_ref,ukey,source,origin,archive,same_as FROM records WHERE n>? AND grp IN ('o','g') ORDER BY n LIMIT ?").bind(after,size).all(),fixed=[],keys=[],copies=[];
  for(const r of results){if(isThird(r))continue;const a=cleanGO({title:r.title}),year=r.date.slice(0,4),order=r.grp==='o',cut=str(r.go_ref).length>=299&&r.go_key?.slice(-4)<=year,now={ // a citation is stored up to 300 characters; a key read from the whole text is kept
      kind:order&&r.kind==='letter'&&isOrder(r.ref)?'go':r.kind,amount:a.amount??null,amb:a.amountAmbiguous?1:null,go_key:order?r.kind==='cited'?r.go_key:goKey(r.ref,year):r.kind==='part'?partKey(r.go_ref,year):cut?r.go_key:citedKey(r.go_ref,year)};
    if(Object.keys(now).some(k=>(r[k]??null)!==now[k]))fixed.push({n:r.n,key:now.go_key!==(r.go_key??null)?1:0,...now});
    if(order&&!r.same_as&&now.go_key!==r.go_key){r.ukey=orderKey({...r,...now});keys.push([r.n,r.ukey])}
    Object.assign(r,now)}
  const orders=results.filter(r=>r.grp==='o'&&!r.same_as&&!isThird(r)),near=[...new Map([...await neighbours(env,orders),...await otherDepts(env,orders)].map(x=>[x.n,x])).values()],linked=new Set();
  for(const r of orders)for(const x of near){if(x.n===r.n||x.same_as||isThird(x)||linked.has(x.id)||linked.has(r.id))continue;const named=!sameListing(x,r)&&sameUnnamed(x,r);if(!named&&!sameListing(x,r))continue;
    // The entry that names the department stays, then the one with the full date, then the one stored first.
    const first=named?deptRank(r)>deptRank(x):r.date.length===x.date.length?r.n<x.n:r.date.length>x.date.length,[main,copy]=first?[r,x]:[x,r];linked.add(copy.id);
    for(const y of [copy,...near.filter(y=>y.same_as===copy.id)])copies.push({...y,main:main.id})}
  const at=new Date().toISOString(),run=[];
  if(fixed.length)run.push(env.DB.prepare("INSERT OR IGNORE INTO revisions(record_id,at,before) SELECT r.id,?2,json_object('amount',r.amount) FROM json_each(?1) j CROSS JOIN records r ON r.n=j.value->>'n' WHERE r.amount IS NOT j.value->>'amount'").bind(JSON.stringify(fixed),at));
  // A changed amount invalidates the earlier PDF comparison. Keep its evidence and
  // make it eligible again without changing the official list's timestamps or unread retries.
  for(const key of [0,1]){
    const rows=fixed.filter(r=>r.key===key);
    if(rows.length)run.push(env.DB.prepare(`UPDATE records SET kind=j.kind,amount=j.amount,amb=j.amb${key?',go_key=j.go_key':''},
      extra=CASE WHEN records.amount IS NOT j.amount AND records.kind IN ('go','letter')
        AND json_extract(records.extra,'$.check.s')<>'unread'
        THEN json_set(records.extra,'$.check.stale',1,'$.check.next',?2) ELSE records.extra END
      FROM (SELECT value->>'n' n,value->>'kind' kind,value->>'amount' amount,value->>'amb' amb,value->>'go_key' go_key FROM json_each(?1)) j
      WHERE records.n=j.n`).bind(JSON.stringify(rows),todayIST()));
  }
  if(keys.length)run.push(env.DB.prepare('UPDATE OR IGNORE records SET ukey=j.k FROM (SELECT value->>0 n,value->>1 k FROM json_each(?1)) j WHERE records.n=j.n').bind(JSON.stringify(keys)));
  run.push(...linkCopies(env,copies,at),...reconcileParts(env,await partNeighbours(env,results),at));
  return {read:results.length,changed:fixed.length,linked:copies.length,writes:run.length?written(await env.DB.batch(run)):0,next:results.at(-1)?.n??after,done:results.length<size};
}
