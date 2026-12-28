// Documents waiting to be read, for the text-extraction workflow: the priority list only.
async function priorityDocument(env,id){
  const list=(await readCache(env,'priority'))?.data?.results||[],r=list.slice(0,10).find(x=>x.id===id);if(!r)return json({error:'Only documents on the priority list are available here.'},404);
  const f=await fetch(r.source,{headers:{'User-Agent':AGENT},signal:AbortSignal.timeout(25000)});if(!f.ok)return json({error:'Source HTTP '+f.status},502);
  if(Number(f.headers.get('content-length')||0)>15e6)return json({error:'Document too large.'},413);
  return new Response(f.body,{headers:{'content-type':'application/pdf','cache-control':'public, max-age=86400','x-robots-tag':'noindex'}});
}
// Routes for this module; null lets the main handler continue.
async function recordRoutes(req,env,u){
  const path=u.pathname;
  if(path==='/api/records')return new Response(JSON.stringify(await searchRecords(env,u.searchParams)),{headers:{'content-type':'application/json; charset=utf-8','cache-control':'public, max-age=300','x-content-type-options':'nosniff'}});
  if(path.startsWith('/api/record/')){const r=await getRecord(env,decodeURIComponent(path.slice(12)));return r?json(r):json({error:'Record not found.'},404)}
  if(path==='/api/home')return storedJson(env,'home',300);
  if(path==='/api/priority')return storedJson(env,'priority',900);
  const pd=path.match(/^\/api\/priority\/(.+)\.pdf$/);if(pd)return priorityDocument(env,decodeURIComponent(pd[1]));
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
