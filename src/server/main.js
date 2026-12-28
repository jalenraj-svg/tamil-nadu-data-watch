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
