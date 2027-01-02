// Reads a request body only up to a limit, whatever length the sender declared.
async function smallBody(req,most){const reader=req.body?.getReader(),parts=[];if(!reader)return '';for(let size=0;;){const {done,value}=await reader.read();if(done)return new TextDecoder().decode(await new Blob(parts).arrayBuffer());size+=value.length;if(size>most){await reader.cancel().catch(()=>{});return null}parts.push(value)}}
// A few corrections an hour from one address, before the limit that everyone shares. Kept in memory only; no address is stored.
const correctors=new Map();
function mayCorrect(who,now=Date.now()){for(const [k,v] of correctors)if(now-v.at>3600000)correctors.delete(k);if(who==='unknown')return true;const c=correctors.get(who)||{at:now,n:0};if(c.n>=6)return false;c.n++;if(correctors.size<5000||correctors.has(who))correctors.set(who,c);return true}
export default {async scheduled(event,env,ctx){env=metered(env);if(!env.SELF||event.cron==='45 */3 * * *')usageTally.requests++;
  // A run that hands its work over is counted there, where the count is also saved.
  // Placed near Mumbai through the SELF binding, where the government sites answer reliably.
  const run=(path,local)=>env.SELF?env.SELF.fetch('https://internal/'+path,{method:'POST'}).then(r=>{if(!r.ok)throw Error(path+' failed: '+r.status)}):local();
  if(event.cron==='* * * * *'){ctx.waitUntil(run('queue',()=>runQueue(env)));if(Math.floor(event.scheduledTime/60000)%2===0)ctx.waitUntil(run('place',()=>preparePlace(env)));return}
  if(event.cron==='34 18 * * *')return ctx.waitUntil(run('nightly',()=>nightly(env)));
  ctx.waitUntil((async()=>{await buildCoverage(env);await prepareSearches(env);await saveUsage(env,0)})())
},async fetch(req,env,ctx){const u=new URL(req.url);env=metered(env);usageTally.requests+=u.hostname==='internal'?2:1;ctx?.waitUntil?.(saveUsage(env));try{
  // Only reachable through the SELF binding: public requests always carry the site's own host name.
  if(u.hostname==='internal')return u.pathname==='/queue'?json({ran:await runQueue(env)}):u.pathname==='/place'?json({prepared:await preparePlace(env)}):u.pathname==='/nightly'?json(await nightly(env)):json({error:'Not found'},404);
  if(['/api/gos','/api/gazette','/api/status','/api/refresh'].includes(u.pathname))return json({error:'Replaced by /api/records and /api/coverage.'},410);
  // Searching costs database reads, so one address may search only so often. Ordinary reading is not counted.
  if(env.SEARCH_LIMIT&&(u.pathname==='/api/deep'||u.pathname.startsWith('/api/partner/')||['/api/records','/api/tenders','/api/deadlines'].includes(u.pathname)&&u.searchParams.get('q'))&&!(await env.SEARCH_LIMIT.limit({key:req.headers.get('cf-connecting-ip')||'unknown'})).success)
    return new Response(JSON.stringify({error:'Too many searches from this connection. Please wait a minute and try again.'}),{status:429,headers:{...jsonHeaders(0),'retry-after':'60'}});
  const partner=await partnerRoutes(req,env,u);if(partner)return partner;
  const reading=['GET','HEAD'].includes(req.method);if(!reading&&!(u.pathname==='/api/corrections'&&req.method==='POST'))return json({error:'Method not allowed.'},405);
  const special=reading&&await recordRoutes(req,env,u);if(special)return special;
  if(u.pathname==='/api/tenders'){const d=await tenderSearch(env,safeTenderParams(u),ctx);return json(d,200,d.warning||d.reason||d.checks_unavailable||d.partial?0:300)}
  if(u.pathname.startsWith('/api/tender/')){let id=decodePath(u.pathname.slice(12));if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id))return json({error:'Invalid tender ID'},400);try{const d=await fullTender(env,id);return json(d,200,d.checks_unavailable?0:300)}catch{return json({error:'Tender details are unavailable right now. Please check the official portal or try again.'},503)}}
  if(u.pathname==='/api/corrections'&&req.method==='POST'){
    if(req.headers.get('origin')!==u.origin)return json({error:'Please submit from this website.'},403);
    if(Number(req.headers.get('content-length')||0)>10000)return json({error:'Submission too large.'},413);
    const raw=await smallBody(req,10000);if(raw===null)return json({error:'Submission too large.'},413);
    let d;try{d=JSON.parse(raw)}catch{}if(!d||typeof d!=='object')return json({error:'Invalid submission.'},400);
    const record=str(d.record),description=str(d.description),evidence=str(d.evidence);
    if(d.website||record.length<2||record.length>300||description.length<15||description.length>2000||evidence.length>500||(evidence&&!/^https:\/\//i.test(evidence)))return json({error:'Check the reference, description and optional evidence URL.'},400);
    if(!mayCorrect(req.headers.get('cf-connecting-ip')||'unknown'))return json({error:'Submission limit reached; please try later.'},429);
    let threshold=new Date(Date.now()-3600000).toISOString();let recent=await env.DB.prepare('SELECT COUNT(*) AS n FROM correction_submissions WHERE created_at>?').bind(threshold).first();if(recent.n>=30)return json({error:'Submission limit reached; please try later.'},429);
    const id=crypto.randomUUID();await env.DB.prepare('INSERT INTO correction_submissions(id,created_at,record_ref,description,evidence_url) VALUES(?,?,?,?,?)').bind(id,new Date().toISOString(),record,description,evidence||null).run();ctx?.waitUntil?.(backupCorrections(env,id).catch(()=>{}));return json({id,status:'pending'},201)
  }
  if(u.pathname==='/favicon.ico')return new Response(null,{status:204});
  if(u.pathname!=='/'&&u.pathname!=='/index.html')return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found · Tamil Nadu Data Watch</title><main><h1>Page not found</h1><p lang="ta">பக்கம் கிடைக்கவில்லை.</p><p><a href="/">Go to the home page · <span lang="ta">முகப்புக்குச் செல்ல</span></a></p></main></html>',{status:404,headers:{...PAGE_HEADERS,'cache-control':'public, max-age=300'}});
  return new Response(viewPage(u),{headers:{...PAGE_HEADERS,'cache-control':'public, max-age=300'}});
}catch(e){if(e instanceof BadRequest)return json({error:e.message},400);console.error(u.pathname,str(e.message).slice(0,300));return json({error:'Service temporarily unavailable'},503)}}}
