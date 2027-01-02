const thisYear=()=>Number(todayIST().slice(0,4));
const later=ms=>new Date(Date.now()+ms).toISOString();
const DAY=86400000;
// Next 00:01 IST, or some minutes later. Older years change rarely, so they are checked weekly or monthly.
function nextNight(minutes=0){const d=new Date();d.setUTCHours(18,31+minutes,0,0);if(d.getTime()<=Date.now())d.setTime(d.getTime()+DAY);return d.toISOString()}
// In January the year just ended is still being filled, so it is read nightly too.
// The year just ended counts as current through January: departments file December orders and Gazette issues late.
const stillCurrent=year=>year>=thisYear()||year===thisYear()-1&&todayIST().slice(5,7)==='01';
// How often each kind of source is asked. Past half of the month's budget nothing changes; past three quarters the pace halves; past nine tenths,
// once a night is enough (see budgetState).
const HOUR=3600000,PACE={go:3*HOUR,extraordinary:6*HOUR,ordinary:6*HOUR,newest:2*HOUR,awards:6*HOUR,soonest:2*HOUR,watch:12*HOUR,cancelled:2*HOUR,awarded:6*HOUR};
// The tender archive runs on one self-funded server and asks for no sustained heavy use (api.reclaimchennai.city/docs): about 800 requests a day in all,
// as before, so only the tenders closing soonest are compared every two hours.
// Lists of the running year are also asked just after midnight, when the portal answers best.
const soon=(kind,level=0)=>level>=3?nextNight(15):[later(PACE[kind]*(level===2?2:1)),nextNight(kind==='go'?0:15)].sort()[0];
const nextDue=(year,kind='go',level=0)=>stillCurrent(year)?soon(kind,level):year===thisYear()-1?later(7*DAY):later(30*DAY);
async function addJobs(env,rows){return written(await env.DB.prepare("INSERT INTO jobs(name,kind,part,label,year,prio,due) SELECT value->>0,value->>1,value->>2,value->>3,value->>4,value->>5,value->>6 FROM json_each(?1) WHERE true ON CONFLICT(name) DO NOTHING").bind(JSON.stringify(rows)).run())}
// Reuse the same job and its write allowance when the subject reader changes.
const RECHECK_JOB='recheck:2026-12-30',AMOUNT_RULES=5;
// Creates every known job once. Safe to repeat each night; it also opens the new year on 1 January.
async function seedJobs(env){
  const y=thisYear(),now=new Date().toISOString(),rows=[['depts','depts',null,null,null,1,now],['dedupe','dedupe',null,null,null,0,now],[RECHECK_JOB,'recheck',null,null,null,1,now],['links','links',null,null,null,1,now],['verify','verify',null,null,null,1,now],...partJobs(),['inbox','inbox',null,null,null,0,now],...Object.keys(REACH).map(k=>['reach:'+k,'reach',k,null,null,0,now])];
  for(const d of Object.keys(DEPTS))rows.push(['go:'+d+':'+y,'go',d,DEPTS[d],y,0,now]);
  for(let g=y;g>=GAZETTE_FIRST_YEAR;g--)for(const k of ['extraordinary','ordinary'])rows.push([k+':'+g,k,null,null,g,g===y?0:1,now]);
  // The 2,000 tenders closing soonest come first. The others take turns with the older orders: a changed deadline is noticed only once a tender is known.
  for(let p=0;p<WATCH_PAGES;p++)rows.push(['watch:'+p,'watch',String(p),null,null,p<20?0:1,now]);
  rows.push(['newest:tenders','newest','tenders',null,null,0,now],['awards:recent','awards','recent',null,null,0,now],['editorial','editorial',null,null,null,0,now]);
  for(const s of Object.keys(SITES))rows.push(['site:'+s,'site',s,null,null,1,now]);
  rows.push(['plan','plan',null,null,null,4,now]);
  for(const o of Object.keys(OUTCOMES))rows.push(['outcome:'+o,'outcome',o,null,null,2,now]);
  if(CIRCULARS)for(const d of Object.keys(DEPTS))rows.push(['circular:'+d,'circular',d,DEPTS[d],null,4,now]);
  const month=todayIST().slice(0,7);for(const m of [month,nextDay(month+'-01',-1).slice(0,7)])rows.push(['notes:'+m,'notes',m,null,null,0,now],['checks:'+m,'checks',m,null,null,0,now]);
  rows.push(['read:orders','read','orders',null,null,0,now],['backup','backup',null,null,null,0,now]);
  // Jobs opened before keep their place in the queue, except these pages, which used to wait for everything else.
  await env.DB.prepare("UPDATE jobs SET prio=1 WHERE kind='watch' AND prio>1").run();
  // Jobs for the parts of older years rest: those years are complete. Nothing is written once they do.
  await env.DB.prepare("UPDATE jobs SET due='9999-01-01T00:00:00.000Z' WHERE kind='parts' AND year<?1 AND due<'9999'").bind(y-1).run();
  // An older completed pass may already exist. Never disturb a running pass or a retry.
  await env.DB.prepare(`UPDATE jobs SET due=?1 WHERE name=?2 AND done_at IS NOT NULL AND error IS NULL
    AND due>?1 AND coalesce(json_extract(note,'$.next'),0)=0
    AND coalesce(json_extract(note,'$.amountRules'),0)<?3`).bind(now,RECHECK_JOB,AMOUNT_RULES).run();
  return addJobs(env,rows);
}
// What became of watched tenders: how many months of invitations are looked at. A pass takes one request for each month, or few more.
const OUTCOMES={cancelled:3,awarded:7},OUTCOME_FROM='2026-10';
const monthBefore=(m,n=1)=>{const d=new Date(m+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()-n);return d.toISOString().slice(0,7)};
// Owner activation only. The directory links selected departments, not every department.
const CIRCULARS=null;
async function digest(text){const h=await crypto.subtle.digest('SHA-1',new TextEncoder().encode(text));return [...new Uint8Array(h)].slice(0,8).map(b=>b.toString(16).padStart(2,'0')).join('')}
const AGENT='TamilNaduDataWatch/1.0 (public-interest records explorer)';
const listRow=(x,url)=>{const a=cleanGO({title:x.title,summary:'',department:''});return {grp:'o',kind:/^g\.?\s*[o0]/i.test(x.ref)?'go':'letter',amount:a.amount??null,amb:a.amountAmbiguous?1:null,archive:url,go_key:goKey(x.ref,x.date.slice(0,4)),...x,title:a.title}};
const SITE_PARSERS={
  // Pollution Control Board: number, date, subject and PDF. The department is stated only when the subject names it.
  tnpcb(html,url){const rows=parseRows(html,url).filter(c=>c.length>=5&&/g\.?\s*o/i.test(c[1].text)),out=[];let skipped=0;for(const c of rows){const date=isoDMY(c[2].text),source=c[4].links[0];if(!date||!source||!c[3].text){skipped++;continue}out.push(listRow({id:'go-tnpcb-'+slug(docName(source)),ref:c[1].text.replace(/:\s*/,' '),dept:/environ|pollut|climate|forest/i.test(c[3].text)?DEPTS[8]:'Not stated',title:c[3].text,date,source,origin:'tnpcb'},url))}return {records:out,listed:rows.length,skipped}},
  // Technical Education: many entries give only a year. A full date is used only when the official file name states it.
  dte(html,url){const rows=html.split(/<tr\b/i).slice(1).filter(x=>/uploads\/gos\//.test(x)),out=[],seen=new Set();let skipped=0;for(const x of rows){const cells=x.split(/<td\b[^>]*>/i).slice(1).map(plain),file=x.match(/id\s*=\s*['"]([^'"]+\.pdf)['"]/i)?.[1],source=allowedLink(unentity(file),url),title=cells[2]||'',num=cells[1]||'';
    const full=docName(source).match(/(\d{1,2})[.\-_ ](\d{1,2})[.\-_ ]((?:19|20)\d{2})/),year=cells[3]?.match(/\b(19|20)\d{2}\b/)?.[0],date=full&&+full[2]<=12&&+full[1]<=31?full[3]+'-'+full[2].padStart(2,'0')+'-'+full[1].padStart(2,'0'):year;
    if(!source||!date||!/\d/.test(num)||title.length<6||/click to view/i.test(title)||seen.has(source)){skipped++;continue}seen.add(source);out.push(listRow({id:'go-dte-'+slug(docName(source)),ref:num,dept:'Technical Education (Directorate)',title,date,source,origin:'dte'},url))}return {records:out,listed:rows.length,skipped}},
  // Municipal Administration: orders and circulars together. The "Date" column is often the day of upload (an order of 2006 is listed under 2021),
  // so an order is kept only when its own number states the full date. Circulars, entries without a subject and orders about one named employee are left out.
  cma(html,url){const rows=parseRows(html,url).filter(c=>c.length>=4&&/^(g\s*\.?\s*o\b|அரசாணை)/i.test(c[1].text)),out=[],seen=new Set();let skipped=0;for(const c of rows){
    const m=c[1].text.match(/^(.*?\d)[\s,]*(?:dated|date|dt|நாள்)?[\s.:]*((\d{2})[.\/-](\d{2})[.\/-]((?:19|20)\d{2}))(.*)$/i),source=c[3].links[0],title=c[3].text,ref=m?.[1].trim();
    const subject=title.replace(/g\W{0,3}o\b[^\p{L}]*(\(?ms\)?)?[^\p{L}]*(no)?[^\p{L}]*(dt|dated)?[^\p{L}]*/iu,'');
    if(!m||+m[3]>31||+m[4]>12||!source||subject.length<12||/^\W*(thiru|tmt|selvi)\b/i.test(m[6])||seen.has(source)){skipped++;continue}
    seen.add(source);const date=isoDMY(m[2]);out.push(listRow({id:'go-cma-'+slug(docName(source))+'-'+date,kind:'go',ref,dept:/\bmaws\b|municipal administration (and|&) water/i.test(c[1].text+' '+title)?DEPTS[21]:'Not stated',title,date,source,origin:'cma'},url))}
    return {records:out,listed:rows.length,skipped}},
  acts(html,url){const out=[],seen=new Set();let year=null,listed=0,skipped=0;for(const m of html.matchAll(/<p class='Day'>\s*((?:19|20)\d{2})\s*<|<a[^>]*href\s*=\s*['"]([^'"]*act_notification[^'"]*\.pdf)['"][^>]*>([\s\S]*?)<\/a>/gi)){if(m[1]){year=m[1];continue}listed++;const source=allowedLink(unentity(m[2]),url),title=plain(m[3]);if(!year||!source||!title||seen.has(source)){skipped++;continue}seen.add(source);out.push({id:'act-'+slug(docName(source)),grp:'d',kind:'act',ref:'Act or notification, '+year,dept:'Not stated',title,date:year,source,archive:url,origin:'portal'})}return {records:out,listed,skipped}}
};
// What a policy document is, from its own title; the file name is asked only when the title does not say.
const DOC_TYPES=[[/citizen|charter|சாசன|(^|[_-])cc([_-]|$)/i,'charter','Citizen charter'],[/performance[\s_-]*budget|செயல்[\s\S]{0,25}வரவு[\s-]*செலவு/i,'budget','Performance budget'],[/budget|வரவு[\s-]*செலவு/i,'budget','Budget document'],[/policy[\s_-]*note|(^|[_-])pn([_-]|$)|கொள்கை\s*விளக்க/i,'policy','Policy note'],[/policy|கொள்கை/i,'policy','Policy document']];
const docType=(...texts)=>{for(const t of texts){const d=DOC_TYPES.find(x=>x[0].test(t));if(d)return d}return null};
// The financial year written in a title, such as 2023-24, 2023–2024 or 2023_24. Nothing when there is none or more than one.
function statedYear(title){const y=[...new Set([...title.matchAll(/(?<!\d)(20\d\d)\s*[-–—_\/]\s*(?:20)?(\d\d)(?!\d)/g)].filter(m=>(+m[1]+1)%100===+m[2]).map(m=>+m[1]))];return y.length===1&&y[0]<=thisYear()+1?y[0]:null}
const EMPTY_LABEL=/^(click here|download|view|open|pdf|read more|here|பதிவிறக்கம்?|பார்க்க|[\d.]+ ?[km]b|[^\p{L}\p{N}]*)$/iu;
const pdfPath=u=>{try{const p=decodeURIComponent(new URL(u).pathname);return /\.pdf$/i.test(p)&&!/\/document\/go\//i.test(p)?p:''}catch{return ''}};
// One department and year of policy notes, budgets and charters. The address of a document comes from its file, so a file listed
// under two years or two departments is stored once. "untitled" counts entries for which neither title nor file name says anything.
function parseDocs(html,url,dept,year){
  const parts=html.split(/row go-list/),known=parts.length>1,out=[],seen=new Set();let listed=0,skipped=0,untitled=0;
  for(const raw of known?parts.slice(1):html.split(/<tr\b|<li\b/i)){
    const b=raw.split(/<footer\b|<\w+[^>]*(?:class|id)\s*=\s*["'][^"']*footer/i)[0],files=new Map();let pdfs=0;
    for(const m of b.matchAll(/<a\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>([\s\S]*?)(?:<\/a>|(?=<a\b)|$)/gi)){const href=unentity(m[1]??m[2]??m[3]);if(!/\.pdf/i.test(href)||/\/document\/go\//i.test(href)||!known&&!/document\//i.test(href))continue;pdfs++;const source=allowedLink(href,url),label=plain(m[4]);if(!pdfPath(source))continue;files.set(source,EMPTY_LABEL.test(label)?files.get(source)||'':label)}
    if(!files.size){if(known||pdfs){listed++;skipped++}continue}
    const pick=re=>b.match(re)?.[1]||'',detail=plain(pick(/event-detail[^>]*>([\s\S]*?)<\/p>/i)),head=pick(/event-name[^>]*>([\s\S]*?)<\/h4>/i),several=files.size>1;
    const base=[detail,plain(several?head.replace(/<a\b[\s\S]*?<\/a>/gi,' '):head)].find(t=>!EMPTY_LABEL.test(t))||'';
    for(const [source,label] of files){listed++;if(seen.has(source))continue;seen.add(source);
      let title=several?[base,label.toLowerCase().startsWith(base.toLowerCase())&&base?label.slice(base.length).trim():label].filter(Boolean).join(' – '):base||label;if(title.length>400){skipped++;continue}
      const path=pdfPath(source).replace(/^.*?\/document\//i,'').replace(/\.pdf$/i,''),name=slug(path),type=docType(title,path.split('/').pop())||[0,'document','Department document'];
      if(title.length<4){title='';if(type[1]==='document')untitled++}
      const y=statedYear(title)||year,ref=type[2]+' '+y+'–'+String(y+1).slice(2);
      out.push({id:'doc-'+name.slice(0,100)+(/[^\x00-\x7f]/.test(path)||name.length>100||!name?'-'+revision({source}):''),grp:'d',kind:type[1],ref,dept:DEPTS[dept]||'Not stated',title:!title||title.toLowerCase()===type[2].toLowerCase()?ref+', '+(DEPTS[dept]||''):title,date:String(y),source,archive:url,origin:'portal'})}
  }
  // Better an error that is seen and tried again than a list stored wrongly or taken for empty.
  if(listed&&!out.length||untitled>2&&untitled>out.length/2)throw Error('Unexpected list layout: '+listed+' listed, '+out.length+' readable, '+untitled+' without a title');
  if(!listed&&html.length>200&&!/document\.php|dep_id|go-list/i.test(html))throw Error('Not the expected list page');
  return {records:out,listed,skipped};
}
// The portal also lists notifications and forms. A navigation year is not a document date.
function parseCirculars(html,url,dept){
  const page=html.replace(/<!--[\s\S]*?-->/g,'');
  const p=parseGoPage(page,dept,thisYear()),records=[],seen=new Set(),years=new Set();
  for(const r of p.records){
    if(!/\.pdf(?:$|[?#])/i.test(r.source)){p.skipped++;continue}
    records.push({...r,archive:url,kind:r.kind==='go'?'go':'circular'});
    seen.add(linkKey(r.source));
  }
  for(const m of page.matchAll(/<a\b[^>]*?\shref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)){
    const label=plain(m[2]);
    if(!/^(19|20)\d\d$/.test(label))continue;
    const href=allowedLink(unentity(m[1]),url);if(!href)continue;
    const u=new URL(href);
    if(u.origin===new URL(url).origin&&u.pathname==='/circular_and_notifications.php'&&
      u.searchParams.get('dep_id')===btoa(String(dept))&&u.searchParams.get('year')===btoa(label))years.add(+label);
  }
  // Match the department document icon and its own link, never the unrelated PDF in the header.
  for(const m of page.matchAll(/<img\b[^>]*\bsrc\s*=\s*["'][^"']*\/department_doc\.png["'][^>]*>\s*<a\b[^>]*?\shref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)){
    p.listed++;
    const source=allowedLink(unentity(m[1]),url),title=plain(m[2]),path=pdfPath(source);
    if(!/^\/(?:cms_migrated\/)?document\/circular\//i.test(path)||!officialLink(source)||!title){p.skipped++;continue}
    const key=linkKey(source);
    if(seen.has(key)){p.repeated++;continue}
    seen.add(key);
    records.push({id:'doc-circular-'+slug(docName(source)).slice(0,70)+'-'+revision({source:key}),
      grp:'d',kind:'circular',ref:'',date:'',title,dept:DEPTS[dept]||'Not stated',source,archive:url,origin:'portal'});
  }
  if(!p.listed&&!/No Data Found for current Year/i.test(page))throw Error('Unexpected circular list layout');
  return {...p,records,years:[...years]};
}
async function storeCirculars(env,p){
  const documents=p.records.filter(r=>r.grp==='d');
  const existing=await sameFiles(env,documents);
  const orders=new Set(existing.filter(r=>r.grp==='o').map(r=>linkKey(r.source)));
  const rows=p.records.filter(r=>r.grp!=='d'||!orders.has(linkKey(r.source)));
  const stats=await storeRecords(env,rows);
  return {stats,writes:stats.writes,listed:p.listed,stored:rows.length,
    note:{skipped:p.skipped,repeated:p.repeated,alreadyListed:p.records.length-rows.length,years:p.years}};
}
// The parts of the ordinary issues of one year, one issue at each step, newest first. The note keeps the place and, for each issue, its hash,
// the parts stored and the parts left out. A later pass ends after four unchanged issues, unless a page could not be read before.
async function readIssueParts(env,j){
  const old=j.note?JSON.parse(j.note):{},seen=old.seen||{},[day,n]=old.at||[j.year+'-12-31',1e12],recent=stillCurrent(j.year);
  const done=(at,same,bytes,more={})=>{const all=Object.values(seen),failed=all.some(x=>!x[0]),end=!at||same>=4&&!failed;
    return {bytes,listed:all.reduce((a,x)=>a+x[1]+x[2],0),stored:all.reduce((a,x)=>a+x[1],0),note:{seen,...(end?{}:{at,same})},due:end?(recent&&!failed?nextNight(20):later((failed?1:90)*DAY)):later(0),...more}};
  const issue=(await env.DB.prepare("SELECT n,issue,date,source FROM records WHERE grp='g' AND kind='ordinary' AND origin='gazette' AND date BETWEEN ?1 AND ?2 AND (date<?2 OR n<?3) ORDER BY date DESC,n DESC LIMIT 1").bind(j.year+'-01-01',day,n).first());
  if(!issue)return {...done(null,0,1000),...(Object.keys(seen).length?{}:{due:later(DAY)})}; // the list of issues comes first
  const at=[issue.date,issue.n],was=seen[issue.n];
  // A page that failed three times is passed over, so that it does not hold up the rest of its year.
  if(j.tries>=3){seen[issue.n]=['',was?.[1]||0,was?.[2]||0];return done(at,0,1000)}
  const html=await (await fetchSource(issue.source,15000)).text();
  const p=parseIssue(html,issue);
  if(p.conflict)throw Error('Gazette issue number or date differs from listing');
  // The parser consumes all tables. Checkpoint the parsed rows and counts together.
  const mark=issue.issue+'|'+issue.date+'|'+await digest(JSON.stringify(p));
  if(was?.[0]===mark)return done(at,(old.same||0)+1,html.length);
  if(!p.listed&&was?.[1])throw Error('Issue page came back empty; earlier records kept');
  const s=await storeRecords(env,p.records);seen[issue.n]=[mark,p.records.length,p.skipped];
  return done(at,0,html.length*3,{stats:s,writes:s.writes});
}
// Only this year and last year are read here. The parts of 2008 to 2026 came in through the import inbox (scripts/gazette-pages.mjs).
const partJobs=()=>{const now=new Date().toISOString();return [thisYear(),thisYear()-1].map(y=>['parts:'+y,'parts',null,null,y,3,now])};
