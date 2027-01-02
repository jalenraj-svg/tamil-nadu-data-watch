const significant=s=>new Set(str(s).toLowerCase().split(/[^a-z]+/).filter(w=>w.length>3&&!['department','welfare','development','management'].includes(w)));
const sameDept=(a,b)=>{const x=significant(a),y=significant(b);for(const w of x)if(y.has(w))return true;return false};
async function getRecord(env,id,related=true){
  id=str(id).slice(0,400);const find=x=>env.DB.prepare('SELECT * FROM records WHERE id=?').bind(x).first();
  let r=await find(id);if(!r){const a=await env.DB.prepare('SELECT id FROM aliases WHERE old_id=?').bind(id).first();if(a)r=await find(a.id)}
  if(r?.same_as)r=await find(r.same_as)||r;
  if(!r)return null;const out=shape(r,true);await withGazetteChecks(env,[out]);
  if(related)out.verification={...await verificationOf(env,r),...(out.verification.facts||out.verification.status==='conflict'&&out.verification.fields?out.verification:{})};
  if(related){const [also,past]=(await env.DB.batch([env.DB.prepare('SELECT source,ref,title,date,origin,archive FROM record_sources WHERE record_id=? LIMIT 10').bind(r.id),env.DB.prepare('SELECT at,before FROM revisions WHERE record_id=? ORDER BY at DESC LIMIT 10').bind(r.id)])).map(x=>x.results);if(also.length)out.sources=also;if(past.length)out.revisions=past.map(x=>({at:x.at,before:JSON.parse(x.before)}))}
  if(related&&r.go_key){const {results}=await env.DB.prepare('SELECT * FROM records WHERE go_key=? AND n<>? AND same_as IS NULL LIMIT 20').bind(r.go_key,r.n).all();const same=results.filter(x=>sameDept(x.dept+' '+(x.go_ref||''),r.dept+' '+(r.go_ref||''))).slice(0,6).map(r=>shape(r));if(same.length)out.related=await withGazetteChecks(env,same)}
  if(related&&r.kind==='go')out.named=await namedOrders(env,r);if(out.named&&!out.named.length)delete out.named;
  return out;
}
// Orders tied together by an official subject: "Amendment to G.O.(Ms) No.65, Revenue Department, dated 2.3.2020". Series, number, year and department must
// agree, and the subject must say that it amends, modifies, replaces or cancels. A similar title is never enough.
const AMENDS=/\b(?:amend(?:ment|ments|ed|ing|s)?|modif(?:y|ied|ication|ications)|supersed\w*|supersession|cancel(?:led|lation)|rescind\w*|revoked|corrigendum|erratum)\b/i;
async function namedOrders(env,r){
  const year=r.date.slice(0,4),out=[],own=sameDept,says=x=>AMENDS.test(x.title)?citedKey(x.title.replace(/^.*?(?=\bG\s*\.?\s*[O0])/i,''),x.date.slice(0,4)):null,key=says(r);
  if(key&&key!==r.go_key&&!key.startsWith('x-')){const {results}=await env.DB.prepare("SELECT * FROM records WHERE go_key=? AND kind='go' AND same_as IS NULL LIMIT 20").bind(key).all(),fit=results.filter(x=>x.date<=r.date&&own(x.dept,r.dept));
    if(fit.length===1)out.push({by:'this',ref:fit[0].ref,record:shape(fit[0])});else if(!results.length){const [s,n,y]=key.split('-');out.push({by:'this',ref:'G.O.('+s.toUpperCase()+') No.'+n+', '+y})}}
  const [s,n]=str(r.go_key).split('-');
  if(n&&s!=='x'){const {results}=await env.DB.prepare('SELECT r.* FROM records_fts f JOIN records r ON r.n=f.rowid WHERE records_fts MATCH ?1 AND r.kind=\'go\' AND r.same_as IS NULL AND r.date>=?2 AND r.n<>?3 LIMIT 60').bind('{title} : ("'+n+'" AND (amend* OR modif* OR supers* OR cancel* OR rescind* OR revoked OR corrigendum OR erratum))',r.date,r.n).all();
    for(const x of results)if(out.length<6&&says(x)===r.go_key&&own(x.dept,r.dept))out.push({by:'later',ref:x.ref,record:shape(x)})}
  return out;
}
const attr=s=>str(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clip=(s,n)=>{s=str(s).replace(/\s+/g,' ');return s.length>n?s.slice(0,n-1).replace(/\s+\S*$/,'')+'…':s};
const longDate=d=>isDate(str(d).slice(0,10))?new Date(d.slice(0,10)+'T00:00:00Z').toLocaleDateString('en-IN',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'}):'';
// The normal page with this record's own title, description and content, so links preview correctly and work without scripts.
function recordPage(origin,path,r,kind,status=200,picture=null){
  let html=PAGE;
  if(r){const tender=kind==='tender',name=tender?(r.short_name||r.title):r.shortTitle||r.title,ref=r.ref||r.tender_id,by=r.department||r.organisation||'',date=longDate(r.date||(tender?invitedDay(r):r.published_at)),type=tender?'Tender':r.gazette?'Gazette':r.documentRecord?'Official document':r.recordType==='letter'?'Government letter':'Government order';
    const heading=clip(name,110),about=clip([type,ref,by,date].filter(Boolean).join(' · ')+'. '+(r.summary||(tender?r.work_description:'')||name),250),url=origin+path;
    const put=(p,v)=>{html=html.replace(p,(_,a,b)=>a+attr(v)+b)};
    html=html.replace(/<title>[^<]*<\/title>/,()=>'<title>'+attr(heading)+' | Tamil Nadu Data Watch</title><link rel="canonical" href="'+attr(url)+'">');
    put(/(<meta name="description" content=")[^"]*(")/,about);put(/(<meta property="og:title" content=")[^"]*(")/,heading);put(/(<meta property="og:description" content=")[^"]*(")/,about);put(/(<meta property="og:url" content=")[^"]*(")/,url);if(picture){put(/(<meta property="og:image" content=")[^"]*(")/,origin+picture.path);put(/(<meta property="og:image:width" content=")[^"]*(")/,picture.width);put(/(<meta property="og:image:height" content=")[^"]*(")/,picture.height);put(/(<meta property="og:image:alt" content=")[^"]*(")/,picture.alt_en||heading)}
    html=html.replace('property="og:type" content="website"','property="og:type" content="article"');
    if(namesPerson(r))html=html.replace('<meta name="description"','<meta name="robots" content="noindex"><meta name="description"');
    const source=tender?(/^https:\/\//i.test(r.page_url||'')?r.page_url:'https://tntenders.gov.in/'):r.source;
    html=html.replace('<section id="home">','<section id="home" hidden>').replace('<section id="detail" hidden></section>',()=>'<section id="detail"><h1 class="detailtitle">'+attr(name)+'</h1><p>'+attr([type,ref,by,date].filter(Boolean).join(' · '))+'</p><p><a href="'+attr(source)+'" rel="noopener">Original source</a></p></section><script type="application/json" id="recordData">'+JSON.stringify({kind,record:r}).replace(/</g,'\\u003c')+'</script>');
  }
  return new Response(html,{status,headers:{...PAGE_HEADERS,'cache-control':r?'public, max-age=600':'no-store'}});
}
// Shared pictures: public/images/index.json maps topics and records to files. Read at most every ten minutes.
let imageIndex=null,imageIndexAt=0;
async function images(env,origin){if(imageIndex&&Date.now()-imageIndexAt<600000)return imageIndex;try{const r=await env.ASSETS.fetch(new Request(origin+'/images/index.json'));if(r.ok){imageIndex=await r.json();imageIndexAt=Date.now()}}catch{}return imageIndex||{topics:{},records:{}}}
// Link previews need a PNG, JPEG or WebP; drawings are used on the page itself.
async function previewImage(env,origin,r){
  // The same rule as the record page: no scene for portfolio, rule and staff orders, or for an order whose subject matches no topic.
  if(documentArt(r))return documentArt(r);
  if(orderKind(r)||!r.tender_id&&!pictureScene(r)&&topicOf(r)[0]==='public'&&!(await images(env,origin)).records?.[r.id])return null;
  const list=await images(env,origin),own=list.records?.[r.id||r.tender_id],topic=list.topics?.[topicOf(r)[0]],scene=list.scenes?.[pictureScene(r)],ok=x=>x?.path&&/\.(png|jpe?g|webp)$/i.test(x.path)&&x.width>=600;return ok(own)&&own.rev===(r.rev||revision(r))?own:ok(scene)&&!CARD_GRAVE.test(r.title||'')?scene:livestockArt(r)||(ok(topic)?topic:null)}
// A district's page, or the list of districts, with its own title and description for search engines and link previews.
function districtPage(origin,path){
  const slug=path.slice(10),name=slug?placeOf(slug):null,url=origin+(name?'/district/'+slug:'/district');if(slug&&!name)return new Response(PAGE,{status:404,headers:{...PAGE_HEADERS,'cache-control':'no-store'}});
  const heading=name?name+(/^The/.test(name)?'':' district')+': tenders, awards and government orders':'Public records by district',about=name?'Open tenders, recent contract awards, government orders and Gazette notices of '+name+(/^The/.test(name)?'':' district')+', each with its original source.':'Choose a district of Tamil Nadu to see its open tenders, contract awards and government orders.';let html=PAGE;
  const put=(p,v)=>{html=html.replace(p,(_,a,b)=>a+attr(v)+b)};html=html.replace(/<title>[^<]*<\/title>/,()=>'<title>'+attr(heading)+' | Tamil Nadu Data Watch</title><link rel="canonical" href="'+attr(url)+'">');
  put(/(<meta name="description" content=")[^"]*(")/,about);put(/(<meta property="og:title" content=")[^"]*(")/,heading);put(/(<meta property="og:description" content=")[^"]*(")/,about);put(/(<meta property="og:url" content=")[^"]*(")/,url);
  return new Response(html,{headers:{...PAGE_HEADERS,'cache-control':'public, max-age=300'}})}
const SITEMAP_SIZE=5000,xml=body=>new Response('<?xml version="1.0" encoding="UTF-8"?>'+body,{headers:{'content-type':'application/xml; charset=utf-8','cache-control':'public, max-age=21600','x-content-type-options':'nosniff'}});
async function sitemap(env,origin,part){
  if(!part){const top=(await env.DB.prepare('SELECT max(n) m FROM records').first())?.m||0,pages=Math.ceil(top/SITEMAP_SIZE);return xml('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+Array.from({length:pages},(_,i)=>'<sitemap><loc>'+origin+'/sitemap-'+(i+1)+'.xml</loc></sitemap>').join('')+'</sitemapindex>')}
  const {results}=await env.DB.prepare('SELECT id FROM records WHERE n>? AND n<=? AND same_as IS NULL').bind((part-1)*SITEMAP_SIZE,part*SITEMAP_SIZE).all();
  return xml('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+(part===1?'<url><loc>'+origin+'/</loc></url>'+Object.keys(VIEWS).filter(v=>!['corrections','mine'].includes(v)).map(v=>'<url><loc>'+origin+'/?view='+v+'</loc></url>').join('')+['',...DISTRICTS.map(d=>'/'+placeSlug(d[0]))].map(s=>'<url><loc>'+origin+'/district'+s+'</loc></url>').join(''):'')+results.map(r=>'<url><loc>'+attr(origin+'/record/'+encodeURIComponent(r.id))+'</loc></url>').join('')+'</urlset>');
}
async function deadlines(env,p){
  const mode=p.get('mode')==='changed'?'changed':'closing',now=new Date(Date.now()+19800000).toISOString().slice(0,19),where=[],args=[];
  if(mode==='closing'){args.push(now);where.push('closing_at>?1');const days=whole(p.get('days'),0,90,0);if(days){args.push(new Date(Date.now()+19800000+days*DAY).toISOString().slice(0,19));where.push('closing_at<=?'+args.length)}}else where.push('changed_at IS NOT NULL');
  // A tender that the archive has since cancelled or awarded is no longer open.
  if(mode==='closing')where.push("(outcome IS NULL OR outcome='relisted')");
  if(p.get('org')){args.push(p.get('org').slice(0,150));where.push('org=?'+args.length)}
  const q=str(p.get('q')).slice(0,100);// instr, not LIKE: D1 refuses a LIKE pattern over 50 bytes, which a few Tamil words already are.
  if(q){args.push(q);where.push('(instr(lower(title),lower(?'+args.length+'))>0 OR instr(lower(tender_id),lower(?'+args.length+'))>0)')}
  if(p.get('notices')==='1')where.push('notices>0');
  const limit=whole(p.get('limit'),1,50,20),offset=whole(p.get('offset'),0,20000,0),w=' WHERE '+where.join(' AND ');
  const [list,total,last]=await env.DB.batch([env.DB.prepare('SELECT * FROM tender_watch'+w+' ORDER BY '+(mode==='changed'?'changed_at DESC':'closing_at')+',tender_id LIMIT '+limit+' OFFSET '+offset).bind(...args),env.DB.prepare('SELECT count(*) c FROM tender_watch'+w).bind(...args),env.DB.prepare("SELECT max(done_at) d,(SELECT min(changed_at) FROM tender_watch) f FROM jobs WHERE name>='watch:' AND name<'watch;'")]);
  return {count:total.results[0].c,updated:last.results[0].d,watchingSince:last.results[0].f,results:list.results.map(t=>({tender_id:t.tender_id,title:t.title,organisation:t.org,value_inr:t.value,published_at:t.published_at,closing_at:t.closing_at,first_closing_at:t.first_closing_at,deadline_changed_at:t.changed_at,notices:t.notices,...(t.outcome&&t.outcome!=='relisted'?{status:t.outcome,outcome_at:t.outcome_at}:{status:t.closing_at>now?'live':'closed'})}))};
}
async function deadlineHistory(env,id){try{const w=await env.DB.prepare('SELECT first_closing_at,closing_at,changed_at FROM tender_watch WHERE tender_id=? AND changed_at IS NOT NULL').bind(id).first();return w?{first:w.first_closing_at,current:w.closing_at,noticed:w.changed_at}:null}catch{return null}}
