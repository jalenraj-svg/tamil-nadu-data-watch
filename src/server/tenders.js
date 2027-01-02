function safeTenderParams(u){let p=new URLSearchParams();const gov=govRanges(u.searchParams.get('gov')).at(-1);for(const k of ['q','org','status','published_from','published_to','category','bidder','sort','value_min','value_max','offset','limit']){let v=u.searchParams.get(k);if(v&&v.length<=150)p.set(k,k==='q'?englishQuery(v):v)}
  // The archive has no district filter, so the district's name is added to the words searched for. A tender number needs no district.
  const place=findDistrict(u.searchParams.get('district'));if(place&&!/^\d{4}_[A-Za-z0-9]+_\d+/.test(p.get('q')||''))p.set('q',str((p.get('q')||'')+' '+place[1]));
  const awards=p.get('status')==='awarded',recent=awards&&u.searchParams.get('recent')==='1';
  p.set('limit',String(whole(p.get('limit'),1,awards?10:50,awards?10:20)));
  p.set('offset',String(whole(p.get('offset'),0,1000000,0)));
  if(awards){
    p.set('sort','closing_desc');
    // Only the district overview fills a single preview from a larger batch.
    // Paged searches must never borrow the next page's records.
    if(place&&recent&&!u.searchParams.has('offset'))p.set('preview','district');
    if(!gov&&!p.has('published_from')&&!p.has('published_to')&&(recent||!['q','org','bidder','category','value_min','value_max'].some(k=>p.get(k))))p.set('published_from',daysAgo(RECENT_DAYS));
  }else{
    if(!p.has('sort'))p.set('sort','published_desc');
    if(!p.has('published_to')||p.get('published_to')>todayIST())p.set('published_to',todayIST());
    if(newestFirst(p)&&/^\d{1,7}(?:\.\d{1,7}){0,2}$/.test(u.searchParams.get('cursor')||''))p.set('cursor',u.searchParams.get('cursor'));
  }
  if(gov){
    const [a,b]=gov;
    if(!p.has('published_from')||p.get('published_from')<a)p.set('published_from',a);
    if(b&&(!p.has('published_to')||p.get('published_to')>b))p.set('published_to',b);
  }
  return p;
}
async function tenderList(p,timeout=SEARCH_TIMEOUT,known=new Map()){if(p.has('published_from')&&p.has('published_to')&&p.get('published_from')>p.get('published_to'))return {count:0,results:[]};
  const query=p.get('q')||'';if(p.get('status')==='awarded'&&/^\d{4}_[A-Za-z0-9]+_\d+_\d+$/.test(query)&&!p.get('org')&&!p.get('bidder')){const r=await (await fetchSource(TENDER_API+'/tenders/'+query)).json();const {count,results}=fallbackTenders(p,[r]);return {count,results}}// Many of the latest closing dates are such edited tenders, so a district's recent awards are picked from a longer list.
  if(newestFirst(p))return newestPage(p,timeout);
  const wide=p.get('preview')==='district',ask=new URLSearchParams(p);
  if(wide){ask.delete('preview');ask.set('limit','50')}
  let data=await (await fetchSource(TENDER_API+'/tenders?'+ask,timeout)).json();if(!Array.isArray(data.results))throw Error('Invalid archive response');
  // The saved copy must keep the same page boundaries as the live archive after filtering.
  const rawLength=data.results.length,snapshot=p.get('status')==='awarded'&&+p.get('limit')===SAVED_AWARDS?data.results:null;
  // The archive sometimes lists one tender twice on a page.
  const seen=new Set();data.results=data.results.filter(r=>!r.tender_id||!seen.has(r.tender_id)&&seen.add(r.tender_id));const awards=p.get('status')==='awarded';if(!awards)data.results=data.results.filter(r=>!r.published_at||r.published_at.slice(0,10)<=todayIST());
  // A date filter (also the government filter and "recent awards") cannot place a tender whose publication date is wrong.
  if(p.has('published_from')||p.has('published_to')&&(awards||p.get('published_to')<todayIST())){
    const from=p.get('published_from'),to=p.get('published_to');
    data.results=data.results.filter(r=>{
      const day=invitedDay(r);
      return !!day&&(!from||day>=from)&&(!to||day<=to);
    });
  }
  if(!wide&&data.results.length<rawLength)data.left_out=rawLength-data.results.length;
  if(snapshot){
    data.rawLength=snapshot.length;
    data.positions=data.results.map(r=>snapshot.indexOf(r));
  }
  if(awards&&wide)data.results=data.results.slice(0,+p.get('limit'));if(awards){let lookups=0;const queue=[...data.results];await Promise.all(Array.from({length:10},async()=>{for(let r;r=queue.shift();){let fields=awardInfo(r);const k=known.get(r.tender_id);if(k&&k.awarded_at===r.awarded_at&&!fields.award_winner)fields={award_date:fields.award_date,award_winner:k.award_winner,award_amount:fields.award_amount??k.award_amount,award_date_field:fields.award_date_field};if(!fields.award_winner||fields.award_amount==null||!fields.award_date){try{if(++lookups>MAX_LOOKUPS)throw Error('Lookup limit');if(/^[a-zA-Z0-9_-]{1,100}$/.test(r.tender_id)){let d=await (await fetchSource(TENDER_API+'/tenders/'+r.tender_id,DETAIL_TIMEOUT)).json();fields=awardInfo({...r,...d})}}catch{r.award_detail_unavailable=true}}Object.assign(r,fields)}}))}return data;}
// Newest first by publication date. The portal overwrites that date when an office edits an old tender, so a 2022 tender can
// stand above today's. Those are left out of these lists, and further archive pages are read to fill the page. A tender number
// still finds any tender, and a word search with nothing else shows them, labelled.
const newestFirst=p=>p.get('status')!=='awarded'&&(p.get('sort')||'published_desc')==='published_desc'&&!/^\d{4}_[A-Za-z0-9]+_\d+/.test(p.get('q')||'');
async function newestPage(p,timeout){
  // Cursor is the first unconsumed archive position. Re-read one overlap for duplicate IDs at a boundary.
  const offset=+p.get('offset')||0,limit=+p.get('limit')||20,[resume,accepted=offset,remaining=0]=(p.get('cursor')||'0').split('.').map(Number);
  const seen=new Set(),results=[],wrong=[],today=todayIST(),ask=new URLSearchParams(p);
  ask.delete('cursor');ask.set('limit','50');
  let at=Math.max(0,resume-20),skip=resume?remaining:offset,total=0,omitted=0;
  // Old bookmarks may need several bounded scans before reaching the requested page.
  const seeking=skip>0,target=resume?accepted+remaining:offset;
  for(let page=0;page<4&&results.length<limit;page++){
    ask.set('offset',String(at));
    const data=await (await fetchSource(TENDER_API+'/tenders?'+ask,timeout)).json();
    if(!Array.isArray(data.results))throw Error('Invalid archive response');
    total=data.count;
    for(const r of data.results){
      const prior=at++<resume;
      if(r.tender_id&&seen.has(r.tender_id)){if(!prior)omitted++;continue}
      if(r.tender_id)seen.add(r.tender_id);
      if(prior)continue;
      if(r.published_at&&r.published_at.slice(0,10)>today){omitted++;continue}
      if(publishedWrong(r)){wrong.push(r);omitted++;continue}
      const day=validDay(r.published_at);
      if(p.has('published_from')&&(!day||day<p.get('published_from'))||
         p.get('published_to')<today&&(!day||day>p.get('published_to'))){omitted++;continue}
      if(skip){skip--;continue}
      results.push(r);
      if(results.length===limit)break;
    }
    if(at>=total||!data.results.length||at>resume&&data.results.length<50)break;
  }
  const more=at<total,partial=more&&results.length<limit;
  if(!more&&!results.length&&!resume&&skip===offset&&p.get('q')&&!p.has('published_from')&&
     p.get('published_to')===today&&wrong.length)return {count:wrong.length,results:wrong.slice(offset,offset+limit)};
  const count=target-skip+results.length;
  if(more&&at>resume&&!results.length&&seeking)
    return {count,results,more,partial,seeking:true,cursor:at+'.'+count+'.'+skip};
  return {count,results,more,partial,...(more&&at>resume?{cursor:at+'.'+count}:{}),...(omitted?{left_out:omitted}:{})};
}
// Winners found on earlier nights are reused, so the lookup limit only affects new awards.
// The unfiltered award list means recent tenders. In the whole archive, many of the latest closing dates belong to tenders
// published years ago, which look like source errors, and that query can take over a minute. Any search or filter covers everything.
async function saveRecentAwards(env,timeout=45000){const old=await readCache(env,'awards_recent'),known=new Map((old?.data?.results||[]).filter(r=>r.award_winner&&r.award_amount!=null).map(r=>[r.tender_id,r]));const data=await tenderList(new URLSearchParams({status:'awarded',sort:'closing_desc',limit:SAVED_AWARDS,offset:0,published_from:daysAgo(RECENT_DAYS)}),timeout,known);if(!data.results.length)throw Error('Empty award list');const updated=await writeCache(env,'awards_recent',{count:data.count,results:data.results,positions:data.positions,rawLength:data.rawLength});return {success:true,status:'synced',updated,count:data.results.length,detailsUnavailable:data.results.filter(r=>r.award_detail_unavailable).length}}
// True while the archive does not answer, or the month's budget asks for less: work that only prepares copies then waits.
async function archiveRests(env){const s=(await readCache(env,'writes'))?.data;return s?.rest?.archive?.until>new Date().toISOString()||s?.level>=2}
// The tender lists of the 38 district pages are prepared ahead, one list every fourth minute, so that a page opens at once and the archive is
// asked slowly. A full round takes under eight hours; searchTenders answers from these copies and renews an old one after answering.
async function preparePlace(env,minute=Math.floor(Date.now()/60000)){
  if(await archiveRests(env))return null;
  const kinds=Object.keys(PLACE_LISTS),i=Math.floor(minute/4)%(DISTRICTS.length*kinds.length),name=DISTRICTS[i%DISTRICTS.length][0],kind=kinds[Math.floor(i/DISTRICTS.length)],p=safeTenderParams(new URL('https://x/?'+placeQuery(kind,name)));
  try{const d=await tenderList(p);if(d.results.some(r=>r.award_detail_unavailable))return null;await saveSearch(env,searchKey(p),d);return name+' '+kind}catch(e){console.error('District list',name,kind,str(e.message).slice(0,100));return null}}
async function saveNewestTenders(env,strict=false){
  try{
    const p=safeTenderParams(new URL('https://x/?limit=20&offset=0')),d=await tenderList(p);
    if(d.results.length){await writeCache(env,'tenders',d);await saveSearch(env,searchKey(p),d)}
  }catch(e){if(strict)throw e;console.error('Tender copy',e.message)}
}
async function saveSearch(env,key,data){try{await writeCache(env,key,data);await env.DB.prepare("DELETE FROM source_cache WHERE name LIKE 'search:%' AND name NOT IN (SELECT name FROM source_cache WHERE name LIKE 'search:%' ORDER BY updated_at DESC LIMIT 450)").run()}catch{}}
const searchKey=p=>{const k=new URLSearchParams(p);if(k.get('status')!=='awarded'&&k.get('published_to')===todayIST())k.delete('published_to');k.sort();return 'search:v4:'+k};
// The searches offered on the front page are prepared every three hours, one at a time.
async function prepareSearches(env){if(await archiveRests(env))return;for(const q of ['road','water','school'])for(const more of ['limit=5','limit=20','limit=5&status=awarded']){const p=safeTenderParams(new URL('https://x/?offset=0&q='+q+'&'+more)),old=await readCache(env,searchKey(p));if(old&&Date.now()-Date.parse(old.updated)<5*3600000)continue;
  try{const d=await tenderList(p,100000);await saveSearch(env,searchKey(p),d)}catch(e){console.error('Prepared search',q,e.message)}}}
// Awards whose value does not fit the tender's own other figures (scripts/awards-quality.mjs, refreshed weekly). Such a value is never used as
// the award value: it moves to award_doubt, as printed, with the reason, and nothing is corrected. Saved copies keep what the archive said,
// so a new list applies at once. Without the list, the value stays unchecked.
let awardList=null,awardListAt=0;
async function awardChecks(env){if(awardList&&Date.now()-awardListAt<600000)return awardList;
  try{const d=JSON.parse(await readAsset(env,'/checks/awards.json')),ids=new Map();for(const [why,l] of Object.entries(d))if(Array.isArray(l))for(const id of l)ids.set(id,why);if(!d.as_of)throw Error('Missing check date');awardList={as_of:d.as_of,ids};awardListAt=Date.now()}catch(e){console.error('Award checks',str(e.message).slice(0,100));return null}return awardList}
// Zero is judged by the value itself, so a zero that the archive has since replaced is no longer doubted.
function doubtAward(r,list){const v=r?.award_amount;if(v==null)return r;if(!list&&v!==0)return {...r,award_amount:null,award_detail_unavailable:true,checks_unavailable:true};const why=v===0?'zero':list?.ids.get(r.tender_id);return !why||why==='zero'&&v!==0?r:{...r,award_amount:null,award_doubt:{why,value:v,...(why!=='zero'&&list.as_of?{as_of:list.as_of}:{})}}}
const checkedAward=async(env,r)=>r?.award_amount==null?r:doubtAward(r,await awardChecks(env));
async function tenderSearch(env,p,ctx){const d=await searchTenders(env,p,ctx);if(!d.results?.some(r=>r.award_amount!=null))return d;const list=await awardChecks(env);return {...d,...(!list?{checks_unavailable:true}:{}),results:d.results.map(r=>doubtAward(r,list))}}
// A busy cached search can receive many visitors before its background lookup finishes. Admit one refresh per
// key per minute in this Worker instance. Keep only timestamps, never share a fetch promise across requests.
const tenderRefreshUntil=new Map(),TENDER_REFRESH_COOLDOWN=60000,TENDER_REFRESH_KEYS=450;
function admitTenderRefresh(key,now=Date.now()){
  if((tenderRefreshUntil.get(key)||0)>now)return false;
  tenderRefreshUntil.delete(key);tenderRefreshUntil.set(key,now+TENDER_REFRESH_COOLDOWN);
  if(tenderRefreshUntil.size>TENDER_REFRESH_KEYS)tenderRefreshUntil.delete(tenderRefreshUntil.keys().next().value);
  return true;
}
// Order: saved recent awards, a saved search (refreshed behind the scenes when older than an hour), the live archive, then whatever was saved.
async function searchTenders(env,p,ctx){
  const offset=Number(p.get('offset')||0),limit=Number(p.get('limit')),awards=p.get('status')==='awarded';
  const recentOnly=awards&&!['q','org','bidder','category','value_min','value_max'].some(k=>p.get(k))&&p.has('published_from')&&!p.has('published_to')&&p.get('published_from')===daysAgo(RECENT_DAYS);
  if(recentOnly){
    const s=await readCache(env,'awards_recent'),copy=s?.data;
    if(copy&&copy.positions?.length===copy.results.length&&offset+limit<=copy.rawLength&&
       copy.results.every(r=>invitedDay(r)>=p.get('published_from'))){
      const results=copy.results.filter((_,i)=>copy.positions[i]>=offset&&copy.positions[i]<offset+limit);
      return {count:copy.count,scope:'recent',results,mode:'saved copy',updated:s.updated,
        ...(results.length<limit?{left_out:limit-results.length}:{})};
    }
  }
  // Today's date is not part of the name, so yesterday's copy can still answer first after midnight.
  const key=searchKey(p),kept=await readCache(env,key),newest=newestFirst(p),
    // A newest-first copy made before such tenders were left out is not used.
    saved=kept&&newest&&!p.get('q')&&kept.data.results.some(publishedWrong)?null:kept,
    // The plain list of newest tenders is never answered from an old copy while the archive can be asked.
    plain=newest&&!['q','org','bidder','category','status','value_min','value_max','published_from','published_to'].some(k=>p.get(k)&&!(k==='published_to'&&p.get(k)===todayIST()));
  if(saved){const age=Date.now()-Date.parse(saved.updated);if(age<SEARCH_FRESH)return {...saved.data,mode:'saved copy',updated:saved.updated};
    // Up to a day old: answer now and renew the copy for the next visitor.
    if(ctx&&!plain&&age<86400000){if(admitTenderRefresh(key))ctx.waitUntil(tenderList(p).then(d=>d.results.some(r=>r.award_detail_unavailable)?null:saveSearch(env,key,d)).catch(()=>{}));return {...saved.data,mode:'saved copy',updated:saved.updated}}}
  // Very common words ("road") can take the archive longer than a visitor should wait. The full search then goes on behind the scenes,
  // and the last few months, which the archive answers quickly, are shown with a clear note.
  const narrow=ctx&&!awards&&!offset&&!p.has('cursor')&&p.get('q')&&!p.get('published_from')&&p.get('published_to')===todayIST()?new URLSearchParams(p):null;if(narrow)narrow.set('published_from',daysAgo(RECENT_MONTHS*30));
  const recentSaved=narrow?await readCache(env,searchKey(narrow)):null,ready=recentSaved&&Date.now()-Date.parse(recentSaved.updated)<86400000;
  try{const store=(q,k)=>async d=>{if(!d.results.some(r=>r.award_detail_unavailable))await saveSearch(env,k,d);return d};
    const run=tenderList(p,ctx?SLOW_SEARCH:SEARCH_TIMEOUT).then(store(p,key)),settled=run.catch(()=>{});if(ctx)ctx.waitUntil(settled);
    const timers=[],after=(ms,f)=>new Promise((ok,no)=>{timers.push(setTimeout(()=>Promise.resolve().then(f).then(ok,no),ms))}),slow=()=>{throw Error('The archive is slow for this search')};
    const choices=[run.then(d=>({...d,mode:'live archive',...(recentOnly?{scope:'recent'}:{})})),after(SEARCH_TIMEOUT-5000,slow)];
    if(narrow)choices.push(after(ready?1500:6000,async()=>{let d=ready?recentSaved.data:null,updated=recentSaved?.updated;if(!d)try{d=await tenderList(narrow,SEARCH_TIMEOUT-7000).then(store(narrow,searchKey(narrow)));updated=null}catch{return new Promise(()=>{})}
      return {...d,since:narrow.get('published_from'),scope:'recent',mode:updated?'saved copy':'live archive',...(updated?{updated}:{}),warning:'Showing only tenders listed since '+narrow.get('published_from')+', because the archive is slow for this common word. Choose a year or a department to see older ones.'}}));
    try{return await Promise.race(choices)}finally{timers.forEach(clearTimeout)}}
  catch(e){if(saved)return {...saved.data,mode:'saved copy',updated:saved.updated};
    const [old,recent]=await Promise.all([readCache(env,'tenders'),awards?readCache(env,'awards_recent'):null]);
    // This is only a subset of the archive. Even without filters, use the partial count and requested page size.
    return {...fallbackTenders(p,[...(recent?.data?.results||[]),...(old?.data?.results||[])]),reason:str(e.message).slice(0,120)}}
}
function fallbackTenders(p,cached=[]){
  const lower=x=>str(x).toLowerCase(),words=x=>lower(x).split(/\s+/).filter(Boolean),q=words(p.get('q')),bidder=words(p.get('bidder')),
    org=lower(p.get('org')),category=lower(p.get('category')),status=p.get('status'),from=p.get('published_from'),to=p.get('published_to'),today=todayIST(),
    bounded=!!from||!!to&&to<today,number=x=>str(x)&&Number.isFinite(Number(x))?Number(x):null,
    min=p.has('value_min')?number(p.get('value_min')):null,max=p.has('value_max')?number(p.get('value_max')):null,seen=new Set();
  const a=cached.filter(t=>{
    // Recent awards come first; prefer their enriched fields over the same item in the newest-tender copy.
    if(!t?.tender_id||seen.has(t.tender_id))return false;seen.add(t.tender_id);
    if(status&&t.status!==status||org&&!([t.organisation,...(Array.isArray(t.organisation_path)?t.organisation_path:[])].some(x=>lower(x)===org))||category&&lower(t.category)!==category)return false;
    const day=validDay(t.published_at);if(day&&day>today||bounded&&(!day||publishedWrong(t))||from&&day<from||to&&day&&day>to)return false;
    const estimate=number(t.value_inr);if(p.has('value_min')&&(min==null||estimate==null||estimate<min)||p.has('value_max')&&(max==null||estimate==null||estimate>max))return false;
    if(bidder.length){const names=[t.awarded_to,t.award_winner,t.award?.bidder,t.award?.bidder_name,...(Array.isArray(t.bids)?t.bids.map(b=>b.bidder||b.bidder_name):[])];if(!names.some(n=>{const s=lower(n);return bidder.every(w=>s.includes(w))}))return false}
    // Serialize at most once per matching candidate, not once per query word.
    if(q.length){const s=JSON.stringify(t).toLowerCase();if(!q.every(w=>s.includes(w)))return false}return true;
  });
  const sorts={published_asc:['published_at',1],published_desc:['published_at',-1],closing_asc:['closing_at',1],closing_desc:['closing_at',-1],value_asc:['value_inr',1],value_desc:['value_inr',-1]},sort=p.get('sort')||(status==='awarded'?'closing_desc':'published_desc'),[field,dir]=Object.hasOwn(sorts,sort)?sorts[sort]:sorts.published_desc;
  a.sort((x,y)=>{const v=field==='value_inr'?number(x[field]):str(x[field])||null,w=field==='value_inr'?number(y[field]):str(y[field])||null;return v==null?(w==null?0:1):w==null?-1:dir*(typeof v==='number'?v-w:v.localeCompare(w))});
  // As in the live list, an overwritten publication date does not put a tender on top.
  if(newestFirst(p))a.sort((x,y)=>publishedWrong(x)-publishedWrong(y));
  const start=whole(p.get('offset'),0,Number.MAX_SAFE_INTEGER,0),maxPage=status==='awarded'?10:50,limit=whole(p.get('limit'),1,maxPage,Math.min(maxPage,20));
  return {results:a.slice(start,start+limit).map(r=>{const fields=awardInfo(r);return {...r,...fields,award_date:r.award_date||fields.award_date,award_winner:r.award_winner||fields.award_winner,award_amount:r.award_amount??fields.award_amount,...(r.status==='awarded'&&!r.bids&&!r.award_winner&&!fields.award_winner?{award_detail_unavailable:true}:{})}}),count:a.length,mode:'partial cached snapshot',warning:'The tender archive is slow or unavailable. These are only the matching saved records, not the full total. Try again in a minute.'}
}
// Search inside tender documents: the archive holds their text, this site asks it and stores nothing. Asked only when a visitor presses
// the button; the answer may be kept five minutes, as the archive asks. Phone numbers, e-mail addresses and identity numbers are masked.
const PRIVATE=/[^\s@<>]+@[^\s@<>]+\.[A-Za-z]{2,}|(?:\+?91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b|\b0\d{2,4}[\s-]\d{6,8}\b|\b\d{4}[ -]?\d{4}[ -]?\d{4}\b|\b[A-Z]{5}\d{4}[A-Z]\b/g;
const plainExcerpt=s=>str(s).replace(/<\/?mark>/g,'').replace(/&(amp|lt|gt|quot|#39);/g,(_,e)=>({amp:'&',lt:'<',gt:'>',quot:'"','#39':"'"})[e]).replace(/\s+/g,' ').replace(PRIVATE,'[number or address hidden]').trim().slice(0,260);
let docMinute=0,docAsked=0;
async function documentSearch(p,now=Date.now()){
  const q=str(p.get('q')).replace(/\s+/g,' ').trim().slice(0,100),offset=whole(p.get('offset'),0,990,0);if(q.length<3)return {count:0,results:[]};
  const minute=Math.floor(now/60000);if(minute!==docMinute){docMinute=minute;docAsked=0}if(++docAsked>30)return {busy:true,count:0,results:[]};
  const data=await (await fetchSource(TENDER_API+'/search/documents?'+new URLSearchParams({q,limit:'10',offset:String(offset)}),SEARCH_TIMEOUT)).json();
  if(!Array.isArray(data.results))throw Error('Invalid archive response');
  return {count:data.count,offset,results:data.results.filter(r=>/^\d{4}_[A-Za-z0-9]+_\d+(_\d+)?$/.test(r.tender_id||'')).map(r=>({tender_id:r.tender_id,title:plainExcerpt(r.tender_title),organisation:str(r.organisation).slice(0,120),section:str(r.section).slice(0,60),excerpt:plainExcerpt(r.excerpt)}))}}
// One tender in full, on request and never stored: bids and papers in a form that cannot be misread. A quoted value is a bid;
// "awarded_inr" is given only for the bid the archive marks as accepted. The estimate stays in value_inr, the award in award_amount.
const DOC_STAGES=[[/award of contract/i,null,'award'],[/corrigend/i,null,'amendment'],[/stage summary/i,/^tech/i,'technical'],[/stage summary/i,/^fin|comparative/i,'financial'],[/^nit\b/i,null,'notice'],[/work item/i,null,'tender']];
function tenderDetail(d){
  const num=v=>v!=null&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null,files=new Set(),out={};
  if(Array.isArray(d.bids))out.bids=d.bids.map(b=>({...b,rank:num(str(b.rank).match(/^L?(\d+)$/i)?.[1]),quoted_inr:num(b.value_inr),awarded_inr:/^accepted-aoc$/i.test(str(b.status))?num(b.awarded_value_inr):null}));
  // The same file is often listed as an award paper and again as a stage paper. Where the file is gone, the archive may still hold its text.
  if(Array.isArray(d.documents))out.documents=d.documents.filter(x=>{const k=x.sha256&&x.filename+x.sha256;return !k||!files.has(k)&&files.add(k)}).map(x=>{const stage=DOC_STAGES.find(([s,f])=>s.test(str(x.section))&&(!f||f.test(str(x.filename))))?.[2],text=!x.download_url&&x.status==='released'&&allowedLink(x.text_url);
    return {...x,...(stage?{stage}:{}),...(text?{download_url:text,text_only:true}:{})}});
  // Official notices about this tender, with the time that stands on each one. The day a tender was cancelled comes from here, not from the
  // archive's cancelled_at, which is only the day the archive noticed.
  const dated=(d.documents||[]).map(x=>{const s=str(x.section).match(/^Corrigendum:\s*(.+?)\s*(\d*)$/i),w=str(x.description).match(/^([\s\S]*?)\s*—\s*(\d{1,2})-([A-Z][a-z]{2})-(\d{4})\s+(\d{1,2}):(\d{2})\s*([AP]M)$/),m=w?'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(w[3])/3+1:0;
    return s&&m>=1&&Number.isInteger(m)?{kind:/cancel/i.test(s[1])?'cancel':/retender/i.test(s[1])?'retender':/^date|extn|extend/i.test(s[1])?'date':'other',type:s[1],title:w[1].slice(0,200),at:w[4]+'-'+String(m).padStart(2,'0')+'-'+w[2].padStart(2,'0')+'T'+String(w[5]%12+(w[7]==='PM'?12:0)).padStart(2,'0')+':'+w[6],file:x.filename,url:x.download_url||null}:null}).filter(Boolean).sort((a,b)=>a.at.localeCompare(b.at));
  if(dated.length){out.notices=dated;const c=dated.findLast(x=>x.kind==='cancel'||x.kind==='retender');if(c)out.cancel_notice_at=c.at}
  return out}
// Other notices of the same work and the official cancellation reason, from scripts/tender-lifecycle.py (once a week, static files, no database).
// The letter that gave a tender's contract, found among its papers by scripts/award-letters.py. It is offered only while the archive still lists the paper.
async function awardLetter(env,id,documents){
  try{const x=JSON.parse(await readAsset(env,'/data/tenders/letters/'+lifeShard(id)+'.json')||'{}')[id];if(!x)return null;const d=(documents||[]).find(d=>String(d.document_id)===String(x.d)||str(d.text_url).includes('/documents/'+x.d+'/'));
    return d?.download_url?{kind:x.k,date:x.on||null,amount:x.amt||null,amount_from:x.by||null,period:x.for||null,number:x.no||null,scanned:!!x.o,file:d.filename||null,url:d.download_url,text_url:allowedLink(d.text_url)?d.text_url:null}:null}
  catch(e){console.error('Award letter',str(e.message).slice(0,100));return null}}
// The reason that the office's own cancellation paper gives (scripts/cancel-reasons.py), with that paper.
async function cancelPaper(env,id,documents){
  try{const x=JSON.parse(await readAsset(env,'/data/tenders/reasons/'+lifeShard(id)+'.json')||'{}')[id];if(!x)return null;const d=(documents||[]).find(d=>String(d.document_id)===String(x.d)||str(d.text_url).includes('/documents/'+x.d+'/'));return d?.download_url?{why:x.w,url:d.download_url,file:d.filename||null}:null}
  catch(e){console.error('Cancellation paper',str(e.message).slice(0,100));return null}}
const LIFE_SHARDS=64,lifeShard=id=>[...id].reduce((n,c)=>n+c.charCodeAt(0),0)%LIFE_SHARDS;
async function tenderLife(env,id){
  try{const read=async i=>JSON.parse(await readAsset(env,'/data/tenders/life/'+lifeShard(i)+'.json')||'{}')[i],own=await read(id);if(!own)return null;const chain=own.c||(own.f?(await read(own.f))?.c:null);
    return {...(chain?.some(x=>x[0]===id)?{chain:chain.map(([id,level,why,published,estimate,cancelled])=>({id,level:level||null,same:why,published,estimate:estimate||null,cancelled:!!cancelled}))}:{}),...(own.n?{notice:own.n}:{})}}
  catch(e){console.error('Tender history',str(e.message).slice(0,100));return null}}
// One tender with everything this site adds. The data address, the record page and the infographic all use this one function.
async function fullTender(env,id,timeout){
  const d=await (await fetchSource(TENDER_API+'/tenders/'+id,timeout)).json(),[h,life]=await Promise.all([deadlineHistory(env,id),tenderLife(env,id)]),full=tenderDetail(d);
  const papers=d.documents?.map(x=>({...x,download_url:x.download_url||(x.status==='released'&&allowedLink(x.text_url)?x.text_url:null)})),[letter,reason]=await Promise.all([d.status==='cancelled'?null:awardLetter(env,id,papers),d.status==='cancelled'?cancelPaper(env,id,papers):null]);
  if(life?.notice?.on&&!full.cancel_notice_at)full.cancel_notice_at=life.notice.on;
  return {...await checkedAward(env,{...d,...awardInfo(d)}),...full,...(life?{life}:{}),...(letter?{award_letter:letter}:{}),...(reason?{cancel_paper:reason}:{}),verification:verification({...d,tender_id:id}),mode:'live archive',...(h?{deadline_history:h}:{})}}
