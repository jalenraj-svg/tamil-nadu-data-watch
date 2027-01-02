// Documents waiting to be read, for the text-extraction workflow: only those on the priority list and on the day's list to compare.
// The longer list is searched by the database, not unpacked here, so a request stays far below the free processor time.
async function waitingSource(env,id,rev){
  // A cached list grants eligibility, never authority over the current file.
  const d=(await readCache(env,'priority'))?.data,priority=[...(d?.results||[]),...(d?.sanctions||[])].some(x=>x.id===id);
  const row=await env.DB.prepare(`SELECT * FROM records r WHERE r.id=?1 AND same_as IS NULL AND
    (?2 OR (json_extract(extra,'$.story.partner')=1 AND json_extract(extra,'$.story.checked') IS NULL)
     OR (json_extract(extra,'$.check.s')='conflict' AND json_extract(extra,'$.check.stale') IS NOT 1)
     OR EXISTS(SELECT 1 FROM source_cache c,json_each(c.body,'$.results') j WHERE c.name='to_check' AND j.value->>'id'=?1))`).bind(id,Number(priority)).first();
  if(!row||rev&&shape(row,false,false).rev!==rev&&shape(row).rev!==rev)return null;
  return row.source;
}
const PDF_MOST=15e6;
// One range from the start or the middle of a file, so that a very large document need not be fetched whole.
const onePart=h=>{const m=/^bytes=(\d{1,10})-(\d{1,10})$/.exec(h||'');return m&&+m[2]>=+m[1]&&m[2]-m[1]<PDF_MOST?m[0]:null};
async function priorityDocument(env,id,method='GET',range=null,rev=null){
  const source=await waitingSource(env,id,rev);if(!source)return json({error:'Only documents waiting to be read are available here.'},404);
  if(!allowedLink(source))return json({error:'Not an official address.'},404);
  // The time limit is for the answer to begin. A large file may take longer to arrive: it is passed on as it comes.
  const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),25000),part=method==='GET'?onePart(range):null;let f;
  try{f=await fetch(source,{method,headers:{'User-Agent':AGENT,...(part?{Range:part}:{})},signal:stop.signal})}catch{return json({error:'The source did not answer.'},504)}finally{clearTimeout(timer)}
  const refuse=(text,status)=>{f.body?.cancel().catch(()=>{});return json({error:text},status)};
  // Missing is about this document only (404); a refusal or a busy server is about the site, and the reader should stop (503); the rest is 502.
  if(!f.ok)return refuse('Source HTTP '+f.status,f.status===404||f.status===410?404:[403,429,503].includes(f.status)?503:502);
  // A redirect may not lead away from the official sites, and an error page is not a document.
  if((f.url&&!allowedLink(f.url))||/^text\/html/i.test(f.headers.get('content-type')||''))return refuse('The source did not return a document.',502);
  const got=f.status===206?f.headers.get('content-range'):null,size=got?/\/(\d+)$/.exec(got)?.[1]:f.headers.get('content-length'),modified=f.headers.get('last-modified');
  if(method==='GET'&&!got&&Number(size||0)>PDF_MOST)return refuse('Document too large. Ask for a part of it.',413);
  return new Response(method==='HEAD'?null:f.body,{status:got?206:200,headers:{...(size?{'x-source-size':size}:{}),...(modified?{'x-source-modified':modified}:{}),...(got?{'content-range':got}:{}),'content-type':'application/pdf','cache-control':'no-store','x-robots-tag':'noindex','x-content-type-options':'nosniff'}});
}
// The same reusable raster illustration used for the on-page PNG. No remote image calls or database writes.
async function cardArt(env,origin,r){try{const pic=cardIllustration(await images(env,origin),r);if(!pic||!env.ASSETS)return {data:'',etag:''};const res=await env.ASSETS.fetch(new Request(origin+pic.path));if(!res.ok)return {data:'',etag:''};const mime=res.headers.get('content-type')?.split(';')[0];if(!/^image\/(?:png|jpeg|webp)$/.test(mime||'')||Number(res.headers.get('content-length')||0)>400000)return {data:'',etag:''};const bytes=new Uint8Array(await res.arrayBuffer());if(bytes.length>400000)return {data:'',etag:''};let bin='';for(let i=0;i<bytes.length;i+=8192)bin+=String.fromCharCode(...bytes.subarray(i,i+8192));return {data:'data:'+mime+';base64,'+btoa(bin),etag:pic.path+(res.headers.get('etag')||'')};}catch{return {data:'',etag:''}}}
// Policy documents: the years with their counts, and all documents of one year. Few rows (under 2,000), read by the index on group and date.
async function policies(env,year){
  const own="FROM records WHERE grp='d' AND kind='policy' AND same_as IS NULL",y=/^(19|20)\d\d$/.test(year||'')?Number(year):null;
  const [a,b]=await env.DB.batch([env.DB.prepare("SELECT substr(date,1,4) y,dept,count(*) c "+own+" GROUP BY y,dept"),env.DB.prepare("SELECT id,dept,title,source "+own+" AND date>=?1 AND date<?2 ORDER BY dept,title LIMIT 500").bind(String(y||0),String((y||0)+1))]),by=new Map();
  for(const r of a.results){const x=by.get(r.y)||by.set(r.y,{count:0,depts:new Set()}).get(r.y);x.count+=r.c;x.depts.add(canonDept(r.dept))}
  return {years:[...by].filter(([k])=>/^\d{4}$/.test(k)).map(([k,x])=>({year:Number(k),count:x.count,departments:x.depts.size})).sort((p,q)=>q.year-p.year),year:y,results:y?b.results.map(r=>({id:r.id,department:canonDept(r.dept),title:unentity(r.title),source:r.source})):[]}}
// Routes for this module; null lets the main handler continue.
async function recordRoutes(req,env,u){
  const path=u.pathname;
  if(path==='/api/records')return json(await searchRecords(env,u.searchParams),200,300);
  if(path==='/api/deep'){const d=await deepSearch(env,u.searchParams);return d.busy?json({...d,error:'Too many deep searches just now. Try again in a minute.'},429):json(d,200,300)}
  if(path.startsWith('/api/record/')){const r=await getRecord(env,decodePath(path.slice(12)));return r?json(r,200,300):json({error:'Record not found.'},404)}
  if(path==='/api/home')return storedJson(env,'home',300);
  if(path==='/api/priority')return storedJson(env,'priority',900);
  const pd=path.match(/^\/api\/priority\/(.+)\.pdf$/);if(pd)return priorityDocument(env,decodePath(pd[1]),req.method==='HEAD'?'HEAD':'GET',req.headers.get('range'),u.searchParams.get('rev'));
  // Infographic drawn on request from the record's fields. Nothing is generated ahead or stored for each record.
  const card=path.match(/^\/card\/(tender\/)?(.+)\.svg$/);
  if(card){const id=decodePath(card[2]);let r=null;if(card[1]){if(/^[a-zA-Z0-9_-]{1,100}$/.test(id))try{r=await fullTender(env,id,DETAIL_TIMEOUT)}catch{}}else r=await getRecord(env,id,false);
    if(!r)return json({error:'Record not found.'},404);const art=await cardArt(env,u.origin,r),tag='"'+'editorial-v4-'+revision({...r,title:JSON.stringify([r.title,r.shortTitle,r.titleTa,r.summary,r.summaryTa,r.metric,r.metricTa,r.facts,r.story,r.documentAmount,r.amountBreakdown,r.award_winner,r.award_date,r.cancelled_at,art.etag])})+(r.amountKind||'')+(infographicOfficeDay(r)||'')+(u.searchParams.get('lang')==='ta'?'t':'e')+'"',headers={'content-type':'image/svg+xml; charset=utf-8','cache-control':'public, max-age=86400','etag':tag,'x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; img-src data:"};
    return req.headers.get('if-none-match')===tag?new Response(null,{status:304,headers}):new Response(infographic(r,u.searchParams.get('lang')==='ta',art.data),{headers})}
  if(path==='/api/documents-to-check')return storedJson(env,'to_check',300);
  if(path==='/api/tender-documents'){try{const d=await documentSearch(u.searchParams);return d.busy?json({...d,error:'Too many document searches just now. Try again in a minute.'},429):json(d,200,300)}catch{return json({error:'The document archive did not answer. Try again.'},502,0)}}
  if(path==='/api/sources')return json(sourceList(),200,3600);
  if(path==='/api/policies')return json(await policies(env,u.searchParams.get('year')),200,900);
  if(path==='/api/coverage')return storedJson(env,'coverage',900);
  if(path==='/api/digest')return json(await dayDigest(env),200,600);
  if(path==='/api/freshness')return json(await freshness(env),200,120);
  if(path==='/api/changes')return storedJson(env,'changes',900);
  if(path==='/api/editorial')return storedJson(env,'editorial',300);
  if(path==='/api/review')return storedJson(env,'review',900);
  if(path==='/api/deadlines')return json(await deadlines(env,u.searchParams),200,300);
  if(path==='/district'||path.startsWith('/district/'))return districtPage(u.origin,path.replace(/\/$/,''));
  if(path==='/sitemap.xml')return sitemap(env,u.origin,0);
  const sm=path.match(/^\/sitemap-(\d{1,3})\.xml$/);if(sm)return sitemap(env,u.origin,Number(sm[1]));
  const old=path==='/'&&u.searchParams.get('record');
  if(old)return Response.redirect(u.origin+'/record/'+(u.searchParams.get('type')==='tender'?'tender/':'')+encodeURIComponent(old),302);
  if(path.startsWith('/record/tender/')){const id=decodePath(path.slice(15));if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id))return recordPage(u.origin,path,null,'tender',404);let r=null,status=200;try{r=await fullTender(env,id,DETAIL_TIMEOUT)}catch(e){if(e.message==='Source HTTP 404')status=404}return recordPage(u.origin,path,r,'tender',status,r&&await previewImage(env,u.origin,r))}
  if(path.startsWith('/record/')){const r=await getRecord(env,decodePath(path.slice(8)));return recordPage(u.origin,r?'/record/'+encodeURIComponent(r.id):path,r,r?.gazette?'gazette':'go',r?200:404,r&&await previewImage(env,u.origin,r))}
  return null;
}
