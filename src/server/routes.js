// Documents waiting to be read, for the text-extraction workflow: only those on the priority list and on the day's list to compare.
// The longer list is searched by the database, not unpacked here, so a request stays far below the free processor time.
async function waitingSource(env,id){
  const d=(await readCache(env,'priority'))?.data,r=[...(d?.results||[]),...(d?.sanctions||[])].find(x=>x.id===id);if(r)return r.source;
  return (await env.DB.prepare("SELECT r.source FROM source_cache c CROSS JOIN records r ON r.id=?1 WHERE c.name='to_check' AND instr(c.body,?2)>0").bind(id,'"id":'+JSON.stringify(id)+',').first())?.source}
const PDF_MOST=15e6;
// One range from the start or the middle of a file, so that a very large document need not be fetched whole.
const onePart=h=>{const m=/^bytes=(\d{1,10})-(\d{1,10})$/.exec(h||'');return m&&+m[2]>=+m[1]&&m[2]-m[1]<PDF_MOST?m[0]:null};
async function priorityDocument(env,id,method='GET',range=null){
  const source=await waitingSource(env,id);if(!source)return json({error:'Only documents waiting to be read are available here.'},404);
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
  return new Response(method==='HEAD'?null:f.body,{status:got?206:200,headers:{...(size?{'x-source-size':size}:{}),...(modified?{'x-source-modified':modified}:{}),...(got?{'content-range':got}:{}),'content-type':'application/pdf','cache-control':'public, max-age=86400','x-robots-tag':'noindex','x-content-type-options':'nosniff'}});
}
// The same reusable raster illustration used for the on-page PNG. No remote image calls or database writes.
async function cardArt(env,origin,r){try{const pic=cardIllustration(await images(env,origin),r);if(!pic||!env.ASSETS)return {data:'',etag:''};const res=await env.ASSETS.fetch(new Request(origin+pic.path));if(!res.ok)return {data:'',etag:''};const mime=res.headers.get('content-type')?.split(';')[0];if(!/^image\/(?:png|jpeg|webp)$/.test(mime||'')||Number(res.headers.get('content-length')||0)>400000)return {data:'',etag:''};const bytes=new Uint8Array(await res.arrayBuffer());if(bytes.length>400000)return {data:'',etag:''};let bin='';for(let i=0;i<bytes.length;i+=8192)bin+=String.fromCharCode(...bytes.subarray(i,i+8192));return {data:'data:'+mime+';base64,'+btoa(bin),etag:pic.path+(res.headers.get('etag')||'')};}catch{return {data:'',etag:''}}}
// Routes for this module; null lets the main handler continue.
async function recordRoutes(req,env,u){
  const path=u.pathname;
  if(path==='/api/records')return json(await searchRecords(env,u.searchParams),200,300);
  if(path.startsWith('/api/record/')){const r=await getRecord(env,decodePath(path.slice(12)));return r?json(r,200,300):json({error:'Record not found.'},404)}
  if(path==='/api/home')return storedJson(env,'home',300);
  if(path==='/api/priority')return storedJson(env,'priority',900);
  const pd=path.match(/^\/api\/priority\/(.+)\.pdf$/);if(pd)return priorityDocument(env,decodePath(pd[1]),req.method==='HEAD'?'HEAD':'GET',req.headers.get('range'));
  // Infographic drawn on request from the record's fields. Nothing is generated ahead or stored for each record.
  const card=path.match(/^\/card\/(tender\/)?(.+)\.svg$/);
  if(card){const id=decodePath(card[2]);let r=null;if(card[1]){if(/^[a-zA-Z0-9_-]{1,100}$/.test(id))try{r=await (await fetchSource(TENDER_API+'/tenders/'+id,DETAIL_TIMEOUT)).json();r=await checkedAward(env,{...r,...awardInfo(r)})}catch{}}else r=await getRecord(env,id,false);
    if(!r)return json({error:'Record not found.'},404);const art=await cardArt(env,u.origin,r),tag='"'+'editorial-v4-'+revision({...r,title:JSON.stringify([r.title,r.shortTitle,r.titleTa,r.summary,r.summaryTa,r.metric,r.metricTa,r.facts,r.story,r.documentAmount,r.amountBreakdown,r.award_winner,r.award_date,r.cancelled_at,art.etag])})+(r.amountKind||'')+(infographicOfficeDay(r)||'')+(u.searchParams.get('lang')==='ta'?'t':'e')+'"',headers={'content-type':'image/svg+xml; charset=utf-8','cache-control':'public, max-age=86400','etag':tag,'x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; img-src data:"};
    return req.headers.get('if-none-match')===tag?new Response(null,{status:304,headers}):new Response(infographic(r,u.searchParams.get('lang')==='ta',art.data),{headers})}
  if(path==='/api/documents-to-check')return storedJson(env,'to_check',300);
  if(path==='/api/sources')return json(sourceList(),200,3600);
  if(path==='/api/coverage')return storedJson(env,'coverage',900);
  if(path==='/api/deadlines')return json(await deadlines(env,u.searchParams),200,300);
  if(path==='/sitemap.xml')return sitemap(env,u.origin,0);
  const sm=path.match(/^\/sitemap-(\d{1,3})\.xml$/);if(sm)return sitemap(env,u.origin,Number(sm[1]));
  const old=path==='/'&&u.searchParams.get('record');
  if(old)return Response.redirect(u.origin+'/record/'+(u.searchParams.get('type')==='tender'?'tender/':'')+encodeURIComponent(old),302);
  if(path.startsWith('/record/tender/')){const id=decodePath(path.slice(15));if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id))return recordPage(u.origin,path,null,'tender',404);let r=null;try{r=await (await fetchSource(TENDER_API+'/tenders/'+id,DETAIL_TIMEOUT)).json();const h=await deadlineHistory(env,id);r={...await checkedAward(env,{...r,...awardInfo(r)}),...tenderDetail(r),verification:verification({...r,tender_id:id}),mode:'live archive',...(h?{deadline_history:h}:{})}}catch{}return recordPage(u.origin,path,r,'tender',200,r&&await previewImage(env,u.origin,r))}
  if(path.startsWith('/record/')){const r=await getRecord(env,decodePath(path.slice(8)));return recordPage(u.origin,r?'/record/'+encodeURIComponent(r.id):path,r,r?.gazette?'gazette':'go',r?200:404,r&&await previewImage(env,u.origin,r))}
  return null;
}
