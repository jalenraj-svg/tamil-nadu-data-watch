// Counting reads every record twice, so the counts are kept until a list has really added or changed something.
// During a long load they are renewed about once an hour.
async function recordCounts(env,working,fresh){
  const last=await env.DB.prepare('SELECT day,added,updated FROM daily ORDER BY day DESC LIMIT 1').first(),mark=last?[last.day,last.added,last.updated].join():'',old=fresh?null:await readCache(env,'counts'),age=old?Date.now()-Date.parse(old.updated):Infinity;
  if(Array.isArray(old?.data.orderDepartments)&&age<(old.data.mark===mark?DAY:working?55*60000:0))return old.data;
  const [counted,watch]=(await env.DB.batch([
    env.DB.prepare("SELECT * FROM (WITH g AS MATERIALIZED (SELECT grp,kind,dept,CAST(substr(date,1,4) AS INTEGER) y,count(*) c FROM records WHERE same_as IS NULL GROUP BY 1,2,3,4) SELECT 1 years,grp,kind name,y,sum(c) c,NULL order_c,NULL first_y,NULL last_y FROM g GROUP BY grp,kind,y UNION ALL SELECT 0,grp,dept,NULL,sum(c),sum(CASE WHEN grp='o' AND kind IN ('go','letter','cited') THEN c ELSE 0 END),min(CASE WHEN grp='o' AND kind IN ('go','letter','cited') AND y>0 THEN y END),max(CASE WHEN grp='o' AND kind IN ('go','letter','cited') AND y>0 THEN y END) FROM g GROUP BY grp,dept) ORDER BY years DESC,c DESC LIMIT 4000"),
    env.DB.prepare("SELECT count(*) c,sum(changed_at IS NOT NULL) changed,min(first_closing_at) f FROM tender_watch")])).map(r=>r.results);
  const byYear=counted.filter(r=>r.years),variants={o:{},g:{},d:{}},totals={o:{},g:{},d:{}},yearsList={o:[],g:[],d:[]},orderStats=new Map();
  for(const r of byYear)if(r.y>=1800&&!yearsList[r.grp].includes(r.y))yearsList[r.grp].push(r.y);for(const l of Object.values(yearsList))l.sort((a,b)=>b-a);
  for(const d of counted)if(!d.years){const name=canonDept(d.name);(variants[d.grp][name]??=[]).push(d.name);totals[d.grp][name]=(totals[d.grp][name]||0)+d.c;
    if(d.grp==='o'&&d.order_c>0){const o=orderStats.get(name)||{dept:name,count:0,from:null,to:null};o.count+=d.order_c;if(d.first_y!=null)o.from=o.from==null?d.first_y:Math.min(o.from,d.first_y);if(d.last_y!=null)o.to=o.to==null?d.last_y:Math.max(o.to,d.last_y);orderStats.set(name,o)}}
  await writeCache(env,'deptmap',variants,true);
  const data={mark,yearsList,orderDepartments:[...orderStats.values()].sort((a,b)=>b.count-a.count||a.dept.localeCompare(b.dept)),years:byYear.map(r=>({kind:r.name,y:r.y,c:r.c})),depts:['o','g','d'].flatMap(grp=>Object.entries(totals[grp]).filter(([,c])=>c>1).sort((a,b)=>b[1]-a[1]).slice(0,150).map(([dept,c])=>({grp,dept,c}))),watch:watch[0]};
  await writeCache(env,'counts',data);return data;
}
// One order list is one department and one year. A list that fails now may have been read before; its records stay and it still counts as read.
const listState=j=>j.error?'failing':!j.done_at?'unread':j.listed?'read':'empty';
// The share is rounded down, so 100% means every known list. Years still unknown to this site cannot be counted.
function listSummary(jobs){const n={total:jobs.length,read:0,empty:0,failing:0,unread:0,everRead:0};for(const j of jobs){n[listState(j)]++;if(j.done_at)n.everRead++}// A list of the new year that has not been read yet is counted apart in words, so it does not read like a broken old list.
  const year=new Date(Date.now()+198e5).getUTCFullYear(),failingNew=jobs.filter(j=>j.error&&!j.done_at&&+j.year===year).length;return {...n,...(failingNew?{failingNew,newYear:year}:{}),percent:n.total?Math.floor(1000*n.everRead/n.total)/10:0}}
// Yearly tender counts from the archive's bulk file (scripts/refresh-tenders.mjs), renewed weekly without a database job. If the file cannot be read, the last counts stay.
async function tenderCoverage(env){try{
  const s=JSON.parse(await readAsset(env,'/data/tenders/summary.json')),checked=new Date(s.made+'+05:30').toISOString(),{years,...stats}=coverageTenderStats({},s);
  if(!stats.full)throw Error('Inconsistent tender snapshot');
  return {tenders:s.years.map(y=>({year:y.year,count:y.all,checked,awarded:y.awarded,cancelled:y.cancelled})),tenderArchive:{...stats,checked}};
}catch{return {tenders:(await readCache(env,'coverage'))?.data.tenders||[],tenderArchive:null}}}

// Counts, department lists and latest entries, prepared once so that visits need no counting.
async function buildCoverage(env,working=false,fresh=false){
  const {years,yearsList,depts,orderDepartments,watch}=await recordCounts(env,working,fresh),batch=await env.DB.batch([
    env.DB.prepare("SELECT * FROM records WHERE grp='o' AND same_as IS NULL ORDER BY date DESC,n LIMIT 6"),
    env.DB.prepare("SELECT * FROM records WHERE grp='g' AND same_as IS NULL AND kind<>'part' ORDER BY date DESC,n LIMIT 6"),
    env.DB.prepare("SELECT name,kind,part,label,year,listed,stored,note,error,done_at FROM jobs WHERE kind<>'watch'"),
    env.DB.prepare("SELECT CASE WHEN json_extract(r.extra,'$.check.stale')=1 THEN 'waiting' ELSE coalesce(json_extract(r.extra,'$.check.s'),'waiting') END s,count(*) c FROM records r WHERE "+CHECKABLE+" GROUP BY 1")]),[latestO,latestG,jobs,compared]=batch.map(r=>r.results),orderLists=jobs.filter(j=>j.kind==='go'),latestMeta=batch.at(-1).meta;
  // The words of a subject can all stand in a file about something else. Where the read summary shows that, the record counts as a conflict, as on its own page.
  const wrong=(await env.DB.prepare("SELECT r.title,json_extract(r.extra,'$.story') story FROM records r WHERE "+CHECKABLE+" AND json_extract(r.extra,'$.check.s')='official' AND coalesce(json_extract(r.extra,'$.check.stale'),0)<>1 AND json_extract(r.extra,'$.story.title') IS NOT NULL").all()).results.filter(r=>{try{return storyOffTopic(r.title,JSON.parse(r.story))}catch{return false}}).length;
  if(wrong){const official=compared.find(x=>x.s==='official'),conflict=compared.find(x=>x.s==='conflict');official.c-=wrong;if(conflict)conflict.c+=wrong;else compared.push({s:'conflict',c:wrong})}
  for(const j of jobs)if(j.error===RUNNING)j.error=null; // being read at this moment
  // Newest open tenders from the copy refreshed every three hours, so the home page never waits for the archive.
  const copy=await readCache(env,'tenders'),nowIST=new Date(Date.now()+19800000).toISOString().slice(0,19),newest=(copy?.data?.results||[]).filter(t=>t.closing_at>nowIST&&!publishedWrong(t)).slice(0,3).map(t=>({tender_id:t.tender_id,title:str(t.title).slice(0,400),short_name:t.short_name||undefined,organisation:t.organisation,status:'live',value_inr:t.value_inr??null,published_at:t.published_at,closing_at:t.closing_at}));
  const data={working,years,depts,orderDepartments,latest:{orders:latestO.map(r=>shape(r)),gazette:await withGazetteChecks(env,latestG.map(r=>shape(r))),tenders:newest,tendersAt:copy?.updated||null},watch,
    gazette:jobs.filter(j=>j.kind==='extraordinary'||j.kind==='ordinary').map(j=>({edition:j.kind,year:j.year,listed:j.listed,stored:j.stored,checked:j.done_at,error:j.error||undefined,...(j.note?JSON.parse(j.note):{})})),
    sites:jobs.filter(j=>j.kind==='site').map(j=>({site:j.part,listed:j.listed,stored:j.stored,checked:j.done_at,error:j.error||undefined,...(j.note?JSON.parse(j.note):{})})),documents:jobs.filter(j=>j.kind==='docs').reduce((n,j)=>({lists:n.lists+1,read:n.read+(j.done_at?1:0)}),{lists:0,read:0}),
    lists:listSummary(orderLists),compared:Object.fromEntries(compared.map(x=>[x.s,x.c])),comparedGazette:await gazetteTally(env,years.reduce((n,y)=>n+(y.kind==='extraordinary'?y.c:0),0)),
    orders:orderLists.map(j=>({dept:j.label,year:j.year,state:listState(j),listed:j.listed,stored:j.stored,checked:j.done_at,error:j.error||undefined,...(j.note?JSON.parse(j.note):{})})),
    ...(await tenderCoverage(env)),
    pending:jobs.filter(j=>!j.done_at&&!['docs','notes','links','dedupe','plan','recheck','outcome','verify'].includes(j.kind)).length,failing:jobs.filter(j=>j.error).length};
  const recent=(await env.DB.prepare('SELECT * FROM records WHERE grp=?1 AND date>=?2 AND same_as IS NULL UNION ALL SELECT * FROM records WHERE grp=?3 AND date>=?2 AND same_as IS NULL ORDER BY date DESC LIMIT 1500').bind('o',daysAgo(30),'g').all()).results.map(r=>shape(r));
  // What was added or changed in the last 30 days, for "since your last visit". Found while the counts are made, so that no visit has to search for it.
  const from=new Date(Date.now()-30*DAY).toISOString(),limit=120,late="date>=date(added_at,'-30 days')",pick=(what,cond,at)=>env.DB.prepare("SELECT * FROM (SELECT id,title,ref,dept,date,kind,grp,source,"+at+" at,'"+what+"' what FROM records WHERE same_as IS NULL AND kind<>'part' AND "+at+">=?1 AND "+cond+" ORDER BY "+at+" DESC LIMIT "+limit+")").bind(from);
  const moved=(await env.DB.batch([pick('new',late,'added_at'),pick('older','NOT('+late+')','added_at'),pick('changed','changed_at>added_at','changed_at')])).flatMap(x=>x.results);
  await writeCache(env,'changes',{from,limit,results:moved.map(r=>({id:r.id,title:str(r.title).slice(0,300),ref:r.ref,department:canonDept(r.dept),date:r.date,at:r.at,what:r.what,...(r.grp==='g'?{gazette:true}:{})}))});
  const listed=(await withGazetteChecks(env,recent)).map(x=>({...x,...priorityOf(x)})).filter(x=>x.score>=2).sort((a,b)=>b.score-a.score||b.date.localeCompare(a.date)||(b.amount||0)-(a.amount||0)),docs=new Set(),series=new Map();
  // One entry per document and at most two from a run of near-identical subjects.
  const top=listed.filter(x=>{const key=x.title.toLowerCase().replace(/[^a-z0-9\u0b80-\u0bff]+/g,'').slice(0,45),n=series.get(key)||0;if(docs.has(x.source)||n>=2)return false;docs.add(x.source);series.set(key,n+1);return true}).slice(0,20);
  // Documents to read after these: the largest sums sanctioned in the same days, one entry for each document.
  const listedDocs=new Set(top.map(x=>x.source)),sums=recent.filter(x=>x.recordType==='go'&&x.amount>=1e7&&['sanction','release','revised'].includes(x.amountKind)).sort((a,b)=>b.amount-a.amount||b.date.localeCompare(a.date)).filter(x=>!listedDocs.has(x.source)&&listedDocs.add(x.source)).slice(0,20);
  await writeCache(env,'priority',{since:daysAgo(30),considered:recent.length,results:top,sanctions:sums.map(x=>({id:x.id,ref:x.ref,title:x.title,date:x.date,amount:x.amount,source:x.source,rev:x.rev}))},true);data.priority=top.slice(0,10);
  // One checkpoint a day: the first counts after midnight, for before-and-after reports.
  const day='checkpoint:'+todayIST(),size=latestMeta?.size_after||null;data.storage=size;
  if(!await env.DB.prepare('SELECT 1 FROM source_cache WHERE name=?').bind(day).first())await writeCache(env,day,{years:data.years,pending:data.pending,watch:data.watch,tenders:data.tenders.reduce((n,t)=>n+(t.count||0),0),storage:size});
  await writeCache(env,'coverage',data);
  // Orders whose comparison needs a person: the differing ones first, then those whose document could not be read.
  const review=(await env.DB.prepare("SELECT r.id,r.ref,r.date,substr(r.title,1,160) title,json_extract(r.extra,'$.check') c,coalesce(json_extract(r.extra,'$.review.data.docRef'),json_extract(r.extra,'$.docRef')) person FROM records r WHERE "+CHECKABLE+" AND json_extract(r.extra,'$.check.stale') IS NOT 1 AND json_extract(r.extra,'$.check.s') IN ('conflict','unread') ORDER BY json_extract(r.extra,'$.check.s'),r.date DESC LIMIT 300").all()).results;
  await writeCache(env,'review',{orders:review.filter(x=>!settledNumber(x)).map(({c,person,...r})=>{const k=JSON.parse(c);return {...r,s:k.s,f:k.f,docRef:k.docRef,docDate:k.docDate}})});
  // Home uses the same full snapshot totals as Coverage. A fallback is labelled dated-only.
  await writeCache(env,'home',{total:years.reduce((n,y)=>n+y.c,0),years:data.years.reduce((m,y)=>{const k=m[y.kind]??={count:0,from:9999,to:0};k.count+=y.c;k.from=Math.min(k.from,y.y);k.to=Math.max(k.to,y.y);return m},{}),yearsList,depts,latest:data.latest,priority:data.priority,...(data.tenderArchive?{tenders:data.tenderArchive.all,awards:data.tenderArchive.awarded,tenderCountScope:'all',tenderCountAt:data.tenderArchive.checked}:data.tenders.length&&data.tenders.every(t=>t.count!=null&&t.awarded!=null)?{tenders:data.tenders.reduce((n,t)=>n+t.count,0),awards:data.tenders.reduce((n,t)=>n+t.awarded,0),tenderCountScope:'dated'}:{}),watch:data.watch,working,pending:data.pending},true);
  return data;
}
// When each kind of source was last asked, when something new or changed last came in, and whether it answers now. Read live, not from the prepared counts.
async function freshness(env){
  const from=daysAgo(75),[jobs,o,g,t,u]=(await env.DB.batch([
    env.DB.prepare("SELECT name,kind,part,year,done_at,error,due FROM jobs WHERE kind IN ('newest','awards') OR kind='watch' AND CAST(part AS INTEGER)<"+SOONEST_PAGES+" OR kind IN ('go','extraordinary','ordinary') AND year>="+(thisYear()-1)),
    env.DB.prepare("SELECT max(max(added_at),coalesce(max(changed_at),'')) m FROM records WHERE grp='o' AND date>=?1").bind(from),env.DB.prepare("SELECT max(max(added_at),coalesce(max(changed_at),'')) m FROM records WHERE grp='g' AND date>=?1").bind(from),
    env.DB.prepare('SELECT max(changed_at) m FROM tender_watch WHERE changed_at IS NOT NULL'),env.DB.prepare("SELECT name,body,updated_at FROM source_cache WHERE name IN ('usage','writes')")])).map(r=>r.results),
    row=n=>{try{return JSON.parse(u.find(x=>x.name===n).body)}catch{return null}},state=row('writes'),usage=budgetState(row('usage'),state?.size||0),now=Date.now();
  const sum=(key,every,pick,changed)=>{const l=jobs.filter(pick),done=l.map(j=>j.done_at).filter(Boolean).sort(),failing=l.filter(j=>j.error&&j.error!==RUNNING).length;if(!l.length)return null;
    return {key,every:every/HOUR,lists:l.length,failing,checked:done.at(-1)||null,oldest:done.length===l.length?done[0]:null,changed:changed||null,state:!done.length?'waiting':failing>l.length/2||done.length<l.length||now-Date.parse(done[0])>3*every+HOUR?'delayed':'ok'}};
  const year=j=>stillCurrent(j.year);
  return {now:new Date(now).toISOString(),level:usage.level,percent:usage.percent,expected:usage.expected,sources:[
    sum('orders',PACE.go,j=>j.kind==='go'&&year(j),o[0]?.m),sum('gazette',PACE.ordinary,j=>/ordinary$/.test(j.kind)&&year(j),g[0]?.m),sum('tenders',PACE.newest,j=>j.kind==='newest'),
    sum('deadlines',PACE.soonest,j=>j.kind==='watch',t[0]?.m),sum('awards',PACE.awards,j=>j.kind==='awards')].filter(Boolean)}}
// The last 24 hours on one small page, so that a daily summary needs no other reading. "new" is recent by its own date; "older" was only found now.
async function dayDigest(env){
  const since=new Date(Date.now()-DAY).toISOString(),ist=new Date(Date.now()+19800000-DAY).toISOString().slice(0,19),[t,d]=(await env.DB.batch([
    env.DB.prepare("SELECT sum(published_at>=?1 AND published_at<=?2) published,sum(changed_at>=?3) deadline_changed,sum(outcome='cancelled' AND outcome_at>=?1) cancelled FROM tender_watch").bind(ist,new Date(Date.now()+19800000).toISOString().slice(0,19),since),
    env.DB.prepare('SELECT day,added,updated,unchanged,duplicates FROM daily ORDER BY day DESC LIMIT 2')])).map(r=>r.results),
    all=(await readCache(env,'changes'))?.data?.results?.filter(r=>r.at>=since)||[],by=w=>all.filter(r=>r.what===w),e=(await readCache(env,'editorial'))?.data,f=await freshness(env);
  return {from:since,to:f.now,records:{new:by('new').length,older_found:by('older').length,changed:by('changed').length,list:by('new').slice(0,15).map(r=>({title:r.title.slice(0,160),ref:r.ref,department:r.department,date:r.date,page:'/record/'+encodeURIComponent(r.id)}))},
    tenders:{published:t[0].published||0,deadline_changed:t[0].deadline_changed||0,cancelled:t[0].cancelled||0},days:d,sources:f.sources.map(s=>({key:s.key,state:s.state,checked:s.checked})),budget_percent:f.expected,
    waiting:e?{faults:e.attention.map(a=>a.what),texts:e.texts.waiting,scenes:e.pictures.scenes.waiting,record_pictures:e.pictures.records.waiting}:null}}
async function storedJson(env,name,seconds){const row=await env.DB.prepare('SELECT body,updated_at FROM source_cache WHERE name=?').bind(name).first();if(!row)return json({error:'This page is being prepared. Please try again in a few minutes.'},503);return new Response(row.body.replace(/^\{/,'{"updated":"'+row.updated_at+'",'),{headers:jsonHeaders(seconds)})}
// The shape the site already uses for a record.
// New: first seen on the official list in the last 48 hours, and dated in the 30 days before that. Older documents that are collected now are not new.
// What was there when the site first read each list (28 December 2026, Gazette parts a day later) was never new to it.
const NEW_FOR=2*DAY,FIRST_READ={part:'2026-12-30'};
function newUntil(r){const at=Date.parse(r.added_at||''),d=Date.parse(str(r.date)+'T00:00:00+05:30');if(!Number.isFinite(at)||!Number.isFinite(d)||r.date.length!==10||at+NEW_FOR<Date.now()||at-d>30*DAY||r.added_at<(FIRST_READ[r.kind]||'2026-12-28T18:00')||!officialLink(r.source))return null;return new Date(at+NEW_FOR).toISOString()}
const NO_FILE=/\/extraordinary\/\d{4}\/$/i;
function shape(r,full=false,includeFinancial=true){const x=r.extra?JSON.parse(r.extra):{},g=r.grp==='g',said=r.amount!=null?cleanGO({title:r.title}):{},kind=said.amount===r.amount&&said.amountKind;
  // Some official Gazette lists link a year's folder instead of a file, which the server refuses. The list page is offered instead; the stored entry is not changed.
  const noFile=g&&NO_FILE.test(r.source||'');
  // While the queued pass catches up, never show an obsolete subject-derived figure,
  // even if the new reader rejects it. Never reinterpret third-party records.
  // Leave missing amounts to the separate PDF evidence checks below.
  if(includeFinancial&&portalOrder(r)&&r.amount!=null&&(said.amount??null)!==r.amount){
    // An earlier comparison or summary must not validate a display-only correction.
    delete x.check;delete x.story;
    r={...r,amount:said.amount??null,amb:said.amountAmbiguous?1:null};
  }
  if(x.review){
    for(const key of ['short','summary','titleTa','summaryTa','metric','metricTa','facts','doc','docRef','posts'])delete x[key];
    const rev=revision({...r,department:canonDept(r.dept),source:noFile?r.archive:r.source});
    if(x.review.rev===rev)Object.assign(x,x.review.data);
  }
  const out={id:r.id,ref:r.ref,department:canonDept(r.dept),title:r.title,...(x.short?{shortTitle:x.short}:{}),...(x.summary?{summary:x.summary}:{}),...(x.titleTa?{titleTa:x.titleTa}:{}),...(x.summaryTa?{summaryTa:x.summaryTa}:{}),...(x.metric?{metric:x.metric,metricTa:x.metricTa}:{}),...(r.grp==='d'?{documentRecord:true}:{}),date:r.date,amount:r.amount??null,...(r.amb?{amountAmbiguous:true}:{}),...(kind?{amountKind:kind}:{}),source:noFile?r.archive:r.source,...(noFile?{noFile:true}:{}),archive:r.archive,recordType:g?'gazette':r.kind,...(g?{gazette:true,edition:r.kind,issueNumber:r.issue,...(r.go_ref?{goReference:r.go_ref}:{})}:{}),origin:r.origin,verification:verification(r)};if(full){if(x.facts)out.facts=x.facts;if(x.doc)out.document=x.doc;if(x.posts)out.posts=x.posts}else if(x.facts)out.read=true;out.rev=revision(out);
  // What the model read in the PDF and the document's text proved. It belongs to one version of the record only.
  // A reading a contributor sent is public only after the site has checked it against its own copy of the document ("checked").
  const offTopic=!!x.story&&!x.story.none&&storyOffTopic(r.title,x.story);
  if(full&&!offTopic&&x.story&&!x.story.none&&x.story.rev===out.rev&&(!x.story.partner||x.story.checked)){const {of,rev,...story}=x.story,s=JSON.stringify(story);out.story=s.search(STRAY)<0?story:JSON.parse(ownScript(s))}
  // The number printed in the document, when a person has read it there and the official list shows another one.
  out.verification=withDocument(out.verification,r.kind==='extraordinary'?{}:x,out.rev,r.ref,r.date);
  // The linked file reads as a different subject: nothing from it is shown, and both are kept for a person to compare.
  if(offTopic){out.identityConflict=true;out.verification={...out.verification,status:'conflict',facts:{...out.verification.facts,subject:'differs'}}}
  if(includeFinancial&&!offTopic){const f=checkedFinancial(r,x,out.rev);
    if(f){out.documentAmount=f;if(f.status==='found'){out.indexAmount=null;out.amount=f.value;out.amountKind=f.kind;delete out.amountAmbiguous;if(f.items){const listed=subjectFinancial(r.title),items=f.items.map(a=>({...a,source:'official_pdf'}));for(const a of listed?.items||[])if(!items.some(b=>a.kind===b.kind))items.push({...a,source:'source_subject'});out.amountBreakdown={source:items.some(a=>a.source==='source_subject')?'mixed':'official_pdf',items}};out.rev=revision(out)}}
    else if(r.kind==='go'&&r.amount==null&&officialLink(r.source)&&/\.pdf(?:$|[?#])/i.test(r.source))out.documentAmount={status:'pending'};
    // Until the PDF has been verified, explicitly labelled subject figures remain list-sourced.
    // A positive PDF conflict never gets overridden by this fallback; an inconclusive read leaves list-only figures labelled as such.
    if(r.kind==='go'&&r.amb&&out.amount==null&&officialLink(r.source)){
      const a=subjectFinancial(r.title);if(a&&out.verification.status!=='conflict'){out.indexAmount=null;out.amount=a.primary.value;out.amountKind=a.primary.kind;delete out.amountAmbiguous;out.amountBreakdown={source:'source_subject',items:a.items};out.rev=revision(out)}
    }
  }
  if(x.dateConflict||x.revisedAmount&&out.verification.status!=='official'){
    out.verification={...out.verification,status:'conflict',fields:[x.dateConflict?'date':'amount']};
  }
  if(out.verification.listRef)out.ref=x.docRef;const fresh=newUntil(r);if(fresh)out.newUntil=fresh;return out}
