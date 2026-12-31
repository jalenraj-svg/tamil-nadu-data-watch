// The door for contributors' assistants: they ask for work, collect from official public sites on their own machine and send the result here.
// They never reach the database, the code or anything private, and nothing can be deleted or overwritten: records go through the same duplicate
// checks as all others, stay "pending verification", and give way to an official listing. Facts must be proved by the document's text (checkStory).
const PARTNER_DAY={sent:20000,asked:6000},PARTNER_HOLD={facts:3*3600000,sites:12*3600000}, // a whole site takes longer than ten orders
  PARTNER_KINDS={go:'o',letter:'o',act:'d',policy:'d',budget:'d',charter:'d',document:'d'};
// Official sites that the site's own machines do not read yet. The visitor reads robots.txt first and leaves a site that refuses.
const PARTNER_SITES={
 tnhb:['https://tnhb.tn.gov.in/','Tamil Nadu Housing Board: orders, circulars, annual reports'],twad:['https://twadboard.tn.gov.in/','TWAD Board: orders, project lists, reports'],cmwssb:['https://cmwssb.tn.gov.in/','Chennai Metrowater: orders, tariffs, reports'],
 tnerc:['https://www.tnerc.tn.gov.in/','Electricity Regulatory Commission: orders and regulations'],tnhighways:['https://tnhighways.tn.gov.in/','Highways Department: orders and project documents'],wrd:['https://wrd.tn.gov.in/','Water Resources Department: orders and project documents'],
 ctd:['https://ctd.tn.gov.in/','Commercial Taxes: notifications and circulars'],hrce:['https://hrce.tn.gov.in/','Hindu Religious and Charitable Endowments: orders and circulars'],spc:['https://spc.tn.gov.in/','State Planning Commission: reports'],
 finance:['https://financedept.tn.gov.in/','Finance Department: orders, circulars, letters'],budget:['https://tnbudget.tn.gov.in/','Budget speeches, demands and statements, all years'],health:['https://tnhealth.tn.gov.in/','Health Department: orders'],dph:['https://www.tndphpm.com/','Public Health: circulars'],
 rural:['https://tnrd.tn.gov.in/','Rural Development: orders and circulars'],agri:['https://www.tnagrisnet.tn.gov.in/','Agriculture: orders, schemes'],cooperation:['https://www.tncu.tn.gov.in/','Co-operation: circulars'],fisheries:['https://www.fisheries.tn.gov.in/','Fisheries: orders, policy documents'],
 schools:['https://dse.tn.gov.in/','School Education: proceedings and orders'],collegiate:['https://tngasa.in/','Collegiate Education: orders'],msme:['https://www.msmetamilnadu.tn.gov.in/','MSME: policies and orders'],industries:['https://investingintamilnadu.com/','Industrial policies'],
 sipcot:['https://sipcot.tn.gov.in/','SIPCOT: orders and notifications'],transport:['https://tnsta.gov.in/','Transport Commissioner: orders and notifications'],police:['https://eservices.tnpolice.gov.in/','Police: published policy documents and statistics only, no cases or names'],
 registration:['https://tnreginet.gov.in/','Registration: orders and circulars'],survey:['https://tnlandsurvey.tn.gov.in/','Survey and Settlement: circulars'],environment:['https://www.environment.tn.gov.in/','Environment: orders and clearances'],forests:['https://www.forests.tn.gov.in/','Forests: orders and reports'],
 rera:['https://www.rera.tn.gov.in/','Real Estate Regulatory Authority: notifications and circulars'],sec:['https://tnsec.tn.gov.in/','State Election Commission: notifications'],lokayukta:['https://www.lokayukta.tn.gov.in/','Lokayukta: rules and annual reports'],sic:['https://www.tnsic.gov.in/','Information Commission: circulars and annual reports'],
des:['https://www.tn.gov.in/deptst/','Economics and Statistics: statistical handbooks'],twad2:['https://tnuhdb.tn.gov.in/','Urban Habitat Development Board: orders']};
for(const d of ['ariyalur','chengalpattu','chennai','coimbatore','cuddalore','dharmapuri','dindigul','erode','kallakurichi','kancheepuram','kanniyakumari','karur','krishnagiri','madurai','mayiladuthurai','nagapattinam','namakkal','nilgiris','perambalur','pudukkottai','ramanathapuram','ranipet','salem','sivaganga','tenkasi','thanjavur','theni','thoothukudi','tiruchirappalli','tirunelveli','tirupathur','tiruppur','tiruvallur','tiruvannamalai','tiruvarur','vellore','viluppuram','virudhunagar'])PARTNER_SITES['district-'+d]=['https://'+d+'.nic.in/','District administration: notices, orders, statistical handbook and other documents. No recruitment lists, no names of applicants or beneficiaries'];
const PERSONAL=/(?<![\d,.])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\d,])|(?<!\d)\d{4}[ -]\d{4}[ -]\d{4}(?!\d)|[\w.+-]+@[\w-]+\.[a-z]{2,}/i;
// One record as sent, turned into the shape of the import inbox. A problem is named so that the sender can put it right.
async function partnerRecord(x){
  const s=k=>str(x?.[k]).replace(/\s+/g,' ').trim(),kind=s('kind'),grp=Object.hasOwn(PARTNER_KINDS,kind)?PARTNER_KINDS[kind]:null;if(!grp)return {bad:'kind'};
  const source=s('source'),title=s('title'),r={id:'',grp,kind,ref:s('ref')||(grp==='d'?title.slice(0,200):''),dept:s('department')?canonDept(s('department')):'Not stated',title,date:s('date'),issue:null,amount:null,source,archive:s('page')||source,origin:'contributor',go_ref:null};
  if(!/^https?:\/\//.test(source)||new URL(source).pathname.length<2)return {bad:'source must be the address of the document itself'};if(!onHost(r.archive,SOURCES.contributor.hosts))return {bad:'page'};
  if(PERSONAL.test(title+' '+r.ref))return {bad:'personal number or address in the title'};
  if(grp==='o'&&!/\d/.test(r.ref))return {bad:'ref needs the number printed on the document'};
  r.id='c-'+(await digest(linkKey(source)+'|'+r.ref)).slice(0,20);const bad=inboxProblem(r);return bad?{bad}:{r:inboxRow(r)}}
const partnerDay=()=>new Date().toISOString().slice(0,10);
async function partnerRoutes(req,env,u){
  if(!u.pathname.startsWith('/api/partner/'))return null;
  const what=u.pathname.slice(13),code=str(req.headers.get('authorization')).replace(/^Bearer\s+/i,'').trim(),no=(error,status)=>json({error},status,0);
  if(code.length<20||code.length>100)return no('Send the private code as "Authorization: Bearer <code>".',401);
  const hash=await digest('partner|'+code),me=await env.DB.prepare('SELECT * FROM partners WHERE code_hash=? AND active=1').bind(hash).first();if(!me)return no('This code is not valid.',401);
  const day=partnerDay(),fresh=me.day!==day,today={sent:fresh?0:me.sent,asked:fresh?0:me.asked};if(today.asked>=PARTNER_DAY.asked)return no('Today’s number of requests is used up. Continue after 05:30 IST.',429);
  const count=(sent=0,added=0,facts=0)=>env.DB.prepare('UPDATE partners SET day=?1,sent=?2,asked=?3,added=added+?4,facts=facts+?5,last_at=?6 WHERE code_hash=?7').bind(day,today.sent+sent,today.asked+1,added,facts,new Date().toISOString(),hash).run();
  if(req.method==='GET'&&what==='status'){const t=await env.DB.prepare("SELECT sum(done_at IS NOT NULL) done,sum(done_at IS NULL) open FROM partner_tasks").first(),left=await env.DB.prepare("SELECT count(*) c FROM records r WHERE "+PARTNER_FACTS).first();
    return json({records_added:me.added,facts_added:me.facts,sent_today:today.sent,limit_today:PARTNER_DAY.sent,tasks_done:t?.done||0,tasks_open:t?.open||0,orders_without_facts:left.c},200,0)}
  if(req.method==='GET'&&what==='work'){
    // An order closed without facts is offered again after a day, three times in all: a contributor may have skipped it.
    const kind=u.searchParams.get('kind'),most=Math.max(1,Math.min(25,Number(u.searchParams.get('limit'))||10)),now=new Date().toISOString(),until=later(PARTNER_HOLD[kind]||0);let found=[];
    if(kind==='facts')found=(await env.DB.prepare("SELECT r.id,r.ref,r.dept,r.title,r.date,r.source FROM records r LEFT JOIN partner_tasks t ON t.task='facts:'||r.id WHERE "+PARTNER_FACTS+" AND (t.task IS NULL OR t.tries<3 AND t.until<?1 AND (t.done_at IS NULL OR t.done_at<?3)) ORDER BY substr(r.date,1,4) DESC,coalesce(r.amount,0) DESC,r.n DESC LIMIT ?2").bind(now,most,later(-DAY)).all()).results.map(r=>({task:'facts:'+r.id,...r}));
    else if(kind==='sites'){const held=new Map((await env.DB.prepare("SELECT * FROM partner_tasks WHERE task LIKE 'site:%'").all()).results.map(t=>[t.task,t]));found=Object.entries(PARTNER_SITES).map(([k,[url,about]])=>({task:'site:'+k,url,about})).filter(t=>{const h=held.get(t.task);return !h||(h.done_at?h.done_at<later(-30*DAY):h.until<now)}).slice(0,Math.min(most,3))}
    else return no('kind is "facts" or "sites".',400);
    // The claim decides: of two requests at the same moment only one gets a task.
    const got=[];for(const t of found){const c=await env.DB.prepare('INSERT INTO partner_tasks(task,until,tries) VALUES(?1,?2,1) ON CONFLICT(task) DO UPDATE SET until=?2,done_at=NULL,tries=tries+1 WHERE until<?3 OR done_at<?4').bind(t.task,until,now,later(-30*DAY)).run();if(written(c))got.push(t)}
    await count();return json({until,tasks:got},200,0)}
  // Addresses already stored for one official site, so that nothing known is opened, read or sent again.
  if(req.method==='GET'&&what==='known'){
    const host=str(u.searchParams.get('host')).toLowerCase().replace(/^www\./,'');if(!/^[a-z0-9.-]{4,80}$/.test(host)||!/(^|\.)(gov|nic)\.in$/.test(host))return no('host must be an official site, e.g. tnhb.tn.gov.in',400);
    const like=s=>"("+s+" LIKE 'https://'||?1||'/%' OR "+s+" LIKE 'https://www.'||?1||'/%' OR "+s+" LIKE 'http://'||?1||'/%' OR "+s+" LIKE 'http://www.'||?1||'/%')";
    const {results}=await env.DB.prepare('SELECT source s,ref r FROM records WHERE '+like('source')+' UNION SELECT source,ref FROM record_sources WHERE '+like('source')+' LIMIT 60000').bind(host).all();await count();
    return json({host,count:results.length,links:[...new Set(results.map(x=>linkKey(x.s)).filter(Boolean))]},200,0)}
  if(req.method!=='POST')return no('Unknown request.',404);
  const raw=await smallBody(req,900000);if(raw===null)return no('At most 900 KB in one request.',413);let d;try{d=JSON.parse(raw)}catch{}if(!d||typeof d!=='object')return no('The body must be one JSON object.',400);
  if(what==='records'){
    const list=Array.isArray(d.records)?d.records:[];if(!list.length||list.length>200)return no('Send 1 to 200 records.',400);if(today.sent+list.length>PARTNER_DAY.sent)return no('Today’s number of records is used up. Continue after 05:30 IST.',429);
    const good=[],refused=[];for(const [i,x] of list.entries()){let p;try{p=await partnerRecord(x)}catch{p={bad:'source'}}p.r?good.push(p.r):refused.push({index:i,problem:p.bad})}
    const s=await storeRecords(env,good);await count(list.length,s.added);return json({received:list.length,added:s.added,updated:s.updated,already_known:s.unchanged+s.duplicates,refused},200,0)}
  if(what==='facts'){
    const id=str(d.id).slice(0,200),r=await env.DB.prepare('SELECT * FROM records WHERE id=? AND same_as IS NULL').bind(id).first();if(!r||r.source!==str(d.source))return no('No such record with this address.',404);
    const pages=(Array.isArray(d.pages)?d.pages:[]).slice(0,60).map(p=>({page:Number(p?.page),method:p?.method==='text'?'text':'ocr',text:str(p?.text).slice(0,20000)})).filter(p=>Number.isInteger(p.page)&&p.page>0&&p.text),text=pages.map(p=>p.text).join('\n');if(text.length<300)return no('The text of the pages is missing or too short.',400);
    // The text must be this record's own document: its number and most words of its subject stand there.
    const said=new Set(figuresIn(text)),words=titleWords(r.title),there=titleWords(text);let n=0;for(const w of words)if(there.has(w))n++;
    if(!figuresIn(r.ref).some(v=>said.has(v))||words.size&&n/words.size<.45){await count();return json({accepted:false,problems:['The text does not look like this document: its number or subject is not in it.']},200,0)}
    const base=shape(r,false,false),{story,wrong}=checkStory(d.plan,pages,base);if(!story){await count();return json({accepted:false,problems:wrong.length?wrong:['Too few facts could be proved by exact quotes from the text.']},200,0)}
    // The page text came from the sender, so it proves nothing by itself: the reading is kept aside, not published, until the site checks it against the official file.
    const kept={...story,by:'contributor: '+(str(d.model).replace(/[^\w .-]/g,'').slice(0,30)||'AI'),partner:1,ocr:pages.some(p=>p.method==='ocr'),on:todayIST(),rev:base.rev,of:'partner'};
    await env.DB.prepare("UPDATE records SET extra=json_set(coalesce(extra,'{}'),'$.submitted',json(?1)) WHERE n=?2").bind(JSON.stringify(kept),r.n).run();
    await env.DB.prepare('INSERT INTO partner_tasks(task,until,done_at,tries) VALUES(?1,?2,?2,1) ON CONFLICT(task) DO UPDATE SET done_at=?2').bind('facts:'+id,new Date().toISOString()).run();await count(1,0,1);
    return json({accepted:true,held:'for checking against the official file',kept:{numbers:story.numbers.length,tables:story.tables.length,points:story.points.length},not_used:wrong},200,0)}
  if(what==='done'){const task=str(d.task).slice(0,220);if(!/^(?:facts|site):/.test(task))return no('Unknown task.',400);const c=await env.DB.prepare('UPDATE partner_tasks SET done_at=?1,note=?2 WHERE task=?3').bind(new Date().toISOString(),str(d.note).replace(/[<>]/g,'').slice(0,500),task).run();await count();return json({ok:!!written(c)},200,0)}
  return no('Unknown request.',404)}
// Orders whose official file can be opened and from which nothing was read yet.
const PARTNER_FACTS="r.kind='go' AND r.same_as IS NULL AND r.source LIKE 'https://%.pdf' AND length(r.date)=10 AND json_extract(r.extra,'$.submitted') IS NULL AND (r.extra IS NULL OR json_extract(r.extra,'$.story') IS NULL OR json_extract(r.extra,'$.story.none') IS NOT NULL AND json_extract(r.extra,'$.story.partner') IS NULL)";
