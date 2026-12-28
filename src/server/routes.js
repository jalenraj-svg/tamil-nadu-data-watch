// Documents waiting to be read, for the text-extraction workflow: the priority list only.
async function priorityDocument(env,id,method='GET'){
  const d=(await readCache(env,'priority'))?.data,r=[...(d?.results||[]),...(d?.sanctions||[])].find(x=>x.id===id)||((await readCache(env,'to_check'))?.data?.results||[]).find(x=>x.id===id);if(!r)return json({error:'Only documents on the priority list are available here.'},404);
  if(!allowedLink(r.source))return json({error:'Not an official address.'},404);
  const f=await fetch(r.source,{method,headers:{'User-Agent':AGENT},signal:AbortSignal.timeout(25000)});if(!f.ok)return json({error:'Source HTTP '+f.status},502);
  // A redirect may not lead away from the official sites, and an error page is not a document.
  if((f.url&&!allowedLink(f.url))||/^text\/html/i.test(f.headers.get('content-type')||''))return json({error:'The source did not return a document.'},502);
  if(Number(f.headers.get('content-length')||0)>15e6)return json({error:'Document too large.'},413);
  const size=f.headers.get('content-length'),modified=f.headers.get('last-modified');
  return new Response(method==='HEAD'?null:f.body,{headers:{...(size?{'x-source-size':size}:{}),...(modified?{'x-source-modified':modified}:{}),'content-type':'application/pdf','cache-control':'public, max-age=86400','x-robots-tag':'noindex','x-content-type-options':'nosniff'}});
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
  const pd=path.match(/^\/api\/priority\/(.+)\.pdf$/);if(pd)return priorityDocument(env,decodePath(pd[1]),req.method==='HEAD'?'HEAD':'GET');
  // Infographic drawn on request from the record's fields. Nothing is generated ahead or stored for each record.
  const card=path.match(/^\/card\/(tender\/)?(.+)\.svg$/);
  if(card){const id=decodePath(card[2]);let r=null;if(card[1]){if(/^[a-zA-Z0-9_-]{1,100}$/.test(id))try{r=await (await fetchSource(TENDER_API+'/tenders/'+id,DETAIL_TIMEOUT)).json();r={...r,...awardInfo(r)}}catch{}}else r=await getRecord(env,id,false);
    if(!r)return json({error:'Record not found.'},404);const art=await cardArt(env,u.origin,r),tag='"'+'editorial-v3-'+revision({...r,title:JSON.stringify([r.title,r.shortTitle,r.titleTa,r.summary,r.summaryTa,r.metric,r.metricTa,r.facts,r.documentAmount,r.amountBreakdown,r.award_winner,r.award_date,r.cancelled_at,art.etag])})+(r.amountKind||'')+(infographicOfficeDay(r)||'')+(u.searchParams.get('lang')==='ta'?'t':'e')+'"',headers={'content-type':'image/svg+xml; charset=utf-8','cache-control':'public, max-age=86400','etag':tag,'x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; img-src data:"};
    return req.headers.get('if-none-match')===tag?new Response(null,{status:304,headers}):new Response(infographic(r,u.searchParams.get('lang')==='ta',art.data),{headers})}
  if(path==='/api/documents-to-check')return storedJson(env,'to_check',300);
  if(path==='/api/sources')return json(sourceList(),200,3600);
  if(path==='/api/coverage')return storedJson(env,'coverage',900);
  if(path==='/api/deadlines')return json(await deadlines(env,u.searchParams),200,300);
  if(path==='/sitemap.xml')return sitemap(env,u.origin,0);
  const sm=path.match(/^\/sitemap-(\d{1,3})\.xml$/);if(sm)return sitemap(env,u.origin,Number(sm[1]));
  const old=path==='/'&&u.searchParams.get('record');
  if(old)return Response.redirect(u.origin+'/record/'+(u.searchParams.get('type')==='tender'?'tender/':'')+encodeURIComponent(old),302);
  if(path.startsWith('/record/tender/')){const id=decodePath(path.slice(15));if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id))return recordPage(u.origin,path,null,'tender',404);let r=null;try{r=await (await fetchSource(TENDER_API+'/tenders/'+id,DETAIL_TIMEOUT)).json();const h=await deadlineHistory(env,id);r={...r,...awardInfo(r),...tenderDetail(r),verification:verification({...r,tender_id:id}),mode:'live archive',...(h?{deadline_history:h}:{})}}catch{}return recordPage(u.origin,path,r,'tender',200,r&&await previewImage(env,u.origin,r))}
  if(path.startsWith('/record/')){const r=await getRecord(env,decodePath(path.slice(8)));return recordPage(u.origin,r?'/record/'+encodeURIComponent(r.id):path,r,r?.gazette?'gazette':'go',r?200:404,r&&await previewImage(env,u.origin,r))}
  return null;
}
