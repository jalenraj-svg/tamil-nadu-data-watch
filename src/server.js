const GO_INDEX='https://www.tamilnadudata.org/government/government-orders/';
const GOV='https://www.tn.gov.in/rti/govt_orders.htm';
const TENDER_API='https://api.reclaim.city/tenders/v1';
const COLLECTOR_VERSION=8;
const GAZETTE='https://stationeryprinting.tn.gov.in/extra_ordinary_lists.php?id=MjAyNg%3D%3D';
const ORDINARY='https://stationeryprinting.tn.gov.in/Gazette_Publications_2008.php?id=MjAyNg%3D%3D';
const HISTORICAL='https://www.tnrd.tn.gov.in/rdweb_newsite/project/reports/Public/ListOfGO.php?scheme_code=Mg%3D%3D&scheme_type=NA%3D%3D';
const GO_BASELINE=469, EXTRA_BASELINE=530, ORD_BASELINE=51;
// The archive is one shared server: the same broad search has taken 2 s and 32 s. Hence the saved copies below.
const SEARCH_TIMEOUT=25000, DETAIL_TIMEOUT=6000, MAX_LOOKUPS=40, SAVED_AWARDS=100, RECENT_DAYS=210, SEARCH_FRESH=3600000;
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const str=x=>String(x??'').trim();
function unentity(value){const v=str(value);return !v.includes('&')?v:v.replace(/&#(x[0-9a-f]+|[0-9]+);/gi,(_,n)=>{try{return String.fromCodePoint(n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):parseInt(n,10))}catch{return _}}).replace(/&(?:amp|quot|apos|lt|gt|nbsp);/g,x=>({'&amp;':'&','&quot;':'"','&apos;':"'",'&lt;':'<','&gt;':'>','&nbsp;':' '})[x])}
function cleanGO(g){let d={...g,title:unentity(g.title),summary:unentity(g.summary),department:unentity(g.department)};let m=[...d.title.matchAll(/(?:\bRs\.?\s*|₹\s*)(\d[\d,.]*)\s*(crores?|lakhs?|lacs?)?/gi)]; if(m.length>1){d.amount=null;d.amountAmbiguous=true;}else if(m.length===1){let v=Number(m[0][1].replace(/,/g,''));let unit=m[0][2]?.toLowerCase()||'';d.amount=Number.isFinite(v)?Math.round(v*(unit.startsWith('crore')?1e7:unit?1e5:1)*100)/100:null;}return d}

const allowedLink=(value,base)=>{try{const u=new URL(value,base);return u.protocol==='https:'&&/(^|\.)tn\.gov\.in$|(^|\.)tamilnadudata\.org$|(^|\.)reclaimchennai\.city$|(^|\.)reclaim\.city$/.test(u.hostname)?u.href:''}catch{return ''}};
async function fetchSource(url,timeout=12000){let r=await fetch(url,{headers:{'User-Agent':'TamilNaduDataWatch/1.0 (public-interest records explorer)','Accept':'application/json,text/html,*/*'},signal:AbortSignal.timeout(timeout),cf:{cacheTtl:300,cacheEverything:true}});if(!r.ok)throw Error('Source HTTP '+r.status);return r;}
async function readCache(env,name){try{let row=await env.DB.prepare('SELECT body,updated_at FROM source_cache WHERE name=?').bind(name).first();return row?{data:JSON.parse(row.body),updated:row.updated_at}:null;}catch{return null}}
async function writeCache(env,name,data){const at=new Date().toISOString();await env.DB.prepare('INSERT INTO source_cache(name,body,updated_at) VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET body=excluded.body,updated_at=excluded.updated_at').bind(name,JSON.stringify(data),at).run();return at;}
function parseDate(s){const m=str(s).match(/^(\d{1,2})[- ]([A-Za-z]+)[- ](\d{4})/);if(m){let month=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(m[2].slice(0,3).toLowerCase())+1;return m[3]+'-'+String(month).padStart(2,'0')+'-'+m[1].padStart(2,'0')}return str(s).match(/^\d{4}-\d{2}-\d{2}/)?.[0]||str(s)}
function cat(s){s=s.toLowerCase();if(/school|education|sport/.test(s))return 'Education';if(/health|hospital|medical/.test(s))return 'Health';if(/water|drought|agri|irrigation/.test(s))return 'Water & agriculture';if(/road|highway|municipal|building|bridge/.test(s))return 'Infrastructure';if(/finance|tax|procurement/.test(s))return 'Finance';return 'Public administration';}
// Official Gazette tables omit most </tr> and some </td> tags. As in the HTML spec, a new <tr> or <td> ends the previous one.
function parseRows(html,url){
  const cleaned=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<script\b[\s\S]*?<\/script>/gi,'');
  return cleaned.split(/<tr\b[^>]*>/i).slice(1).map(part=>part.split(/<\/tr\s*>|<\/table\s*>/i)[0].split(/<td\b[^>]*>/i).slice(1).map(cell=>{
    const raw=cell.split(/<\/td\s*>/i)[0],links=!raw.includes('<')?[]:[...raw.matchAll(/<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)].map(a=>allowedLink(unentity(a[1]??a[2]??a[3]),url)).filter(Boolean);
    return {text:unentity(raw.includes('<')?raw.replace(/<[^>]*>/g,' '):raw).replace(/\s+/g,' ').trim(),links};
  })).filter(r=>r.length);
}
async function rowsFrom(url){return parseRows(await (await fetchSource(url)).text(),url)}
function isoDMY(s){const m=str(s).match(/(\d{2})-(\d{2})-(\d{4})/);return m?m[3]+'-'+m[2]+'-'+m[1]:null}
function audit(records,observed,minimum,extra={}){const expected=Math.max(observed,minimum);return {records,sourceCount:expected,observedRows:observed,parsedCount:records.length,missing:Math.max(0,expected-records.length),status:records.length<expected?'partial':'synced',...extra}}
function parseGO(rows){let out=[],skipped=[];const listed=rows.filter(c=>c.length>=5&&/^\d{1,2} [A-Za-z]+ \d{4}$/.test(c[3].text));
 for(const [n,d,t,dt,p] of listed){const source=p.links.find(l=>l.includes('.gov.in'))||p.links[0];if(!n.text||!d.text||!t.text||!source){skipped.push(n.text||'Missing reference');continue}const letter=!/^G\.\s*O\./i.test(n.text);const id='go-'+(n.links[0]?.split('/').filter(Boolean).pop()||encodeURIComponent(n.text+'-'+d.text+'-'+dt.text));out.push({id,ref:n.text,department:d.text.replace(/ Department$/,''),title:t.text,summary:t.text,category:cat(d.text+' '+t.text),date:parseDate(dt.text),amount:null,source,archive:n.links[0]||GO_INDEX,evidence:'Credited G.O. index; listed date, not verified signature date',listedDate:true,recordType:letter?'letter':'go',collection:'current-index'})}
 return audit(out,listed.length,GO_BASELINE,{letters:out.filter(x=>x.recordType==='letter').length,orders:out.filter(x=>x.recordType==='go').length,skipped});
}
async function collectGO(){return parseGO(await rowsFrom(GO_INDEX))}
function parseExtra(rows,archive=GAZETTE,baseline=EXTRA_BASELINE){let out=[],keys=new Map();const numbered=rows.filter(c=>/^\d+$/.test(c[0]?.text)&&isoDMY(c[1]?.text)),listed=numbered.filter(c=>isoDMY(c[1].text)!=='1970-01-01'||c[4]?.text);
 for(const c of listed){if(c.length<7)continue;const date=isoDMY(c[1].text),source=c[2].links[0],subject=c[4].text||c[6].text;if(!source||!subject)continue;const base='gazette-extra-'+date+'-'+c[0].text+'-'+encodeURIComponent(c[2].text.replace(/\s+/g,''));const n=(keys.get(base)||0)+1;keys.set(base,n);out.push({id:base+'-'+n,ref:'Extraordinary Gazette '+c[0].text+' · '+c[2].text,issueNumber:Number(c[0].text),department:c[5].text,title:subject,summary:subject,date,category:cat(c[5].text+' '+subject),source,archive,evidence:'Official extraordinary Gazette index; Gazette publication date',gazette:true,edition:'extraordinary',goReference:c[6].text})}return audit(out,listed.length,baseline,{blank:numbered.length-listed.length})}
function parseOrdinary(rows,archive=ORDINARY,baseline=ORD_BASELINE){const listed=rows.filter(c=>/^\d+\s*dated:/i.test(c[0]?.text)&&isoDMY(c[0].text));const out=[];for(const c of listed){if(c.length<2||!c[0].links[0])continue;const date=isoDMY(c[0].text),num=Number(c[0].text.match(/^\d+/)[0]);out.push({id:'gazette-ordinary-'+date+'-'+num,ref:'Ordinary Gazette '+num,issueNumber:num,department:'Stationery and Printing',title:'Ordinary Gazette issue '+num,summary:c[1].text,date,category:'Public administration',source:c[0].links[0],archive,evidence:'Official ordinary Gazette issue index; follow link for sections',gazette:true,edition:'ordinary'})}return audit(out,listed.length,baseline)}
const yearUrl=(url,year)=>url.split('?')[0]+'?id='+encodeURIComponent(btoa(String(year)));
// Baselines are known only for 2026. An empty list for a later year is reported as partial, never as a successful sync.
async function collectEdition(base,parse,baseline,year){const url=yearUrl(base,year),minimum=year===2026?baseline:1;try{return {year,...parse(await rowsFrom(url),url,minimum)}}catch(e){return {year,...audit([],0,minimum,{error:e.message})}}}
async function collectGazette(lastYear=Number(todayIST().slice(0,4))){
  const years=[];for(let y=2026;y<=Math.max(2026,lastYear);y++)years.push(y);
  const edition=async(base,parse,baseline)=>{const parts=await Promise.all(years.map(y=>collectEdition(base,parse,baseline,y)));const sum=k=>parts.reduce((n,p)=>n+p[k],0),errors=parts.filter(p=>p.error).map(p=>p.year+': '+p.error);
    return {records:parts.flatMap(p=>p.records),stats:{sourceCount:sum('sourceCount'),observedRows:sum('observedRows'),parsedCount:sum('parsedCount'),missing:sum('missing'),status:parts.every(p=>p.status==='synced')?'synced':'partial',years:parts.map(({records,...p})=>p),...(errors.length?{error:errors.join('; ')}:{})}}};
  const [extra,ordinary]=await Promise.all([edition(GAZETTE,parseExtra,EXTRA_BASELINE),edition(ORDINARY,parseOrdinary,ORD_BASELINE)]);
  return audit([...extra.records,...ordinary.records],extra.stats.observedRows+ordinary.stats.observedRows,extra.stats.sourceCount+ordinary.stats.sourceCount,{extraordinary:extra.stats,ordinary:ordinary.stats});
}
async function collectHistorical(){const rows=await rowsFrom(HISTORICAL);let out=[];const listed=rows.filter(c=>c.length>=5&&/^\d+$/.test(c[0].text)&&isoDMY(c[2].text)&&isoDMY(c[2].text)<'2026-05-10');for(const c of listed){const date=isoDMY(c[2].text);out.push({id:'historical-rd-'+date+'-'+encodeURIComponent(c[1].text)+'-'+c[0].text,ref:'Reference '+c[1].text,department:'Rural Development and Panchayat Raj',title:c[3].text,summary:c[3].text,date,category:cat(c[3].text),source:c[4].links[0]||HISTORICAL,archive:HISTORICAL,evidence:'Official department scheme-specific historical index; full statewide coverage not established',recordType:'historical',collection:'historical-department'})}return audit(out,listed.length,10,{scope:'Rural Development scheme-specific index; not statewide'})}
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
function seededGOs(){return SEED.gos.map(g=>({...g,archive:GO_INDEX,listedDate:!g.gazette}))}
function mergeGO(items){let seed=seededGOs().filter(g=>!g.gazette),key=g=>str(g.ref).replace(/\s/g,'').toLowerCase()+'|'+str(g.department).toLowerCase()+'|'+g.date;let enrich=new Map(seed.map(g=>[key(g),g]));return items.map(g=>{let match=enrich.get(key(g));return cleanGO(match?{...g,...match,id:g.id,collection:g.collection,recordType:g.recordType}:g)}).sort((a,b)=>b.date.localeCompare(a.date))}
async function getRecords(env,name,loader,fallback){let old=await readCache(env,name);return old?{records:old.data,updated:old.updated,mode:'cached'}:{records:fallback,updated:null,mode:'initial snapshot'}}
function mergeBackfill(name,live,old=[]){
 const fallback=name==='gazette'?BACKFILL.gazette:name==='historical'?BACKFILL.historical:[];
 const key=x=>x.gazette&&x.edition==='extraordinary'?x.date+'|'+x.issueNumber+'|'+str(x.ref).replace(/\s+/g,'').toLowerCase()+'|'+x.id.split('-').at(-1):x.id;
 const map=new Map(fallback.map(r=>[key(r),r]));for(const x of [...old,...live])if(name!=='gazette'||x.edition){let k=key(x);let previous=map.get(k);map.set(k,previous?{...previous,...x,id:previous.id}:x)}return [...map.values()];
}
// Winners found on earlier nights are reused, so the lookup limit only affects new awards.
// The unfiltered award list means recent tenders. In the whole archive, many of the latest closing dates belong to tenders
// published years ago, which look like source errors, and that query can take over a minute. Any search or filter covers everything.
const daysAgo=n=>new Date(Date.now()+19800000-n*86400000).toISOString().slice(0,10);
async function saveRecentAwards(env,timeout=45000){const old=await readCache(env,'awards_recent'),known=new Map((old?.data?.results||[]).filter(r=>r.award_winner&&r.award_amount!=null).map(r=>[r.tender_id,r]));const data=await tenderList(new URLSearchParams({status:'awarded',sort:'closing_desc',limit:SAVED_AWARDS,offset:0,published_from:daysAgo(RECENT_DAYS)}),timeout,known);if(!data.results.length)throw Error('Empty award list');const updated=await writeCache(env,'awards_recent',{count:data.count,results:data.results});return {success:true,status:'synced',updated,count:data.results.length,detailsUnavailable:data.results.filter(r=>r.award_detail_unavailable).length}}
// Runs every three hours: retries a missed nightly copy and fills in winners beyond the lookup limit.
async function topUpAwards(env){
  const old=await readCache(env,'awards_recent');
  if(!old||Date.now()-Date.parse(old.updated)>20*3600000||old.data.results.some(r=>r.award_detail_unavailable)){let result;try{result=await saveRecentAwards(env,120000)}catch(e){result={success:false,status:'partial',error:e.message,count:old?.data?.results?.length||0,lastSuccess:old?.updated||null}}
    const last=await readCache(env,'last_attempt');if(last)await writeCache(env,'last_attempt',{...last.data,awards:result})}
}
async function saveSearch(env,key,data){try{await writeCache(env,key,data);await env.DB.prepare("DELETE FROM source_cache WHERE name LIKE 'search:%' AND name NOT IN (SELECT name FROM source_cache WHERE name LIKE 'search:%' ORDER BY updated_at DESC LIMIT 300)").run()}catch{}}
// Order: nightly copy of recent awards, a search saved within the hour, the live archive, an older saved search, then captured samples.
async function tenderSearch(env,p){
  const offset=Number(p.get('offset')||0),limit=Number(p.get('limit')),awards=p.get('status')==='awarded';
  const recentOnly=awards&&p.has('published_from')&&!p.has('published_to')&&p.get('published_from')===daysAgo(RECENT_DAYS);
  if(recentOnly){const s=await readCache(env,'awards_recent');if(s&&offset>=0&&offset+limit<=s.data.results.length)return {count:s.data.count,scope:'recent',results:s.data.results.slice(offset,offset+limit),mode:'saved copy',updated:s.updated}}
  const key='search:'+p,saved=await readCache(env,key);
  if(saved&&Date.now()-Date.parse(saved.updated)<SEARCH_FRESH)return {...saved.data,mode:'saved copy',updated:saved.updated};
  try{const d=await tenderList(p);if(!d.results.some(r=>r.award_detail_unavailable))await saveSearch(env,key,{count:d.count,results:d.results});return {...d,mode:'live archive',...(recentOnly?{scope:'recent'}:{})}}
  catch(e){if(saved)return {...saved.data,mode:'saved copy',updated:saved.updated};
    const old=await readCache(env,'tenders'),recent=awards?await readCache(env,'awards_recent'):null;
    if(old&&!awards&&!['q','bidder','status','org','published_from','category','value_min','value_max'].some(k=>p.get(k))&&p.get('published_to')===todayIST()&&!offset)return {...old.data,mode:'saved copy',updated:old.updated};
    return {...fallbackTenders(p,[...(recent?.data?.results||[]),...(old?.data?.results||[])]),reason:str(e.message).slice(0,120)}}
}
// The long lists are built once per refresh and served as stored text: building them on every visit exceeds the free CPU limit.
const PAGE_VERSION=1,pageName=name=>'page:'+PAGE_VERSION+':'+name;
async function buildPage(env,name){
  const data=await getRecords(env,name,null,[]);let page;
  if(name==='gos'){const hist=await getRecords(env,'historical',null,[]);page={...data,records:mergeGO(data.records.length?data.records:seededGOs().filter(x=>!x.gazette)),historical:mergeBackfill('historical',hist.records,[]),source:GO_INDEX,coverage:'10 May 2026 onwards',comparisonsEnabled:false}}
  else page={...data,records:mergeBackfill('gazette',data.records,[]).map(cleanGO).sort((a,b)=>b.date.localeCompare(a.date)),source:GAZETTE,backfillAsOf:BACKFILL.captured};
  try{await writeCache(env,pageName(name),page)}catch{}return JSON.stringify(page)
}
async function listPage(env,name){let body=null;try{body=(await env.DB.prepare('SELECT body FROM source_cache WHERE name=?').bind(pageName(name)).first())?.body}catch{}return new Response(body||await buildPage(env,name),{headers:{'content-type':'application/json; charset=utf-8','cache-control':'public, max-age=300','x-content-type-options':'nosniff'}})}
// With `only`, one source is refreshed and the rest of the last report is kept, so scheduled runs stay small.
async function refresh(env,only){const report={...(only?(await readCache(env,'last_attempt'))?.data:{}),collectorVersion:COLLECTOR_VERSION};for(const [name,loader] of [['gos',collectGO],['gazette',collectGazette],['historical',collectHistorical],['tenders',()=>tenderList(new URLSearchParams({limit:50,sort:'published_desc',published_to:todayIST()}))]]){if(only&&!only.includes(name))continue;try{let data=await loader();if(name==='tenders'){let updated=await writeCache(env,name,data);report[name]={success:true,status:'synced',updated,count:data.count};continue}let {records,...stats}=data;let old=await readCache(env,name);if(stats.status==='partial'||name==='historical'){records=mergeBackfill(name,records,Array.isArray(old?.data)?old.data:[])}let updated=records.length?await writeCache(env,name,records):old?.updated||null;report[name]={success:stats.status==='synced'&&name!=='historical',...stats,...(name==='historical'?{status:'partial',scope:'Historical statewide completeness unverified'}:{}),updated,count:records.length,backfillCount:records.filter(r=>r.backfill).length};}catch(e){let old=await readCache(env,name);if(name==='historical'||name==='gazette'){let records=mergeBackfill(name,[],Array.isArray(old?.data)?old.data:[]);let updated=await writeCache(env,name,records);report[name]={success:false,status:'partial',error:e.message,count:records.length,backfillCount:records.filter(x=>x.backfill).length,updated,lastSuccess:old?.updated||null}}else report[name]={success:false,status:'partial',error:e.message,lastSuccess:old?.updated||null}}}for(const name of ['gos','gazette'])if(!only||only.includes(name)||(name==='gos'&&only.includes('historical')))try{await buildPage(env,name)}catch{}
 try{await writeCache(env,'last_attempt',report)}catch{}
 if(only)return report;
 try{report.awards=await saveRecentAwards(env)}catch(e){const old=await readCache(env,'awards_recent');report.awards={success:false,status:'partial',error:e.message,count:old?.data?.results?.length||0,lastSuccess:old?.updated||null}}
 try{await writeCache(env,'last_attempt',report)}catch{}return report}
const toolsList=[{name:'refresh_public_records',description:'Fetch public Government Order index, official Gazette and tender archive; update stored snapshots. No paid actions.',inputSchema:{type:'object',properties:{},additionalProperties:false}},{name:'data_status',description:'Read last sync results and cached record counts.',inputSchema:{type:'object',properties:{},additionalProperties:false}}];
async function mcp(req,env){let r=await req.json();const reply=(result)=>json({jsonrpc:'2.0',id:r.id??null,result});if(r.method==='server/discover')return reply({supportedVersions:['2026-07-28'],capabilities:{tools:{}}});if(r.method==='tools/list')return reply({tools:toolsList});if(r.method==='tools/call'){let name=r.params?.name;
  if(!toolsList.some(t=>t.name===name))return reply({isError:true,content:[{type:'text',text:'Unknown tool'}]});
  if(!req.headers.get('oai-authenticated-user-id'))return reply({isError:true,content:[{type:'text',text:'Authenticated Site caller required.'}]});
  let result;if(name==='refresh_public_records'){let last=await readCache(env,'last_attempt');if(last?.data?.collectorVersion===COLLECTOR_VERSION&&Date.now()-Date.parse(last.updated)<1800000)result={message:'Refresh throttled; latest attempt shown.',...last.data};else result=await refresh(env)}else result=await readCache(env,'last_attempt');return reply({content:[{type:'text',text:JSON.stringify(result)}]})}return json({jsonrpc:'2.0',id:r.id??null,error:{code:-32601,message:'Method not found'}},400)}
function fallbackTenders(p,cached=[]){let q=[p.get('q'),p.get('org'),p.get('bidder')].filter(Boolean).join(' ').toLowerCase();let m=new Map([...cached,...SEED.tenders].map(t=>[t.tender_id,t]));let a=[...m.values()].filter(t=>(!q||JSON.stringify(t).toLowerCase().includes(q))&&(!p.get('status')||t.status===p.get('status'))&&(!p.get('published_from')||t.published_at>=p.get('published_from'))&&(p.get('status')==='awarded'||!p.get('published_to')||!t.published_at||t.published_at.slice(0,10)<=p.get('published_to')));if(p.get('status')==='awarded')a.sort((x,y)=>str(y.closing_at).localeCompare(str(x.closing_at)));let start=+p.get('offset')||0;return {results:a.slice(start,start+(+p.get('limit')||20)).map(r=>({...r,...awardInfo(r),award_date:r.award_date||awardInfo(r).award_date,award_winner:r.award_winner||awardInfo(r).award_winner,award_amount:r.award_amount??awardInfo(r).award_amount,...(r.status==='awarded'&&!r.bids&&!r.award_winner&&!awardInfo(r).award_winner?{award_detail_unavailable:true}:{})})),count:a.length,mode:'partial cached snapshot',warning:'Live tender search unavailable; showing only matching captured records. Counts are not archive totals.'}}
export default {async scheduled(event,env,ctx){if(event.cron==='* * * * *')return ctx.waitUntil(env.SELF?env.SELF.fetch('https://internal/queue',{method:'POST'}).then(r=>{if(!r.ok)throw Error('Queue run failed: '+r.status)}):runQueue(env));const only={'30 18 * * *':['gos'],'34 18 * * *':['gazette'],'38 18 * * *':['historical','tenders']}[event.cron];
ctx.waitUntil(only?refresh(env,only):topUpAwards(env))},async fetch(req,env,ctx){const u=new URL(req.url);try{
  // Outside ChatGPT Sites the caller header can be forged, so other hosts set DISABLE_MCP.
  if(u.pathname==='/mcp'&&req.method==='POST')return env.DISABLE_MCP==='1'?json({error:'Not found'},404):mcp(req,env);
  // Only reachable through the SELF binding: public requests always carry the site's own host name.
  if(u.hostname==='internal')return u.pathname==='/queue'?json({ran:await runQueue(env)}):json({error:'Not found'},404);
  const special=await recordRoutes(req,env,u);if(special)return special;
  if(u.pathname==='/api/gos')return listPage(env,'gos');
  if(u.pathname==='/api/gazette')return listPage(env,'gazette');
  if(u.pathname==='/api/tenders')return json(await tenderSearch(env,safeTenderParams(u)));
  if(u.pathname.startsWith('/api/tender/')){let id=decodeURIComponent(u.pathname.slice(12));if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id))return json({error:'Invalid tender ID'},400);try{let d=await (await fetchSource(TENDER_API+'/tenders/'+id)).json();const h=await deadlineHistory(env,id);return json({...d,...awardInfo(d),mode:'live archive',...(h?{deadline_history:h}:{})})}catch{let t=SEED.tenders.find(t=>t.tender_id===id);return t?json({...t,...awardInfo(t),bids:t.bids||[],award:null,mode:'independently captured snapshot'}):json({error:'Tender detail unavailable. Check official portal and try again.'},503)}}
  if(u.pathname==='/api/status'){let a=await readCache(env,'last_attempt');return json({lastAttempt:a?.updated||null,sources:a?.data||{},planned:'Daily at 00:00 IST',automaticSocialPublishing:false,comparisonsEnabled:false,seedAsOf:'2026-12-28'})}
  if(u.pathname==='/api/corrections'&&req.method==='POST'){
    if(req.headers.get('origin')!==u.origin)return json({error:'Please submit from this website.'},403);
    if(Number(req.headers.get('content-length')||0)>10000)return json({error:'Submission too large.'},413);
    const raw=await req.text();if(raw.length>10000)return json({error:'Submission too large.'},413);
    let d;try{d=JSON.parse(raw)}catch{return json({error:'Invalid submission.'},400)}
    const record=str(d.record),description=str(d.description),evidence=str(d.evidence);
    if(d.website||record.length<2||record.length>300||description.length<15||description.length>2000||evidence.length>500||(evidence&&!/^https:\/\//i.test(evidence)))return json({error:'Check the reference, description and optional evidence URL.'},400);
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS correction_submissions (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, record_ref TEXT NOT NULL, description TEXT NOT NULL, evidence_url TEXT, status TEXT NOT NULL DEFAULT \'pending\')').run();
    let threshold=new Date(Date.now()-3600000).toISOString();let recent=await env.DB.prepare('SELECT COUNT(*) AS n FROM correction_submissions WHERE created_at>?').bind(threshold).first();if(recent.n>=30)return json({error:'Submission limit reached; please try later.'},429);
    const id=crypto.randomUUID();await env.DB.prepare('INSERT INTO correction_submissions(id,created_at,record_ref,description,evidence_url) VALUES(?,?,?,?,?)').bind(id,new Date().toISOString(),record,description,evidence||null).run();return json({id,status:'pending'},201)
  }
  if(u.pathname==='/api/refresh'&&req.method==='POST'){let old=await readCache(env,'last_attempt');if(old?.data?.collectorVersion===COLLECTOR_VERSION&&Date.now()-Date.parse(old.updated)<1800000)return json({throttled:true,...old.data});return json(await refresh(env))}
  if(u.pathname==='/favicon.ico')return new Response(null,{status:204});
  return new Response(PAGE,{headers:{'content-type':'text/html; charset=utf-8','x-content-type-options':'nosniff','referrer-policy':'strict-origin-when-cross-origin'}});
}catch(e){return json({error:'Service temporarily unavailable',detail:str(e.message).slice(0,150)},503)}}}
