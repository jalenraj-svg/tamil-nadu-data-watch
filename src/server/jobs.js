const JOBS={
  // Once after the reading rules improved: stored subjects and references are read again, 500 rows a minute. Nothing is deleted.
  async recheck(env,j){
    const cursor=j.note?JSON.parse(j.note):{};
    // A resumed pass only certifies the rules it started with.
    const amountRules=cursor.next?(cursor.amountRules??0):AMOUNT_RULES;
    const s=await recheckRecords(env,cursor.next||0);
    return {bytes:400000,listed:s.read,stored:s.changed,writes:s.writes,due:s.done?later(3650*DAY):later(0),
      note:{next:s.done?0:s.next,amountRules}};
  },
  // Links orders stored twice before identities were checked. Rows stay; the copy points to the main record.
  async dedupe(env){
    const {results}=await env.DB.prepare("SELECT n,id,kind,ref,dept,title,date,source,origin,archive,go_key,ukey FROM records WHERE grp='o' AND same_as IS NULL ORDER BY kind='cited',n").all(),main=new Map(results.filter(r=>r.ukey).map(r=>[r.ukey,r])),keys=[],copies=[];
    for(const r of results){if(r.ukey)continue;const k=orderKey(r);if(!k)continue;const m=main.get(k);if(m&&sameOrder(m,r))copies.push({...r,main:m.id});else{r.ukey=m?k+'|'+slug(r.title).slice(0,24):k;if(!main.has(r.ukey)){main.set(r.ukey,r);keys.push([r.n,r.ukey])}}}
    const at=new Date().toISOString(),run=[];
    if(keys.length)run.push(env.DB.prepare('UPDATE OR IGNORE records SET ukey=j.k FROM (SELECT value->>0 n,value->>1 k FROM json_each(?1)) j WHERE records.n=j.n').bind(JSON.stringify(keys)));
    if(copies.length){const b=JSON.stringify(copies);run.push(env.DB.prepare("UPDATE records SET same_as=j.m FROM (SELECT value->>'n' n,value->>'main' m FROM json_each(?1)) j WHERE records.n=j.n").bind(b),env.DB.prepare("INSERT OR IGNORE INTO record_sources(record_id,source,ref,title,date,origin,archive,added_at) SELECT value->>'main',value->>'source',value->>'ref',value->>'title',value->>'date',value->>'origin',value->>'archive',?2 FROM json_each(?1)").bind(b,at))}
    return {bytes:900000,listed:results.length,stored:copies.length,writes:run.length?written(await env.DB.batch(run)):0,due:later(3650*DAY),note:{linked:copies.length}};
  },
  // Opens the policy document lists, one for each department and financial year, when the day's allowance permits.
  async plan(env){const y=thisYear(),fy=Number(todayIST().slice(5,7))>=4?y:y-1,now=new Date().toISOString(),rows=[];for(let f=fy;f>=DOCS_FIRST_YEAR;f--)for(const d of Object.keys(DEPTS))rows.push(['docs:'+d+':'+f,'docs',d,DEPTS[d],f,4,now]);return {bytes:500000,listed:rows.length,stored:rows.length,writes:await addJobs(env,rows),due:later(30*DAY)}},
  // Reviewed wording and document facts published with the site as notes/YYYY-MM.json.
  async notes(env,j){
    const due=later(3*3600000),res=await env.ASSETS.fetch(new Request('https://assets.local/notes/'+j.part+'.json'));
    if(res.status===404)return {bytes:1000,same:true,due};
    if(!res.ok)throw Error('Notes HTTP '+res.status);
    const text=await res.text(),hash=await digest('reviews-v2:'+text),old=JSON.parse(j.note||'{}');
    if(hash===j.hash&&!old.missing?.length)return {bytes:1000,same:true,due};
    const list=JSON.parse(text),ids=Object.keys(list),pending=hash===j.hash?old.missing:ids;
    const {results}=await env.DB.prepare('SELECT * FROM records WHERE id IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(pending)).all();
    const missing=new Set(pending),updates=[];
    for(const r of results){
      missing.delete(r.id);
      const data=list[r.id],prev=JSON.parse(r.extra||'{}').review;
      // An unrelated edit to the month must never certify an unchanged note against a new revision.
      if(prev&&JSON.stringify(prev.data)===JSON.stringify(data))continue;
      updates.push({id:r.id,review:{data,rev:data.rev||shape(r,false,false).rev}});
    }
    const writes=updates.length?written(await env.DB.prepare("UPDATE records SET extra=json_set(coalesce(extra,'{}'),'$.review',json(j.review)) FROM (SELECT value->>'id' id,value->'review' review FROM json_each(?1)) j WHERE records.id=j.id").bind(JSON.stringify(updates)).run()):0;
    return {bytes:text.length,listed:ids.length,stored:ids.length-missing.size,hash,writes,due,note:{missing:[...missing]}};
  },
  // Walk each changed file by position. Recovered older comparisons can occur anywhere in it.
  async checks(env,j){
    const old=JSON.parse(j.note||'{}'),today=todayIST(),current=j.part===today.slice(0,7);
    const due=[later(3*3600000),nextNight(30)].sort()[0],res=await env.ASSETS.fetch(new Request('https://assets.local/checks/'+j.part+'.json'));
    if(!res.ok&&res.status!==404)throw Error('Checks HTTP '+res.status);
    const text=res.ok?await res.text():'[]',hash=await digest('checks-v4:'+text);
    // Missing records or revisions can arrive after their comparison. Keep positions only for this exact file.
    const changed=hash!==j.hash,start=changed?0:old.next||0,pending=changed?[]:old.pending||[];
    const scan=changed||start>0,fresh=scan||pending.length>0,rows=fresh?JSON.parse(text):[];
    const positions=scan?rows.slice(start,start+200).map((_,i)=>start+i):pending.splice(0,200);
    const missing=new Set(),applied=await storeChecks(env,positions.map(i=>rows[i]),missing);
    for(const i of positions)if(missing.has(rows[i]))pending.push(i);
    const next=scan&&start+positions.length<rows.length?start+positions.length:0;
    const refresh=current&&(old.day!==today||applied>0);
    if(refresh)await writeCache(env,'to_check',{day:today,results:await documentsToCheck(env)});
    if(!fresh&&!refresh)return {bytes:1000,same:true,due};
    const stored=(changed?0:j.stored||0)+applied;
    return {bytes:text.length,listed:fresh?rows.length:j.listed||0,stored,hash,writes:applied+Number(refresh),note:{day:refresh?today:old.day,next,...(pending.length?{pending}:{})},due:next?later(0):due};
  },
  // Twenty random source links a day. Only a clear "not found" counts as broken; a slow server does not.
  async links(env){
    const top=(await env.DB.prepare('SELECT max(n) m FROM records').first()).m,pick=Array.from({length:20},()=>1+Math.floor(Math.random()*top)),{results}=await env.DB.prepare('SELECT id,source FROM records WHERE n IN ('+pick.join(',')+')').all(),bad=[];let ok=0,unknown=0;
    await Promise.all(results.map(async r=>{try{const x=await fetch(r.source,{method:'HEAD',headers:{'User-Agent':AGENT},signal:AbortSignal.timeout(10000)});if(x.status===404||x.status===410)bad.push(r.id);else if(x.ok)ok++;else unknown++}catch{unknown++}}));
    const old=(await readCache(env,'links'))?.data?.broken||[],broken=[...new Set([...bad,...old])].slice(0,100);await writeCache(env,'links',{checked:results.length,ok,unknown,broken_today:bad.length,broken});
    return {bytes:400000,listed:results.length,stored:ok,writes:1,due:nextNight(25)};
  },
  // Third-party facts compared with official documents, 20 at a time, once that part of the site exists.
  async verify(env){
    if(typeof runVerify!=='function')return {bytes:1000,same:true,due:later(DAY)};
    try{const r=await runVerify(env,20);return {bytes:r.bytes||0,writes:r.writes||0,listed:r.checked,stored:r.changed,due:later(r.checked?0:1800000)}}
    catch(e){if(/no such (table|column)/i.test(e.message))return {bytes:1000,same:true,due:later(DAY)};throw e}
  },
  async site(env,j){
    const url=SITES[j.part],html=await (await fetchSource(url,15000)).text(),from=Math.max(0,html.search(/<table/i)),hash=await digest(html.slice(from));if(hash===j.hash)return {bytes:html.length,same:true,due:later(7*DAY)};
    const p=SITE_PARSERS[j.part](html,url);if(!p.records.length)throw Error('No entries found; earlier records kept');const s=await storeRecords(env,p.records);
    return {bytes:html.length*2,stats:s,writes:s.writes,listed:p.listed,stored:p.records.length,hash,note:p.skipped?{skipped:p.skipped}:null,due:later(7*DAY)};
  },
  // Policy notes, performance budgets and citizen charters.
  async docs(env,j){
    const url=docsPage(j.part,fyOf(j.year)),html=await (await fetchSource(url,12000)).text(),p=parseDocs(html,url,j.part,j.year),hash=await digest(JSON.stringify(p.records.map(r=>[r.source,r.title]))),due=later((j.year>=thisYear()-1?14:120)*DAY);
    if(!p.records.length&&j.stored)throw Error('Official list came back empty; earlier records kept');
    if(hash===j.hash)return {bytes:html.length,same:true,due};const s=await storeRecords(env,p.records);return {bytes:html.length,stats:s,writes:s.writes,listed:p.listed,stored:p.records.length,hash,note:p.skipped?{skipped:p.skipped}:null,due};
  },
  async circular(env,j){
    const url=CIRCULARS(j.part),html=await (await fetchSource(url,12000)).text(),p=parseCirculars(html,url,j.part);if(!p.records.length&&(p.listed||j.stored))throw Error('No readable circulars; earlier records kept');
    return {bytes:html.length*1.5,...await storeCirculars(env,p),due:later(7*DAY)};
  },
  async go(env,j){
    const html=await (await fetchSource(goPage(j.part,j.year),12000)).text(),from=html.indexOf('go-list'),hash=await digest('portal-v2:'+html.slice(Math.max(0,from)));
    if(from<0&&j.stored)throw Error('Official list came back empty; earlier records kept');
    if(hash===j.hash)return {bytes:html.length,same:true};
    const p=parseGoPage(html,j.part,j.year);
    // A year with no orders yet says so, or sends the visitor to the same department's list of another year.
    const sent=html.match(/location\.href\s*=\s*['"]go\.php\?dep_id=([\w+/=]+)&year=([\w+/=]+)['"]/),un=v=>{try{return atob(v)}catch{return ''}};
    const none=/No Data Found for current Year/i.test(html)||!!sent&&un(sent[1])===String(j.part)&&/^(19|20)\d\d$/.test(un(sent[2]))&&+un(sent[2])!==+j.year;
    if(!p.records.length&&(j.stored||p.listed||!none))throw Error('Official list empty or unreadable; earlier records kept (entries on page '+p.listed+', unreadable '+p.skipped+', list markup '+(from<0?'absent':'present')+', '+html.length+' characters); its markup: '+html.slice(Math.max(0,html.search(/Keyword/i))).replace(/\s+/g,' ').slice(0,420));
    if(!p.skipped)for(const r of p.records)r.completeList=true;
    const stats=await storeRecords(env,p.records);let writes=stats.writes;
    const known=p.years.filter(y=>y!==j.year&&y<=thisYear());if(known.length)writes+=await addJobs(env,known.map(y=>['go:'+j.part+':'+y,'go',j.part,j.label,y,1,new Date().toISOString()]));
    // Revisit partially readable pages, including dates which may become valid later.
    const note=p.skipped||p.repeated?{skipped:p.skipped,repeated:p.repeated}:null;
    return {bytes:html.length*1.5,stats,writes,listed:p.listed,stored:p.records.length,hash:p.skipped?null:hash,note};
  },
  async gazette(env,j){
    const extra=j.kind==='extraordinary',url=yearUrl(extra?GAZETTE:ORDINARY,j.year),html=await (await fetchSource(url,20000)).text(),hash=await digest(html);
    if(hash===j.hash)return {bytes:html.length,same:true};
    const p=(extra?parseExtra:parseOrdinary)(parseRows(html,url),url,0);if(!p.records.length&&j.stored)throw Error('Official list came back empty; earlier records kept');
    const rows=p.records.map(gazetteRow),stats=await storeRecords(env,rows),seen=issueGaps(rows);
    // An issue that the official list leaves out but that was taken from its own page or file is no gap.
    if(seen.gaps.length){const held=new Set((await env.DB.prepare('SELECT DISTINCT issue FROM records WHERE kind=?1 AND archive=?2').bind(j.kind,url).all()).results.map(r=>r.issue));seen.gaps=seen.gaps.filter(n=>!held.has(n))}
    return {bytes:html.length*3,stats,writes:stats.writes,listed:p.observedRows,stored:rows.length,hash,note:{...seen,...(p.blank?{blank:p.blank}:{})}};
  },
  async depts(env,j){
    const html=await (await fetchSource(GO_DEPTS,20000)).text(),y=thisYear(),rows=[];
    for(const m of html.matchAll(/dep_id=([A-Za-z0-9+/]+={0,2})[^>]*>([\s\S]*?)<\/a>/g)){let id;try{id=atob(m[1])}catch{continue}if(/^\d+$/.test(id)&&!DEPTS[id])rows.push(['go:'+id+':'+y,'go',id,deptName(plain(m[2])),y,0,new Date().toISOString()])}
    return {bytes:html.length,writes:rows.length?await addJobs(env,rows):0,listed:rows.length,stored:rows.length,note:rows.length?{added:rows.map(r=>r[3])}:null};
  },
  // Live tenders, 100 at a time. A closing date that differs from the first one seen here is a deadline change.
  async watch(env,j){
    const p=new URLSearchParams({status:'live',sort:'closing_asc',limit:'100',offset:String(Number(j.part)*100)}),d=await (await fetchSource(TENDER_API+'/tenders?'+p,28000)).json();if(!Array.isArray(d.results))throw Error('Invalid archive response');
    const rows=d.results.filter(t=>/^[a-zA-Z0-9_-]{1,100}$/.test(t.tender_id)&&t.closing_at).map(t=>({id:t.tender_id,t:str(t.short_name||t.title).slice(0,300),o:t.organisation||null,v:t.value_inr??null,p:t.published_at||null,c:t.closing_at,n:t.corrigendum_count??t.corrigenda?.length??0}));
    let writes=rows.length?written(await env.DB.prepare("INSERT INTO tender_watch(tender_id,title,org,value,published_at,closing_at,first_closing_at,notices) SELECT value->>'id',value->>'t',value->>'o',value->>'v',value->>'p',value->>'c',value->>'c',value->>'n' FROM json_each(?1) WHERE true ON CONFLICT(tender_id) DO UPDATE SET changed_at=CASE WHEN closing_at<>excluded.closing_at THEN ?2 ELSE changed_at END,closing_at=excluded.closing_at,notices=excluded.notices,title=coalesce(nullif(excluded.title,''),title),value=excluded.value,org=excluded.org,published_at=excluded.published_at WHERE closing_at<>excluded.closing_at OR notices IS NOT excluded.notices OR title IS NOT coalesce(nullif(excluded.title,''),title) OR value IS NOT excluded.value OR org IS NOT excluded.org OR published_at IS NOT excluded.published_at").bind(JSON.stringify(rows),new Date().toISOString()).run()):0;
    // Open again after a cancellation: the earlier date is kept, the tender counts as open. Not possible before migration 0005.
    if(rows.length)try{writes+=written(await env.DB.prepare("UPDATE tender_watch SET outcome='relisted' WHERE outcome IN ('cancelled','awarded') AND tender_id IN (SELECT value->>'id' FROM json_each(?1))").bind(JSON.stringify(rows.map(r=>({id:r.id})))).run())}catch(e){if(!/no such column/i.test(e.message))throw e}
    // Continue one page at a time under the same queue budget, even above the initial seed.
    const next=Number(j.part)+1;
    if(next>=WATCH_PAGES&&next*100<d.count&&rows.length)writes+=await addJobs(env,[['watch:'+next,'watch',String(next),null,null,1,new Date().toISOString()]]);
    return {bytes:300000,writes,listed:d.count,stored:rows.length};
  },
  // What the archive says became of watched tenders, 100 at a time by month of invitation. A tender costs one write when its outcome
  // appears. Dates are the archive's own or absent, never the day it was noticed here. The next page to read is kept in the job's note.
  async outcome(env,j){
    const [months,days]=OUTCOMES[j.part],now=todayIST().slice(0,7),at=j.note?JSON.parse(j.note):{month:now,offset:0};
    try{await env.DB.prepare('SELECT outcome FROM tender_watch LIMIT 1').first()}catch(e){if(/no such column/i.test(e.message))return {bytes:1000,same:true,due:later(DAY)};throw e}
    const p=new URLSearchParams({status:j.part,sort:'published_asc',limit:'100',offset:String(at.offset),published_from:at.month+'-01',published_to:nextDay(monthBefore(at.month,-1)+'-01',-1)}),d=await (await fetchSource(TENDER_API+'/tenders?'+p,28000)).json();if(!Array.isArray(d.results))throw Error('Invalid archive response');
    const own=v=>/^\d{4}-\d{2}-\d{2}/.test(v||'')&&Number.isFinite(Date.parse(v))&&v.slice(0,10)<=todayIST()?v:null,rows=d.results.filter(t=>t.status===j.part).map(t=>({id:t.tender_id,a:j.part==='awarded'?awardInfo(t).award_date:own(t.cancelled_at)}));
    const writes=rows.length?written(await env.DB.prepare("UPDATE tender_watch SET outcome=?2,outcome_at=j.a FROM (SELECT value->>'id' id,value->>'a' a FROM json_each(?1)) j WHERE tender_id=j.id AND (outcome IS NOT ?2 OR j.a IS NOT NULL AND outcome_at IS NOT j.a)").bind(JSON.stringify(rows),j.part).run()):0;
    const more=d.results.length===100&&at.offset<10000,next=more?{month:at.month,offset:at.offset+100}:{month:monthBefore(at.month),offset:0},end=next.month<OUTCOME_FROM||next.month<=monthBefore(now,months);
    return {bytes:300000,writes,listed:d.results.length,stored:d.results.length,note:end?null:next,due:end?later(days*DAY):new Date().toISOString()};
  }
};
JOBS.extraordinary=JOBS.ordinary=JOBS.gazette;JOBS.parts=readIssueParts;JOBS.inbox=readInbox;JOBS.import=importFile;JOBS.reach=reach;
