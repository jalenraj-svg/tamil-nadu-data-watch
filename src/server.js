const TENDER_API='https://api.reclaim.city/tenders/v1';
const GAZETTE='https://stationeryprinting.tn.gov.in/extra_ordinary_lists.php?id=MjAyNg%3D%3D';
const ORDINARY='https://stationeryprinting.tn.gov.in/Gazette_Publications_2008.php?id=MjAyNg%3D%3D';
// The archive is one shared server: the same broad search has taken 2 s and 32 s. Hence the saved copies below.
const SEARCH_TIMEOUT=25000, SLOW_SEARCH=48000, RECENT_MONTHS=3, DETAIL_TIMEOUT=6000, MAX_LOOKUPS=40, SAVED_AWARDS=100, RECENT_DAYS=210, SEARCH_FRESH=3600000;
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const str=x=>String(x??'').trim();
function unentity(value){const v=str(value);return !v.includes('&')?v:v.replace(/&#(x[0-9a-f]+|[0-9]+);/gi,(_,n)=>{try{return String.fromCodePoint(n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):parseInt(n,10))}catch{return _}}).replace(/&(?:amp|quot|apos|lt|gt|nbsp);/g,x=>({'&amp;':'&','&quot;':'"','&apos;':"'",'&lt;':'<','&gt;':'>','&nbsp;':' '})[x])}
function cleanGO(g){let d={...g,title:unentity(g.title),summary:unentity(g.summary),department:unentity(g.department)};let m=[...d.title.matchAll(/(?:\bRs\.?\s*|₹\s*)(\d[\d,.]*)\s*(crores?|lakhs?|lacs?)?/gi)]; if(m.length>1){d.amount=null;d.amountAmbiguous=true;}else if(m.length===1){let v=Number(m[0][1].replace(/,/g,''));let unit=m[0][2]?.toLowerCase()||'';d.amount=Number.isFinite(v)?Math.round(v*(unit.startsWith('crore')?1e7:unit?1e5:1)*100)/100:null;}return d}
const allowedLink=(value,base)=>{try{const u=new URL(value,base);return u.protocol==='https:'&&/(^|\.)(tn|tnpcb)\.gov\.in$|(^|\.)reclaimchennai\.city$|(^|\.)reclaim\.city$/.test(u.hostname)?u.href:''}catch{return ''}};
async function fetchSource(url,timeout=12000){let r=await fetch(url,{headers:{'User-Agent':'TamilNaduDataWatch/1.0 (public-interest records explorer)','Accept':'application/json,text/html,*/*'},signal:AbortSignal.timeout(timeout),cf:{cacheTtl:300,cacheEverything:true}});if(!r.ok)throw Error('Source HTTP '+r.status);return r;}
async function readCache(env,name){try{let row=await env.DB.prepare('SELECT body,updated_at FROM source_cache WHERE name=?').bind(name).first();return row?{data:JSON.parse(row.body),updated:row.updated_at}:null;}catch{return null}}
async function writeCache(env,name,data){const at=new Date().toISOString();await env.DB.prepare('INSERT INTO source_cache(name,body,updated_at) VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET body=excluded.body,updated_at=excluded.updated_at').bind(name,JSON.stringify(data),at).run();return at;}
// Official Gazette tables omit most </tr> and some </td> tags. As in the HTML spec, a new <tr> or <td> ends the previous one.
function parseRows(html,url){
  const cleaned=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<script\b[\s\S]*?<\/script>/gi,'');
  return cleaned.split(/<tr\b[^>]*>/i).slice(1).map(part=>part.split(/<\/tr\s*>|<\/table\s*>/i)[0].split(/<td\b[^>]*>/i).slice(1).map(cell=>{
    const raw=cell.split(/<\/td\s*>/i)[0],links=!raw.includes('<')?[]:[...raw.matchAll(/<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)].map(a=>allowedLink(unentity(a[1]??a[2]??a[3]),url)).filter(Boolean);
    return {text:unentity(raw.includes('<')?raw.replace(/<[^>]*>/g,' '):raw).replace(/\s+/g,' ').trim(),links};
  })).filter(r=>r.length);
}
function isoDMY(s){const m=str(s).match(/(\d{2})[-\/.](\d{2})[-\/.](\d{4})/);return m?m[3]+'-'+m[2]+'-'+m[1]:null}
function audit(records,observed,minimum,extra={}){const expected=Math.max(observed,minimum);return {records,sourceCount:expected,observedRows:observed,parsedCount:records.length,missing:Math.max(0,expected-records.length),status:records.length<expected?'partial':'synced',...extra}}
function parseExtra(rows,archive=GAZETTE,baseline=0){let out=[],keys=new Map();const numbered=rows.filter(c=>/^\d+$/.test(c[0]?.text)&&isoDMY(c[1]?.text)),listed=numbered.filter(c=>isoDMY(c[1].text)!=='1970-01-01'||c[4]?.text);
 for(const c of listed){if(c.length<7)continue;const date=isoDMY(c[1].text),source=c[2].links[0],subject=c[4].text||c[6].text;if(!source||!subject)continue;const base='gazette-extra-'+date+'-'+c[0].text+'-'+encodeURIComponent(c[2].text.replace(/\s+/g,''));const n=(keys.get(base)||0)+1;keys.set(base,n);out.push({id:base+'-'+n,ref:'Extraordinary Gazette '+c[0].text+' · '+c[2].text,issueNumber:Number(c[0].text),department:c[5].text,title:subject,summary:subject,date,source,archive,gazette:true,edition:'extraordinary',goReference:c[6].text})}return audit(out,listed.length,baseline,{blank:numbered.length-listed.length})}
function parseOrdinary(rows,archive=ORDINARY,baseline=0){const listed=rows.filter(c=>/^\d+\s*dated:/i.test(c[0]?.text)&&isoDMY(c[0].text));const out=[];for(const c of listed){if(c.length<2||!c[0].links[0])continue;const date=isoDMY(c[0].text),num=Number(c[0].text.match(/^\d+/)[0]);out.push({id:'gazette-ordinary-'+date+'-'+num,ref:'Ordinary Gazette '+num,issueNumber:num,department:'Stationery and Printing',title:'Ordinary Gazette issue '+num,summary:c[1].text,date,source:c[0].links[0],archive,gazette:true,edition:'ordinary'})}return audit(out,listed.length,baseline)}
const yearUrl=(url,year)=>url.split('?')[0]+'?id='+encodeURIComponent(btoa(String(year)));
function todayIST(){return new Date(Date.now()+19800000).toISOString().slice(0,10)}
function awardInfo(r){const a=r.award||{},b=(r.bids||[]).filter(x=>/^Accepted-AOC$/i.test(str(x.status))),one=b.length===1?b[0]:{};let date=r.awarded_at||a.awarded_at||null;
 if(!/^\d{4}-\d{2}-\d{2}/.test(date||'')||!Number.isFinite(Date.parse(date))||date.slice(0,10)>todayIST()||(r.closing_at&&date.slice(0,10)<r.closing_at.slice(0,10)))date=null;
 const winner=r.awarded_to||a.awarded_to||a.bidder||a.bidder_name||((b.length>0)?b.map(x=>x.bidder||x.bidder_name).filter(Boolean).join('; '):null)||null;
 const raw=r.award_value_inr??a.award_value_inr??a.awarded_value_inr??one.awarded_value_inr??null;
 return {award_date:date,award_winner:winner,award_amount:raw!==null&&raw!==''&&Number.isFinite(Number(raw))&&Number(raw)>=0?Number(raw):null,award_date_field:date?'awarded_at':null};
}
function safeTenderParams(u){let p=new URLSearchParams();const gov=govRanges(u.searchParams.get('gov')).at(-1);for(const k of ['q','org','status','published_from','published_to','category','bidder','sort','value_min','value_max','offset','limit']){let v=u.searchParams.get(k);if(v&&v.length<=150)p.set(k,k==='q'?englishQuery(v):v)}const awards=p.get('status')==='awarded';p.set('limit',String(Math.max(1,Math.min(awards?10:50,Number(p.get('limit'))||20))));if(awards){p.set('sort','closing_desc');p.delete('published_from');p.delete('published_to');if(!['q','org','bidder','category','value_min','value_max'].some(k=>p.get(k)))p.set('published_from',daysAgo(RECENT_DAYS))}else{if(!p.has('sort'))p.set('sort','published_desc');if(!p.has('published_to')||p.get('published_to')>todayIST())p.set('published_to',todayIST())}
  // Government filter: tenders invited during that term. Narrower dates already chosen are kept.
  if(gov){const [a,b]=gov;if(awards||!(p.get('published_from')>a))p.set('published_from',a);if(b&&!(p.get('published_to')<b&&!awards))p.set('published_to',b)}return p}
async function tenderList(p,timeout=SEARCH_TIMEOUT,known=new Map()){const query=p.get('q')||'';if(p.get('status')==='awarded'&&/^\d{4}_[A-Za-z0-9]+_\d+_\d+$/.test(query)&&!p.get('org')&&!p.get('bidder')){const r=await (await fetchSource(TENDER_API+'/tenders/'+query)).json();return {count:r.status==='awarded'?1:0,results:r.status==='awarded'?[{...r,...awardInfo(r)}]:[]}}let data=await (await fetchSource(TENDER_API+'/tenders?'+p,timeout)).json();if(!Array.isArray(data.results))throw Error('Invalid archive response');const awards=p.get('status')==='awarded';if(!awards)data.results=data.results.filter(r=>!r.published_at||r.published_at.slice(0,10)<=todayIST());if(awards){let lookups=0;const queue=[...data.results];await Promise.all(Array.from({length:10},async()=>{for(let r;r=queue.shift();){let fields=awardInfo(r);const k=known.get(r.tender_id);if(k&&k.awarded_at===r.awarded_at&&!fields.award_winner)fields={award_date:fields.award_date,award_winner:k.award_winner,award_amount:fields.award_amount??k.award_amount,award_date_field:fields.award_date_field};if(!fields.award_winner||fields.award_amount==null||!fields.award_date){try{if(++lookups>MAX_LOOKUPS)throw Error('Lookup limit');if(/^[a-zA-Z0-9_-]{1,100}$/.test(r.tender_id)){let d=await (await fetchSource(TENDER_API+'/tenders/'+r.tender_id,DETAIL_TIMEOUT)).json();fields=awardInfo({...r,...d})}}catch{r.award_detail_unavailable=true}}Object.assign(r,fields)}}))}return data;}
// Winners found on earlier nights are reused, so the lookup limit only affects new awards.
// The unfiltered award list means recent tenders. In the whole archive, many of the latest closing dates belong to tenders
// published years ago, which look like source errors, and that query can take over a minute. Any search or filter covers everything.
const daysAgo=n=>new Date(Date.now()+19800000-n*86400000).toISOString().slice(0,10);
async function saveRecentAwards(env,timeout=45000){const old=await readCache(env,'awards_recent'),known=new Map((old?.data?.results||[]).filter(r=>r.award_winner&&r.award_amount!=null).map(r=>[r.tender_id,r]));const data=await tenderList(new URLSearchParams({status:'awarded',sort:'closing_desc',limit:SAVED_AWARDS,offset:0,published_from:daysAgo(RECENT_DAYS)}),timeout,known);if(!data.results.length)throw Error('Empty award list');const updated=await writeCache(env,'awards_recent',{count:data.count,results:data.results});return {success:true,status:'synced',updated,count:data.results.length,detailsUnavailable:data.results.filter(r=>r.award_detail_unavailable).length}}
// Runs every three hours: retries a missed copy and fills in winners beyond the lookup limit.
async function topUpAwards(env){const old=await readCache(env,'awards_recent');if(!old||Date.now()-Date.parse(old.updated)>20*3600000||old.data.results.some(r=>r.award_detail_unavailable))try{await saveRecentAwards(env,120000)}catch(e){console.error('Awards copy',e.message)}}
async function saveNewestTenders(env){try{const d=await tenderList(new URLSearchParams({limit:50,sort:'published_desc',published_to:todayIST()}));if(d.results.length)await writeCache(env,'tenders',{count:d.count,results:d.results})}catch(e){console.error('Tender copy',e.message)}}
async function saveSearch(env,key,data){try{await writeCache(env,key,data);await env.DB.prepare("DELETE FROM source_cache WHERE name LIKE 'search:%' AND name NOT IN (SELECT name FROM source_cache WHERE name LIKE 'search:%' ORDER BY updated_at DESC LIMIT 300)").run()}catch{}}
const searchKey=p=>{const k=new URLSearchParams(p);if(k.get('published_to')===todayIST())k.delete('published_to');return 'search:'+k};
// The searches offered on the front page are prepared every three hours, one at a time.
async function prepareSearches(env){for(const q of ['road','water','school'])for(const more of ['limit=5','limit=20','limit=5&status=awarded']){const p=safeTenderParams(new URL('https://x/?offset=0&q='+q+'&'+more)),old=await readCache(env,searchKey(p));if(old&&Date.now()-Date.parse(old.updated)<5*3600000)continue;
  try{const d=await tenderList(p,100000);await saveSearch(env,searchKey(p),{count:d.count,results:d.results})}catch(e){console.error('Prepared search',q,e.message)}}}
// Order: saved recent awards, a saved search (refreshed behind the scenes when older than an hour), the live archive, then whatever was saved.
async function tenderSearch(env,p,ctx){
  const offset=Number(p.get('offset')||0),limit=Number(p.get('limit')),awards=p.get('status')==='awarded';
  const recentOnly=awards&&p.has('published_from')&&!p.has('published_to')&&p.get('published_from')===daysAgo(RECENT_DAYS);
  if(recentOnly){const s=await readCache(env,'awards_recent');if(s&&offset>=0&&offset+limit<=s.data.results.length)return {count:s.data.count,scope:'recent',results:s.data.results.slice(offset,offset+limit),mode:'saved copy',updated:s.updated}}
  // Today's date is not part of the name, so yesterday's copy can still answer first after midnight.
  const key=searchKey(p),saved=await readCache(env,key);
  if(saved){const age=Date.now()-Date.parse(saved.updated);if(age<SEARCH_FRESH)return {...saved.data,mode:'saved copy',updated:saved.updated};
    // Up to a day old: answer now and renew the copy for the next visitor.
    if(ctx&&age<86400000){ctx.waitUntil(tenderList(p).then(d=>d.results.some(r=>r.award_detail_unavailable)?null:saveSearch(env,key,{count:d.count,results:d.results})).catch(()=>{}));return {...saved.data,mode:'saved copy',updated:saved.updated}}}
  // Very common words ("road") can take the archive longer than a visitor should wait. The full search then goes on behind the scenes,
  // and the last few months, which the archive answers quickly, are shown with a clear note.
  const narrow=ctx&&!awards&&p.get('q')&&!p.get('published_from')?new URLSearchParams(p):null;if(narrow)narrow.set('published_from',daysAgo(RECENT_MONTHS*30));
  const recentSaved=narrow?await readCache(env,searchKey(narrow)):null,ready=recentSaved&&Date.now()-Date.parse(recentSaved.updated)<86400000;
  try{const store=(q,k)=>async d=>{if(!d.results.some(r=>r.award_detail_unavailable))await saveSearch(env,k,{count:d.count,results:d.results});return d};
    const run=tenderList(p,ctx?SLOW_SEARCH:SEARCH_TIMEOUT).then(store(p,key)),settled=run.catch(()=>{});if(ctx)ctx.waitUntil(settled);
    const timers=[],after=(ms,f)=>new Promise((ok,no)=>{timers.push(setTimeout(()=>Promise.resolve().then(f).then(ok,no),ms))}),slow=()=>{throw Error('The archive is slow for this search')};
    const choices=[run.then(d=>({...d,mode:'live archive',...(recentOnly?{scope:'recent'}:{})})),after(SEARCH_TIMEOUT-5000,slow)];
    if(narrow)choices.push(after(ready?1500:6000,async()=>{let d=ready?recentSaved.data:null,updated=recentSaved?.updated;if(!d)try{d=await tenderList(narrow,SEARCH_TIMEOUT-7000).then(store(narrow,searchKey(narrow)));updated=null}catch{return new Promise(()=>{})}
      return {...d,since:narrow.get('published_from'),scope:'recent',mode:updated?'saved copy':'live archive',...(updated?{updated}:{}),warning:'Showing only tenders listed since '+narrow.get('published_from')+', because the archive is slow for this common word. Choose a year or a department to see older ones.'}}));
    try{return await Promise.race(choices)}finally{timers.forEach(clearTimeout)}}
  catch(e){if(saved)return {...saved.data,mode:'saved copy',updated:saved.updated};
    const old=await readCache(env,'tenders'),recent=awards?await readCache(env,'awards_recent'):null;
    if(old&&!awards&&!['q','bidder','status','org','published_from','category','value_min','value_max'].some(k=>p.get(k))&&p.get('published_to')===todayIST()&&!offset)return {...old.data,mode:'saved copy',updated:old.updated};
    return {...fallbackTenders(p,[...(recent?.data?.results||[]),...(old?.data?.results||[])]),reason:str(e.message).slice(0,120)}}
}
function fallbackTenders(p,cached=[]){let q=[p.get('q'),p.get('org'),p.get('bidder')].filter(Boolean).join(' ').toLowerCase();let m=new Map([...cached].map(t=>[t.tender_id,t]));let a=[...m.values()].filter(t=>(!q||JSON.stringify(t).toLowerCase().includes(q))&&(!p.get('status')||t.status===p.get('status'))&&(!p.get('published_from')||t.published_at>=p.get('published_from'))&&(p.get('status')==='awarded'||!p.get('published_to')||!t.published_at||t.published_at.slice(0,10)<=p.get('published_to')));if(p.get('status')==='awarded')a.sort((x,y)=>str(y.closing_at).localeCompare(str(x.closing_at)));let start=+p.get('offset')||0;return {results:a.slice(start,start+(+p.get('limit')||20)).map(r=>({...r,...awardInfo(r),award_date:r.award_date||awardInfo(r).award_date,award_winner:r.award_winner||awardInfo(r).award_winner,award_amount:r.award_amount??awardInfo(r).award_amount,...(r.status==='awarded'&&!r.bids&&!r.award_winner&&!awardInfo(r).award_winner?{award_detail_unavailable:true}:{})})),count:a.length,mode:'partial cached snapshot',warning:'The tender archive is slow or unavailable. These are only the matching saved records, not the full total. Try again in a minute.'}}
export default {async scheduled(event,env,ctx){
  // Placed near Mumbai through the SELF binding, where the government sites answer reliably.
  const run=(path,local)=>env.SELF?env.SELF.fetch('https://internal/'+path,{method:'POST'}).then(r=>{if(!r.ok)throw Error(path+' failed: '+r.status)}):local();
  if(event.cron==='* * * * *')return ctx.waitUntil(run('queue',()=>runQueue(env)));
  if(event.cron==='34 18 * * *')return ctx.waitUntil(run('nightly',()=>nightly(env)));
  ctx.waitUntil((async()=>{await topUpAwards(env);await saveNewestTenders(env);await buildCoverage(env);await prepareSearches(env)})())
},async fetch(req,env,ctx){const u=new URL(req.url);try{
  // Only reachable through the SELF binding: public requests always carry the site's own host name.
  if(u.hostname==='internal')return u.pathname==='/queue'?json({ran:await runQueue(env)}):u.pathname==='/nightly'?json(await nightly(env)):json({error:'Not found'},404);
  const special=await recordRoutes(req,env,u);if(special)return special;
  if(u.pathname==='/api/tenders')return json(await tenderSearch(env,safeTenderParams(u),ctx));
  if(u.pathname.startsWith('/api/tender/')){let id=decodeURIComponent(u.pathname.slice(12));if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id))return json({error:'Invalid tender ID'},400);try{let d=await (await fetchSource(TENDER_API+'/tenders/'+id)).json();const h=await deadlineHistory(env,id);return json({...d,...awardInfo(d),mode:'live archive',...(h?{deadline_history:h}:{})})}catch{return json({error:'Tender details are unavailable right now. Please check the official portal or try again.'},503)}}
  if(u.pathname==='/api/corrections'&&req.method==='POST'){
    if(req.headers.get('origin')!==u.origin)return json({error:'Please submit from this website.'},403);
    if(Number(req.headers.get('content-length')||0)>10000)return json({error:'Submission too large.'},413);
    const raw=await req.text();if(raw.length>10000)return json({error:'Submission too large.'},413);
    let d;try{d=JSON.parse(raw)}catch{return json({error:'Invalid submission.'},400)}
    const record=str(d.record),description=str(d.description),evidence=str(d.evidence);
    if(d.website||record.length<2||record.length>300||description.length<15||description.length>2000||evidence.length>500||(evidence&&!/^https:\/\//i.test(evidence)))return json({error:'Check the reference, description and optional evidence URL.'},400);
    let threshold=new Date(Date.now()-3600000).toISOString();let recent=await env.DB.prepare('SELECT COUNT(*) AS n FROM correction_submissions WHERE created_at>?').bind(threshold).first();if(recent.n>=30)return json({error:'Submission limit reached; please try later.'},429);
    const id=crypto.randomUUID();await env.DB.prepare('INSERT INTO correction_submissions(id,created_at,record_ref,description,evidence_url) VALUES(?,?,?,?,?)').bind(id,new Date().toISOString(),record,description,evidence||null).run();ctx?.waitUntil?.(backupCorrections(env).catch(()=>{}));return json({id,status:'pending'},201)
  }
  if(['/api/gos','/api/gazette','/api/status','/api/refresh'].includes(u.pathname))return json({error:'Replaced by /api/records and /api/coverage.'},410);
  if(u.pathname==='/favicon.ico')return new Response(null,{status:204});
  return new Response(PAGE,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'public, max-age=300','x-content-type-options':'nosniff','referrer-policy':'strict-origin-when-cross-origin'}});
}catch(e){return json({error:'Service temporarily unavailable',detail:str(e.message).slice(0,150)},503)}}}
