// Searchable records database, the collection queue that fills it, and the record pages built from it.
const GO_PORTAL='https://www.tn.gov.in/go.php',GO_DEPTS='https://www.tn.gov.in/godept_list.php';
const DEPTS={1:'Social Justice',2:'Agriculture - Farmers Welfare',3:'Animal Husbandry, Dairying, Fisheries and Fishermen Welfare',4:'BC, MBC & Minorities Welfare',5:'Co-operation, Food and Consumer Protection',6:'Commercial Taxes and Registration',7:'Energy',8:'Environment, Climate Change and Forests',9:'Finance',10:'Handlooms, Handicrafts, Textiles and Khadi',11:'Health and Family Welfare',12:'Higher Education',13:'Highways and Minor Ports',14:'Home, Prohibition and Excise',15:'Housing and Urban Development',16:'Industries, Investment Promotion & Commerce',17:'Artificial Intelligence, Information Technology and Digital Services',18:'Labour Welfare and Skill Development',19:'Law',21:'Municipal Administration and Water Supply',22:'Human Resources Management',23:'Planning and Development',24:'Public',26:'Revenue and Disaster Management',27:'Rural Development and Panchayat Raj',28:'School Education',29:'Micro, Small and Medium Enterprises',30:'Social Welfare and Women Empowerment',31:'Tamil Development and Information',32:'Tourism, Culture and Special Initiatives',33:'Transport',34:'Youth Welfare and Sports Development',35:'Welfare of Differently Abled Persons',38:'Public (Elections)',41:'Special Programme Implementation',42:'Public Works',44:'Water Resources',45:'Natural Resources',46:'Hindu Religious and Charitable Endowments'};
const GAZETTE_FIRST_YEAR=2008,TENDER_FIRST_YEAR=2010,WATCH_PAGES=100;
// The free plan allows 100,000 row writes a day. Backfill stops at this many so that nightly updates always fit.
const WRITE_BUDGET=80000;
// The free plan holds 500 MB in one database. Backfill stops before that; daily updates continue.
const STORAGE_LIMIT=420e6;
const slug=s=>str(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const plain=s=>unentity(str(s).replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim();
const deptName=s=>str(s).replace(/\s+/g,' ').replace(/\s*,\s*/g,', ').replace(/\s+(Department|Dept\.?)\.?$/i,'').trim()||'Not stated';
// One name for the many ways the official lists write a department: capitals, addresses, section names, typing slips.
const DEPT_KEYS=new Map(Object.values(DEPTS).map(d=>[slug(d),d]));
const canonCache=new Map();
function canonDept(raw){let out=canonCache.get(raw);if(out)return out;let s=str(raw).replace(/lesislative/i,'Legislative').replace(/\s*,?\s*(Chepauk|Fort St\.? George|Secretariat)?\s*,?\s*Chennai\s*[-–—]*\s*[\d ]*\.?\s*$/i,'').replace(/\s+(Department|Dept\.?)\s*(\([^)]*\))?\.?$/i,'').replace(/[\s,.]+$/,'').trim();
  if(/legislative assembly/i.test(s))s='Tamil Nadu Legislative Assembly Secretariat';else if(/election commission of india/i.test(s))s='Election Commission of India';else if(/state election commission/i.test(s))s='Tamil Nadu State Election Commission';
  const known=DEPT_KEYS.get(slug(s));if(known)s=known;else if(s===s.toUpperCase())s=s.toLowerCase().replace(/(^|[\s(,.\/-])([a-z])/g,(_,a,b)=>a+b.toUpperCase()).replace(/ (And|Of|The|For|In)(?= )/g,x=>x.toLowerCase());
  out=s||str(raw);if(canonCache.size<3000)canonCache.set(raw,out);return out}
const docName=u=>{try{return decodeURIComponent(new URL(u).pathname.split('/').pop()).toLowerCase().replace(/\.pdf$/,'').trim()}catch{return ''}};
const goPage=(dept,year)=>GO_PORTAL+'?dep_id='+btoa(String(dept))+'&year='+btoa(String(year));
// "G.O.(Ms) No.164" of 2026 becomes ms-164-2026. Used only to suggest related records, together with the department.
function goKey(ref,year){const m=str(ref).toLowerCase().replace(/[^a-z0-9]/g,'').match(/^g[o0](ms|rt|[1-4]?d|p)?(?:no)?(\d+)/);return m&&year?(m[1]||'x')+'-'+Number(m[2])+'-'+year:null}
function citedKey(text,fallbackYear){const m=str(text).match(/G\.?\s*[O0]\.?\s*\(?\s*(Ms|Rt|[1-4]?D|P)\.?\s*\)?\.?\s*(?:No)?s?\.?\s*(\d+)/i);if(!m)return null;const y=str(text).match(/\b(?:19|20)\d\d\b/g);return m[1].toLowerCase()+'-'+Number(m[2])+'-'+(y?y.at(-1):fallbackYear)}
// One department and year on the official portal. Entries are blocks, not table rows.
function parseGoPage(html,dept,year){
  const archive=goPage(dept,year),blocks=html.split('row go-list').slice(1),out=[],seen=new Map();let skipped=0,repeated=0;
  for(const b of blocks.reverse()){ // oldest first, so an existing record keeps its address when a later entry reuses its file
    const date=isoDMY(b.match(/<b>\s*(\d{2}-\d{2}-\d{4})/)?.[1]),head=b.match(/event-name[^>]*>([\s\S]*?)<\/h4>/i)?.[1]||'',ref=plain(head),title=plain(b.match(/event-detail[^>]*>([\s\S]*?)<\/p>/i)?.[1]);
    const link=allowedLink(unentity(b.match(/href\s*=\s*['"]([^'"]+\.pdf[^'"]*)['"]/i)?.[1]),archive);
    if(!date||!/^(19|20)/.test(date)||!ref||!title){skipped++;continue}
    const alt=slug(ref)+'-'+date;let id='go-'+(slug(docName(link))||dept+'-'+alt);const prior=seen.get(id);
    if(prior){if(prior.has(alt)){repeated++;continue}prior.add(alt);id+='-'+alt}else seen.set(id,new Set([alt]));
    const a=cleanGO({title,summary:'',department:''}),letter=!/^g\.?\s*[o0]/i.test(ref);
    out.push({id,alt,grp:'o',kind:letter?'letter':'go',ref,dept:DEPTS[dept]||deptName(dept),title,date,amount:a.amount??null,amb:a.amountAmbiguous?1:null,source:link||archive,archive,origin:'portal',go_key:goKey(ref,date.slice(0,4))});
  }
  const years=[...new Set([...html.matchAll(/year=([A-Za-z0-9+/]+={0,2})/g)].map(m=>{try{return atob(m[1])}catch{return ''}}).filter(y=>/^(19|20)\d\d$/.test(y)))].map(Number);
  return {records:out,listed:blocks.length,skipped,repeated,years};
}
const gazetteRow=r=>{const a=cleanGO({title:r.title,summary:'',department:''}),ord=r.edition==='ordinary';return {id:r.id,grp:'g',kind:r.edition,ref:r.ref,dept:deptName(unentity(r.department)),title:ord?r.title+(r.summary?' · '+unentity(r.summary):''):a.title,date:r.date,issue:r.issueNumber,amount:a.amount??null,amb:a.amountAmbiguous?1:null,source:r.source,archive:r.archive,origin:'gazette',go_ref:str(unentity(r.goReference)).slice(0,300)||null,go_key:citedKey(r.goReference,r.date.slice(0,4))}};
// Issue numbers absent from the official list, below its highest number.
function issueGaps(records){const have=new Set(records.map(r=>r.issue)),max=Math.max(0,...have),gaps=[];for(let i=1;i<=max;i++)if(!have.has(i))gaps.push(i);return {max,gaps}}
const COLS=['id','grp','kind','ref','dept','title','date','issue','amount','amb','source','archive','origin','go_key','go_ref','extra','added_at'];
const picked=(first="value->>'id'")=>[first,...COLS.slice(1).map(c=>"value->>'"+c+"'")].join(',');
const CHANGED=['ref','dept','title','date','source','go_ref'].map(c=>'records.'+c+' IS NOT excluded.'+c).join(' OR ');
const setAll=COLS.filter(c=>!['id','grp','extra','amount','amb','added_at'].includes(c)).map(c=>c+'=excluded.'+c).join(',')+',changed_at=excluded.added_at,amount=coalesce(excluded.amount,records.amount),amb=excluded.amb';
const written=rs=>(Array.isArray(rs)?rs:[rs]).reduce((n,r)=>n+(r?.meta?.rows_written||0),0);
// Records are inserted or corrected, never deleted. A second page may correct a record only if it listed it first.
async function storeRecords(env,records,own=true){
  if(!records.length)return 0;const at=new Date().toISOString(),body=JSON.stringify(records.map(x=>({...x,added_at:at})));
  const main='INSERT INTO records('+COLS+') SELECT '+picked()+' FROM json_each(?1) WHERE true ON CONFLICT(id) DO UPDATE SET '+setAll+" WHERE (records.archive=excluded.archive OR records.origin='index') AND ("+CHANGED+')';
  const statements=[env.DB.prepare(main).bind(body)];
  if(own)statements.unshift(env.DB.prepare('INSERT INTO records('+COLS+') SELECT '+picked("value->>'id'||'-'||(value->>'alt')")+" FROM json_each(?1) WHERE value->>'alt' IS NOT NULL AND EXISTS(SELECT 1 FROM records r WHERE r.id=value->>'id' AND r.origin<>'index' AND r.archive<>value->>'archive' AND (r.ref<>value->>'ref' OR r.date<>value->>'date')) ON CONFLICT(id) DO NOTHING").bind(body));
  return written(await env.DB.batch(statements));
}
// The credited index adds plain-language and Tamil text to official entries, and keeps the few orders the portal no longer lists.
async function storeIndex(env,gos){
  const rows=gos.map(g=>{const extra={};for(const k of ['titleTa','summaryTa','metric','metricTa'])if(g[k])extra[k]=g[k];if(g.summary&&g.summary!==g.title)extra.summary=g.summary;if(g.amount!=null)extra.amount=g.amount;if(g.titleTa&&g.title)extra.short=g.title;
    return {id:'go-'+(slug(docName(g.source))||slug(g.id)),old:g.id,grp:'o',kind:g.recordType==='letter'?'letter':'go',ref:g.ref,dept:deptName(g.department),title:g.title,date:g.date,amount:g.amount??null,amb:g.amountAmbiguous?1:null,source:g.source,archive:GO_INDEX,origin:'index',go_key:goKey(g.ref,g.date.slice(0,4)),extra:Object.keys(extra).length?extra:null}});
  const at=new Date().toISOString(),body=JSON.stringify(rows.map(x=>({...x,added_at:at})));
  return written(await env.DB.batch([env.DB.prepare('INSERT INTO records('+COLS+') SELECT '+picked()+' FROM json_each(?1) WHERE true ON CONFLICT(id) DO UPDATE SET extra=excluded.extra WHERE records.extra IS NOT excluded.extra').bind(body),env.DB.prepare("INSERT INTO aliases(old_id,id) SELECT value->>'old',value->>'id' FROM json_each(?1) WHERE true ON CONFLICT(old_id) DO NOTHING").bind(body)]));
}
async function storeCited(env){
  const rows=BACKFILL.historical.map(h=>({id:h.id,grp:'o',kind:'cited',ref:h.ref,dept:deptName(h.department),title:unentity(h.title),date:h.date,source:h.source,archive:h.archive||GAZETTE,origin:'gazette',go_key:goKey(h.ref,h.date.slice(0,4))}));
  return written(await env.DB.prepare('INSERT INTO records('+COLS+') SELECT '+picked()+' FROM json_each(?1) WHERE true ON CONFLICT(id) DO NOTHING').bind(JSON.stringify(rows)).run());
}
const thisYear=()=>Number(todayIST().slice(0,4));
const later=ms=>new Date(Date.now()+ms).toISOString();
const DAY=86400000;
// Next 00:01 IST, or some minutes later. Older years change rarely, so they are checked weekly or monthly.
function nextNight(minutes=0){const d=new Date();d.setUTCHours(18,31+minutes,0,0);if(d.getTime()<=Date.now())d.setTime(d.getTime()+DAY);return d.toISOString()}
const nextDue=year=>year>=thisYear()?nextNight():year===thisYear()-1?later(7*DAY):later(30*DAY);
async function addJobs(env,rows){return written(await env.DB.prepare("INSERT INTO jobs(name,kind,part,label,year,prio,due) SELECT value->>0,value->>1,value->>2,value->>3,value->>4,value->>5,value->>6 FROM json_each(?1) WHERE true ON CONFLICT(name) DO NOTHING").bind(JSON.stringify(rows)).run())}
// Creates every known job once. Safe to repeat each night; it also opens the new year on 1 January.
async function seedJobs(env){
  const y=thisYear(),now=new Date().toISOString(),rows=[['depts','depts',null,null,null,1,now],['index','index',null,null,null,0,now]];
  for(const d of Object.keys(DEPTS))rows.push(['go:'+d+':'+y,'go',d,DEPTS[d],y,0,now]);
  for(let g=y;g>=GAZETTE_FIRST_YEAR;g--)for(const k of ['extraordinary','ordinary'])rows.push([k+':'+g,k,null,null,g,g===y?0:1,now]);
  for(let t=y;t>=TENDER_FIRST_YEAR;t--)rows.push(['tcount:'+t,'tcount',null,null,t,2,now]);
  // The 2,000 tenders closing soonest come first.
  for(let p=0;p<WATCH_PAGES;p++)rows.push(['watch:'+p,'watch',String(p),null,null,p<20?0:3,now]);
  return addJobs(env,rows);
}
async function digest(text){const h=await crypto.subtle.digest('SHA-1',new TextEncoder().encode(text));return [...new Uint8Array(h)].slice(0,8).map(b=>b.toString(16).padStart(2,'0')).join('')}
const JOBS={
  // Credited index and Gazette-cited references, from the copies the nightly refresh keeps. Also opens jobs for a new year.
  async index(env,j){
    const page=(await readCache(env,pageName('gos')))?.data,gos=page?.records||mergeGO(seededGOs().filter(x=>!x.gazette)),hash=await digest(JSON.stringify(gos));
    let writes=await seedJobs(env);if(hash===j.hash)return {bytes:200000,writes,same:true};
    writes+=await storeIndex(env,gos)+await storeCited(env);return {bytes:500000,writes,listed:gos.length,stored:gos.length,hash};
  },
  async go(env,j){
    const html=await (await fetchSource(goPage(j.part,j.year),12000)).text(),from=html.indexOf('go-list'),hash=await digest(html.slice(Math.max(0,from)));
    if(from<0&&j.stored)throw Error('Official list came back empty; earlier records kept');
    if(hash===j.hash)return {bytes:html.length,same:true};
    const p=parseGoPage(html,j.part,j.year);let writes=await storeRecords(env,p.records);
    const known=p.years.filter(y=>y!==j.year&&y<=thisYear());if(known.length)writes+=await addJobs(env,known.map(y=>['go:'+j.part+':'+y,'go',j.part,j.label,y,1,new Date().toISOString()]));
    return {bytes:html.length*1.5,writes,listed:p.listed,stored:p.records.length,hash,note:p.skipped||p.repeated?{skipped:p.skipped,repeated:p.repeated}:null};
  },
  async gazette(env,j){
    const extra=j.kind==='extraordinary',url=yearUrl(extra?GAZETTE:ORDINARY,j.year),html=await (await fetchSource(url,20000)).text(),hash=await digest(html);
    if(hash===j.hash)return {bytes:html.length,same:true};
    const p=(extra?parseExtra:parseOrdinary)(parseRows(html,url),url,0);if(!p.records.length&&j.stored)throw Error('Official list came back empty; earlier records kept');
    const rows=p.records.map(gazetteRow),writes=await storeRecords(env,rows,false);
    return {bytes:html.length*3,writes,listed:p.observedRows,stored:rows.length,hash,note:{...issueGaps(rows),...(p.blank?{blank:p.blank}:{})}};
  },
  // Counts reported by the tender archive. They are the archive's totals, not records copied here.
  async tcount(env,j){
    const count=async status=>{const p=new URLSearchParams({limit:'1',published_from:j.year+'-01-01',published_to:j.year+'-12-31'});if(status)p.set('status',status);const d=await (await fetchSource(TENDER_API+'/tenders?'+p,28000)).json();if(!Number.isFinite(d.count))throw Error('No count');return d.count};
    const [all,awarded,cancelled]=[await count(''),await count('awarded'),await count('cancelled')];
    return {bytes:400000,listed:all,stored:0,note:{awarded,cancelled}};
  },
  async depts(env,j){
    const html=await (await fetchSource(GO_DEPTS,20000)).text(),y=thisYear(),rows=[];
    for(const m of html.matchAll(/dep_id=([A-Za-z0-9+/]+={0,2})[^>]*>([\s\S]*?)<\/a>/g)){let id;try{id=atob(m[1])}catch{continue}if(/^\d+$/.test(id)&&!DEPTS[id])rows.push(['go:'+id+':'+y,'go',id,deptName(plain(m[2])),y,0,new Date().toISOString()])}
    return {bytes:html.length,writes:rows.length?await addJobs(env,rows):0,listed:rows.length,stored:rows.length,note:rows.length?{added:rows.map(r=>r[3])}:null};
  },
  // Live tenders, 100 at a time. A closing date that differs from the first one seen here is a deadline change.
  async watch(env,j){
    const p=new URLSearchParams({status:'live',sort:'closing_asc',limit:'100',offset:String(Number(j.part)*100)}),d=await (await fetchSource(TENDER_API+'/tenders?'+p,28000)).json();if(!Array.isArray(d.results))throw Error('Invalid archive response');
    const rows=d.results.filter(t=>/^[a-zA-Z0-9_-]{1,100}$/.test(t.tender_id)&&t.closing_at).map(t=>({id:t.tender_id,t:str(t.short_name||t.title).slice(0,300),o:t.organisation||null,v:t.value_inr??null,p:t.published_at||null,c:t.closing_at,n:t.corrigenda?.length||0}));
    const writes=rows.length?written(await env.DB.prepare("INSERT INTO tender_watch(tender_id,title,org,value,published_at,closing_at,first_closing_at,notices) SELECT value->>'id',value->>'t',value->>'o',value->>'v',value->>'p',value->>'c',value->>'c',value->>'n' FROM json_each(?1) WHERE true ON CONFLICT(tender_id) DO UPDATE SET changed_at=CASE WHEN closing_at<>excluded.closing_at THEN ?2 ELSE changed_at END,closing_at=excluded.closing_at,notices=excluded.notices,title=excluded.title,value=excluded.value WHERE closing_at<>excluded.closing_at OR notices IS NOT excluded.notices").bind(JSON.stringify(rows),new Date().toISOString()).run()):0;
    return {bytes:300000,writes,listed:d.count,stored:rows.length};
  }
};
JOBS.extraordinary=JOBS.ordinary=JOBS.gazette;
async function budget(env,add=0){const day=new Date().toISOString().slice(0,10),old=(await readCache(env,'writes'))?.data,n=(old?.day===day?old.n:0)+add;if(add)await writeCache(env,'writes',{day,n});return n}
// Every minute: a few due jobs, limited by page size so that each run stays within the free CPU allowance.
async function runQueue(env){
  const now=new Date().toISOString(),used=await budget(env),{results,meta}=await env.DB.prepare('SELECT * FROM (SELECT *,row_number() OVER (PARTITION BY kind ORDER BY prio,year DESC,name) k FROM jobs WHERE due<=?) WHERE k<=12 ORDER BY prio,k,year DESC LIMIT 30').bind(now).all(),size=meta?.size_after||0;
  if(!results.length&&!await env.DB.prepare('SELECT 1 FROM jobs LIMIT 1').first()){await seedJobs(env);return ['seeded']}
  const failures={};let bytes=0,writes=0,ran=0;const start=Date.now(),report=[];
  for(const j of results){
    if(ran&&(bytes>450000||Date.now()-start>25000))break;
    // Two failures mean that source is struggling: leave it until the next run and use the time for the others.
    if(failures[j.kind]>=2)continue;
    if(j.prio>0&&!['tcount','depts'].includes(j.kind)&&(used+writes>WRITE_BUDGET||size>STORAGE_LIMIT))continue;ran++;
    // Leased first: a run that is cut off is retried later instead of repeating at once.
    await env.DB.prepare('UPDATE jobs SET due=?,tries=tries+1 WHERE name=?').bind(later(Math.min(DAY,180000*2**j.tries)),j.name).run();
    try{const r=await JOBS[j.kind](env,j);bytes+=r.bytes;writes+=(r.writes||0)+4;const due=j.kind==='depts'?later(7*DAY):j.kind==='watch'||j.kind==='index'?nextNight(15):nextDue(j.year);
      await (r.same?env.DB.prepare('UPDATE jobs SET due=?,tries=0,error=NULL,done_at=? WHERE name=?').bind(due,now,j.name):env.DB.prepare('UPDATE jobs SET due=?,tries=0,error=NULL,done_at=?,listed=?,stored=?,hash=?,note=? WHERE name=?').bind(due,now,r.listed,r.stored,r.hash||null,r.note?JSON.stringify(r.note):null,j.name)).run();report.push(j.name)}
    catch(e){failures[j.kind]=(failures[j.kind]||0)+1;bytes+=50000;await env.DB.prepare('UPDATE jobs SET error=? WHERE name=?').bind(str(e.message).slice(0,150),j.name).run();report.push(j.name+' failed')}
  }
  if(writes)await budget(env,writes);
  if(!ran||new Date().getUTCMinutes()%15===0){const c=await readCache(env,'coverage');if(!c||Date.now()-Date.parse(c.updated)>(ran?14*60000:6*3600000)||(!ran&&c.data.working))await buildCoverage(env,ran>0)}
  return report;
}
// Counts, department lists and latest entries, prepared once so that visits need no counting.
async function buildCoverage(env,working=false){
  const batch=await env.DB.batch([
    env.DB.prepare("SELECT kind,CAST(substr(date,1,4) AS INTEGER) y,count(*) c FROM records GROUP BY 1,2"),
    env.DB.prepare("SELECT grp,dept,count(*) c FROM records GROUP BY 1,2 ORDER BY c DESC LIMIT 3000"),
    env.DB.prepare("SELECT * FROM records WHERE grp='o' ORDER BY date DESC,n LIMIT 6"),
    env.DB.prepare("SELECT * FROM records WHERE grp='g' ORDER BY date DESC,n LIMIT 6"),
    env.DB.prepare("SELECT name,kind,part,label,year,listed,stored,note,error,done_at FROM jobs WHERE kind<>'watch'"),
    env.DB.prepare("SELECT count(*) c,sum(changed_at IS NOT NULL) changed,min(first_closing_at) f FROM tender_watch")]),[years,rawDepts,latestO,latestG,jobs,watch]=batch.map(r=>r.results),latestMeta=batch.at(-1).meta;
  const variants={o:{},g:{}},totals={o:{},g:{}};for(const d of rawDepts){const name=canonDept(d.dept);(variants[d.grp][name]??=[]).push(d.dept);totals[d.grp][name]=(totals[d.grp][name]||0)+d.c}
  await writeCache(env,'deptmap',variants);
  const depts=['o','g'].flatMap(grp=>Object.entries(totals[grp]).filter(([,c])=>c>1).sort((a,b)=>b[1]-a[1]).slice(0,150).map(([dept,c])=>({grp,dept,c})));
  // Newest open tenders from the copy refreshed every three hours, so the home page never waits for the archive.
  const copy=await readCache(env,'tenders'),nowIST=new Date(Date.now()+19800000).toISOString().slice(0,19),newest=(copy?.data?.results||[]).filter(t=>t.closing_at>nowIST&&!(t.published_at&&t.closing_at<t.published_at)).slice(0,3).map(t=>({tender_id:t.tender_id,title:str(t.title).slice(0,400),short_name:t.short_name||undefined,organisation:t.organisation,status:'live',value_inr:t.value_inr??null,published_at:t.published_at,closing_at:t.closing_at}));
  const data={working,years,depts,latest:{orders:latestO.map(shape),gazette:latestG.map(shape),tenders:newest,tendersAt:copy?.updated||null},watch:watch[0],
    gazette:jobs.filter(j=>j.kind==='extraordinary'||j.kind==='ordinary').map(j=>({edition:j.kind,year:j.year,listed:j.listed,stored:j.stored,checked:j.done_at,error:j.error||undefined,...(j.note?JSON.parse(j.note):{})})),
    orders:jobs.filter(j=>j.kind==='go').map(j=>({dept:j.label,year:j.year,listed:j.listed,stored:j.stored,checked:j.done_at,error:j.error||undefined,...(j.note?JSON.parse(j.note):{})})),
    tenders:jobs.filter(j=>j.kind==='tcount').map(j=>({year:j.year,count:j.listed,checked:j.done_at,...(j.note?JSON.parse(j.note):{})})),
    pending:jobs.filter(j=>!j.done_at).length};
  const recent=(await env.DB.prepare('SELECT * FROM records WHERE grp=?1 AND date>=?2 UNION ALL SELECT * FROM records WHERE grp=?3 AND date>=?2 ORDER BY date DESC LIMIT 1500').bind('o',daysAgo(30),'g').all()).results.map(shape);
  const listed=recent.map(x=>({...x,...priorityOf(x)})).filter(x=>x.score>=2).sort((a,b)=>b.score-a.score||b.date.localeCompare(a.date)||(b.amount||0)-(a.amount||0)),docs=new Set(),series=new Map();
  // One entry per document and at most two from a run of near-identical subjects.
  const top=listed.filter(x=>{const key=x.title.toLowerCase().replace(/[^a-z0-9\u0b80-\u0bff]+/g,'').slice(0,45),n=series.get(key)||0;if(docs.has(x.source)||n>=2)return false;docs.add(x.source);series.set(key,n+1);return true}).slice(0,20);
  await writeCache(env,'priority',{since:daysAgo(30),considered:recent.length,results:top});data.priority=top.slice(0,5);
  // One checkpoint a day: the first counts after midnight, for before-and-after reports.
  const day='checkpoint:'+todayIST(),size=latestMeta?.size_after||null;data.storage=size;
  if(!await env.DB.prepare('SELECT 1 FROM source_cache WHERE name=?').bind(day).first())await writeCache(env,day,{years:data.years,pending:data.pending,watch:data.watch,tenders:data.tenders.reduce((n,t)=>n+(t.count||0),0),storage:size});
  await writeCache(env,'coverage',data);
  // A total appears on the home page only once every year has been counted.
  await writeCache(env,'home',{total:years.reduce((n,y)=>n+y.c,0),years:data.years.reduce((m,y)=>{const k=m[y.kind]??={count:0,from:9999,to:0};k.count+=y.c;k.from=Math.min(k.from,y.y);k.to=Math.max(k.to,y.y);return m},{}),depts,latest:data.latest,priority:data.priority,...(data.tenders.every(t=>t.count!=null)?{tenders:data.tenders.reduce((n,t)=>n+(t.count||0),0),awards:data.tenders.reduce((n,t)=>n+(t.awarded||0),0)}:{}),watch:data.watch,working,pending:data.pending});
  return data;
}
async function storedJson(env,name,seconds){const row=await env.DB.prepare('SELECT body,updated_at FROM source_cache WHERE name=?').bind(name).first();if(!row)return json({error:'This page is being prepared. Please try again in a few minutes.'},503);return new Response(row.body.replace(/^\{/,'{"updated":"'+row.updated_at+'",'),{headers:{'content-type':'application/json; charset=utf-8','cache-control':'public, max-age='+seconds,'x-content-type-options':'nosniff'}})}
// The shape the site already uses for a record.
function shape(r){const x={...(r.extra?JSON.parse(r.extra):{}),...(SUMMARIES[r.id]||{})},g=r.grp==='g';const out={id:r.id,ref:r.ref,department:canonDept(r.dept),title:r.title,...(x.short?{shortTitle:x.short}:{}),...(x.summary?{summary:x.summary}:{}),...(x.titleTa?{titleTa:x.titleTa}:{}),...(x.summaryTa?{summaryTa:x.summaryTa}:{}),...(x.metric?{metric:x.metric,metricTa:x.metricTa}:{}),date:r.date,amount:x.amount??r.amount??null,...(r.amb&&x.amount==null?{amountAmbiguous:true}:{}),source:r.source,archive:r.archive,recordType:g?'gazette':r.kind,...(g?{gazette:true,edition:r.kind,issueNumber:r.issue,...(r.go_ref?{goReference:r.go_ref}:{})}:{}),origin:r.origin};out.rev=revision(out);return out}
// Official subjects are mostly in English, so common Tamil search words also look for the English one. Matched by word stem.
const TAMIL_WORDS=Object.entries({'குடிநீர்':'water','நீர்':'water','தண்ணீர்':'water','பள்ளி':'school','கல்வி':'education','கல்லூரி':'college','மாணவ':'student','மருத்துவமனை':'hospital','மருத்துவ':'medical','சுகாதார':'health','சாலை':'road','நெடுஞ்சாலை':'highway','பால':'bridge','பேருந்து':'bus','போக்குவரத்து':'transport','விவசாய':'farmer','உழவர்':'farmer','வேளாண்':'agriculture','மீனவ':'fishermen','மீன்':'fisheries','வீட்டு':'housing','வீடு':'house','நில':'land','மின்':'electric','மின்சார':'electric','எரிசக்தி':'energy','வன':'forest','சுற்றுச்சூழல்':'environment','மகளிர்':'women','பெண்':'women','குழந்தை':'child','ஓய்வூதிய':'pension','நல':'welfare','நிதி':'fund','வரி':'tax','வெள்ள':'flood','வறட்சி':'drought','புயல்':'cyclone','தேர்தல்':'election','ஊராட்சி':'panchayat','நகராட்சி':'municipal','மாநகராட்சி':'corporation','கோயில்':'temple','கோவில்':'temple','சென்னை':'chennai','மதுரை':'madurai','கோயம்புத்தூர்':'coimbatore','கோவை':'coimbatore','திருச்சி':'tiruchirappalli','சேலம்':'salem','திட்ட':'scheme','விதி':'rules','சட்ட':'act','ஆணை':'order','கட்டட':'building','கட்டிட':'building'}).sort((a,b)=>b[0].length-a[0].length);
const inEnglish=w=>/[\u0b80-\u0bff]/.test(w)?TAMIL_WORDS.find(([k])=>w===k||(k.length>=3&&w.startsWith(k.replace(/்$/,''))))?.[1]:null;
const englishQuery=q=>/[\u0b80-\u0bff]/.test(q)?str(q).split(/\s+/).map(w=>inEnglish(w)||w).join(' '):q;
// Every word must match; words match from their beginning and numbers exactly. "G.O.", "No." and similar are ignored.
function ftsQuery(q){const words=str(q).toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(w=>w&&!['g','o','go','no','nos','dt','dated','the','of','and'].includes(w)).slice(0,8);return {match:words.map(w=>{const en=inEnglish(w);return /^\d+$/.test(w)?'"'+w+'"':en?'("'+w+'"* OR "'+en+'"*)':'"'+w+'"*'}).join(' AND '),numbers:words.filter(w=>/^\d+$/.test(w))}}
const isDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'');
// Exact totals above this would mean reading every match; the site then shows "50,000+".
const COUNT_CAP=50000;
async function searchRecords(env,p){
  const where=[],args=[],bind=v=>{args.push(v);return '?'+args.length};let from='records r';
  const q=str(p.get('q')).slice(0,150),grp={orders:'o',gazette:'g'}[p.get('group')],kind=p.get('kind'),f=ftsQuery(q);
  if(q&&!f.match)return {count:0,results:[],groups:{}};
  if(f.match){from='records_fts f JOIN records r ON r.n=f.rowid';where.push('records_fts MATCH '+bind(f.match))}
  const scope=where.slice(),scopeArgs=args.slice();
  if(grp)where.push('r.grp='+bind(grp));if(/^[a-z]{2,15}$/.test(kind||''))where.push('r.kind='+bind(kind));
  if(p.get('dept')){const name=p.get('dept').slice(0,150),m=(await readCache(env,'deptmap'))?.data||{},all=[...new Set([name,...(grp!=='g'?m.o?.[name]||[]:[]),...(grp!=='o'?m.g?.[name]||[]:[])])].slice(0,60);where.push('r.dept IN ('+all.map(bind).join(',')+')')}
  if(isDate(p.get('from')))where.push('r.date>='+bind(p.get('from')));if(isDate(p.get('to')))where.push('r.date<='+bind(p.get('to')));
  const gov=govRanges(p.get('gov'));if(p.get('gov')){if(!gov.length)return {count:0,results:[]};where.push('('+gov.map(([a,b])=>'(r.date>='+bind(a)+(b?' AND r.date<='+bind(b):'')+')').join(' OR ')+')')}
  const exporting=p.get('export')==='1',after=Math.max(0,Math.floor(Number(p.get('after'))||0)),countWhere=where.slice(),countArgs=args.slice();
  // Downloads continue from the last record's number, which avoids rereading earlier pages.
  if(exporting)where.push('r.n>'+bind(after));
  // Pages after the first continue from the last record shown, so deep pages cost the same as the first one.
  const cursor=str(p.get('cursor')).match(/^(\d{4}-\d{2}-\d{2})\.(\d+)$/),useCursor=cursor&&!exporting&&!f.numbers.length;
  if(useCursor){const d=bind(cursor[1]),n=bind(Number(cursor[2]));where.push('(r.date<'+d+' OR (r.date='+d+' AND r.n>'+n+'))')}
  const filtered=where.length?' WHERE '+where.join(' AND '):'',simple=grp&&countWhere.length===1;
  const limit=Math.max(1,Math.min(exporting?500:50,Number(p.get('limit'))||20)),offset=Math.max(0,Math.min(100000,Math.floor(Number(p.get('offset'))||0)));
  const best=f.numbers.length&&!exporting?"(' '||replace(replace(replace(r.ref,'.',' '),')',' '),'/',' ')||' ' LIKE "+bind('% '+f.numbers[0]+' %')+') DESC,':'';
  const list=env.DB.prepare('SELECT r.* FROM '+from+filtered+(exporting?' ORDER BY r.n LIMIT '+limit:' ORDER BY '+best+'r.date DESC,r.n LIMIT '+limit+' OFFSET '+(useCursor?0:offset))).bind(...args);
  let count=null,groups;const saved=simple?(await readCache(env,'home'))?.data:null;
  const statements=[list];
  if(saved)count=Object.entries(saved.years).filter(([k])=>(grp==='g')===['extraordinary','ordinary'].includes(k)).reduce((n,[,v])=>n+v.count,0);
  else if(!after)statements.push(env.DB.prepare('SELECT count(*) c FROM (SELECT 1 FROM '+from+(countWhere.length?' WHERE '+countWhere.join(' AND '):'')+' LIMIT '+(COUNT_CAP+1)+')').bind(...countArgs));
  if(f.match&&p.get('groups')==='1')statements.push(env.DB.prepare('SELECT r.grp,count(*) c FROM '+from+' WHERE '+scope.join(' AND ')+' GROUP BY 1').bind(...scopeArgs));
  const rs=await env.DB.batch(statements);if(!saved&&!after)count=rs[1].results[0].c;const capped=count>COUNT_CAP;if(capped)count=COUNT_CAP;
  if(p.get('groups')==='1'&&f.match)groups=Object.fromEntries(rs.at(-1).results.map(g=>[g.grp==='g'?'gazette':'orders',g.c]));
  const end=rs[0].results.at(-1);
  return {count,...(capped?{more:true}:{}),...(end&&!exporting&&!f.numbers.length&&rs[0].results.length===limit?{cursor:end.date+'.'+end.n}:{}),...(exporting?{after:rs[0].results.at(-1)?.n||after}:{}),results:rs[0].results.map(shape),...(groups?{groups}:{})};
}
const significant=s=>new Set(str(s).toLowerCase().split(/[^a-z]+/).filter(w=>w.length>3&&!['department','welfare','development','management'].includes(w)));
const sameDept=(a,b)=>{const x=significant(a),y=significant(b);for(const w of x)if(y.has(w))return true;return false};
async function getRecord(env,id,related=true){
  id=str(id).slice(0,400);const find=x=>env.DB.prepare('SELECT * FROM records WHERE id=?').bind(x).first();
  let r=await find(id);if(!r){const a=await env.DB.prepare('SELECT id FROM aliases WHERE old_id=?').bind(id).first();if(a)r=await find(a.id)}
  if(!r)return null;const out=shape(r);
  if(related&&r.go_key){const {results}=await env.DB.prepare('SELECT * FROM records WHERE go_key=? AND n<>? LIMIT 20').bind(r.go_key,r.n).all();const same=results.filter(x=>sameDept(x.dept+' '+(x.go_ref||''),r.dept+' '+(r.go_ref||''))).slice(0,6).map(shape);if(same.length)out.related=same}
  return out;
}
const attr=s=>str(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clip=(s,n)=>{s=str(s).replace(/\s+/g,' ');return s.length>n?s.slice(0,n-1).replace(/\s+\S*$/,'')+'…':s};
const longDate=d=>isDate(str(d).slice(0,10))?new Date(d.slice(0,10)+'T00:00:00Z').toLocaleDateString('en-IN',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'}):'';
// The normal page with this record's own title, description and content, so links preview correctly and work without scripts.
function recordPage(origin,path,r,kind,status=200,picture=null){
  let html=PAGE;
  if(r){const tender=kind==='tender',name=tender?(r.short_name||r.title):r.shortTitle||r.title,ref=r.ref||r.tender_id,by=r.department||r.organisation||'',date=longDate(r.date||r.published_at),type=tender?'Tender':r.gazette?'Gazette':r.recordType==='letter'?'Government letter':'Government order';
    const heading=clip(name,110),about=clip([type,ref,by,date].filter(Boolean).join(' · ')+'. '+(r.summary||(tender?r.work_description:'')||name),250),url=origin+path;
    const put=(p,v)=>{html=html.replace(p,(_,a,b)=>a+attr(v)+b)};
    html=html.replace(/<title>[^<]*<\/title>/,()=>'<title>'+attr(heading)+' | Tamil Nadu Data Watch</title><link rel="canonical" href="'+attr(url)+'">');
    put(/(<meta name="description" content=")[^"]*(")/,about);put(/(<meta property="og:title" content=")[^"]*(")/,heading);put(/(<meta property="og:description" content=")[^"]*(")/,about);put(/(<meta property="og:url" content=")[^"]*(")/,url);if(picture){put(/(<meta property="og:image" content=")[^"]*(")/,origin+picture.path);put(/(<meta property="og:image:width" content=")[^"]*(")/,picture.width);put(/(<meta property="og:image:height" content=")[^"]*(")/,picture.height);put(/(<meta property="og:image:alt" content=")[^"]*(")/,picture.alt_en||heading)}
    html=html.replace('property="og:type" content="website"','property="og:type" content="article"');
    if(namesPerson(r))html=html.replace('<meta name="description"','<meta name="robots" content="noindex"><meta name="description"');
    const source=tender?(r.page_url||'https://tntenders.gov.in/'):r.source;
    html=html.replace('<section id="home">','<section id="home" hidden>').replace('<section id="detail" hidden></section>',()=>'<section id="detail"><h1 class="detailtitle">'+attr(name)+'</h1><p>'+attr([type,ref,by,date].filter(Boolean).join(' · '))+'</p><p><a href="'+attr(source)+'" rel="noopener">Original source</a></p></section><script type="application/json" id="recordData">'+JSON.stringify({kind,record:r}).replace(/</g,'\\u003c')+'</script>');
  }
  return new Response(html,{status,headers:{'content-type':'text/html; charset=utf-8','cache-control':r?'public, max-age=600':'no-store','x-content-type-options':'nosniff','referrer-policy':'strict-origin-when-cross-origin'}});
}
// Shared pictures: public/images/index.json maps topics and records to files. Read at most every ten minutes.
let imageIndex=null,imageIndexAt=0;
async function images(env,origin){if(imageIndex&&Date.now()-imageIndexAt<600000)return imageIndex;try{const r=await env.ASSETS.fetch(new Request(origin+'/images/index.json'));if(r.ok){imageIndex=await r.json();imageIndexAt=Date.now()}}catch{}return imageIndex||{topics:{},records:{}}}
// Link previews need a PNG, JPEG or WebP; drawings are used on the page itself.
async function previewImage(env,origin,r){const list=await images(env,origin),own=list.records?.[r.id||r.tender_id],topic=list.topics?.[topicOf(r)[0]],ok=x=>x?.path&&/\.(png|jpe?g|webp)$/i.test(x.path)&&x.width>=600;return ok(own)&&own.rev===(r.rev||revision(r))?own:ok(topic)?topic:null}
const SITEMAP_SIZE=5000,xml=body=>new Response('<?xml version="1.0" encoding="UTF-8"?>'+body,{headers:{'content-type':'application/xml; charset=utf-8','cache-control':'public, max-age=21600'}});
async function sitemap(env,origin,part){
  if(!part){const top=(await env.DB.prepare('SELECT max(n) m FROM records').first())?.m||0,pages=Math.ceil(top/SITEMAP_SIZE);return xml('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+Array.from({length:pages},(_,i)=>'<sitemap><loc>'+origin+'/sitemap-'+(i+1)+'.xml</loc></sitemap>').join('')+'</sitemapindex>')}
  const {results}=await env.DB.prepare('SELECT id FROM records WHERE n>? AND n<=?').bind((part-1)*SITEMAP_SIZE,part*SITEMAP_SIZE).all();
  return xml('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+(part===1?'<url><loc>'+origin+'/</loc></url>':'')+results.map(r=>'<url><loc>'+attr(origin+'/record/'+encodeURIComponent(r.id))+'</loc></url>').join('')+'</urlset>');
}
async function deadlines(env,p){
  const mode=p.get('mode')==='changed'?'changed':'closing',now=new Date(Date.now()+19800000).toISOString().slice(0,19),where=[],args=[];
  if(mode==='closing'){args.push(now);where.push('closing_at>?1');const days=Number(p.get('days'));if(days>0&&days<=90){args.push(new Date(Date.now()+19800000+days*DAY).toISOString().slice(0,19));where.push('closing_at<=?'+args.length)}}else where.push('changed_at IS NOT NULL');
  if(p.get('org')){args.push(p.get('org').slice(0,150));where.push('org=?'+args.length)}
  const q=str(p.get('q')).slice(0,100);if(q){args.push('%'+q.replace(/[%_]/g,' ')+'%');where.push('(title LIKE ?'+args.length+' OR tender_id LIKE ?'+args.length+')')}
  if(p.get('notices')==='1')where.push('notices>0');
  const limit=Math.max(1,Math.min(50,Number(p.get('limit'))||20)),offset=Math.max(0,Math.min(20000,Number(p.get('offset'))||0)),w=' WHERE '+where.join(' AND ');
  const [list,total,last]=await env.DB.batch([env.DB.prepare('SELECT * FROM tender_watch'+w+' ORDER BY '+(mode==='changed'?'changed_at DESC':'closing_at')+' LIMIT '+limit+' OFFSET '+offset).bind(...args),env.DB.prepare('SELECT count(*) c FROM tender_watch'+w).bind(...args),env.DB.prepare("SELECT max(done_at) d,min(done_at) f FROM jobs WHERE kind='watch'")]);
  return {count:total.results[0].c,updated:last.results[0].d,watchingSince:last.results[0].f,results:list.results.map(t=>({tender_id:t.tender_id,title:t.title,organisation:t.org,value_inr:t.value,published_at:t.published_at,closing_at:t.closing_at,first_closing_at:t.first_closing_at,deadline_changed_at:t.changed_at,notices:t.notices,status:'live'}))};
}
async function deadlineHistory(env,id){try{const w=await env.DB.prepare('SELECT first_closing_at,closing_at,changed_at FROM tender_watch WHERE tender_id=? AND changed_at IS NOT NULL').bind(id).first();return w?{first:w.first_closing_at,current:w.closing_at,noticed:w.changed_at}:null}catch{return null}}
// Routes for this module; null lets the main handler continue.
async function recordRoutes(req,env,u){
  const path=u.pathname;
  if(path==='/api/records')return new Response(JSON.stringify(await searchRecords(env,u.searchParams)),{headers:{'content-type':'application/json; charset=utf-8','cache-control':'public, max-age=300','x-content-type-options':'nosniff'}});
  if(path.startsWith('/api/record/')){const r=await getRecord(env,decodeURIComponent(path.slice(12)));return r?json(r):json({error:'Record not found.'},404)}
  if(path==='/api/home')return storedJson(env,'home',300);
  if(path==='/api/priority')return storedJson(env,'priority',900);
  // Infographic drawn on request from the record's fields. Nothing is generated ahead or stored for each record.
  const card=path.match(/^\/card\/(tender\/)?(.+)\.svg$/);
  if(card){const id=decodeURIComponent(card[2]);let r=null;if(card[1]){if(/^[a-zA-Z0-9_-]{1,100}$/.test(id))try{r=await (await fetchSource(TENDER_API+'/tenders/'+id,DETAIL_TIMEOUT)).json();r={...r,...awardInfo(r)}}catch{}}else r=await getRecord(env,id,false);
    if(!r)return json({error:'Record not found.'},404);const tag='"'+revision(r)+(u.searchParams.get('lang')==='ta'?'t':'e')+'"',headers={'content-type':'image/svg+xml; charset=utf-8','cache-control':'public, max-age=86400','etag':tag,'x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; img-src data:"};
    return req.headers.get('if-none-match')===tag?new Response(null,{status:304,headers}):new Response(infographic(r,u.searchParams.get('lang')==='ta'),{headers})}
  if(path==='/api/coverage')return storedJson(env,'coverage',900);
  if(path==='/api/deadlines')return json(await deadlines(env,u.searchParams));
  if(path==='/sitemap.xml')return sitemap(env,u.origin,0);
  const sm=path.match(/^\/sitemap-(\d{1,3})\.xml$/);if(sm)return sitemap(env,u.origin,Number(sm[1]));
  const old=path==='/'&&u.searchParams.get('record');
  if(old)return Response.redirect(u.origin+'/record/'+(u.searchParams.get('type')==='tender'?'tender/':'')+encodeURIComponent(old),302);
  if(path.startsWith('/record/tender/')){const id=decodeURIComponent(path.slice(15));if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id))return recordPage(u.origin,path,null,'tender',404);let r=null;try{r=await (await fetchSource(TENDER_API+'/tenders/'+id,DETAIL_TIMEOUT)).json();const h=await deadlineHistory(env,id);r={...r,...awardInfo(r),mode:'live archive',...(h?{deadline_history:h}:{})}}catch{}return recordPage(u.origin,path,r,'tender',200,r&&await previewImage(env,u.origin,r))}
  if(path.startsWith('/record/')){const r=await getRecord(env,decodeURIComponent(path.slice(8)));return recordPage(u.origin,r?'/record/'+encodeURIComponent(r.id):path,r,r?.gazette?'gazette':'go',r?200:404,r&&await previewImage(env,u.origin,r))}
  return null;
}
