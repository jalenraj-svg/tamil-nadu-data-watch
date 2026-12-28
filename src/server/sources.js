const thisYear=()=>Number(todayIST().slice(0,4));
const later=ms=>new Date(Date.now()+ms).toISOString();
const DAY=86400000;
// Next 00:01 IST, or some minutes later. Older years change rarely, so they are checked weekly or monthly.
function nextNight(minutes=0){const d=new Date();d.setUTCHours(18,31+minutes,0,0);if(d.getTime()<=Date.now())d.setTime(d.getTime()+DAY);return d.toISOString()}
const nextDue=year=>year>=thisYear()?nextNight():year===thisYear()-1?later(7*DAY):later(30*DAY);
async function addJobs(env,rows){return written(await env.DB.prepare("INSERT INTO jobs(name,kind,part,label,year,prio,due) SELECT value->>0,value->>1,value->>2,value->>3,value->>4,value->>5,value->>6 FROM json_each(?1) WHERE true ON CONFLICT(name) DO NOTHING").bind(JSON.stringify(rows)).run())}
// Creates every known job once. Safe to repeat each night; it also opens the new year on 1 January.
async function seedJobs(env){
  const y=thisYear(),now=new Date().toISOString(),rows=[['depts','depts',null,null,null,1,now],['dedupe','dedupe',null,null,null,0,now],['links','links',null,null,null,1,now]];
  for(const d of Object.keys(DEPTS))rows.push(['go:'+d+':'+y,'go',d,DEPTS[d],y,0,now]);
  for(let g=y;g>=GAZETTE_FIRST_YEAR;g--)for(const k of ['extraordinary','ordinary'])rows.push([k+':'+g,k,null,null,g,g===y?0:1,now]);
  for(let t=y;t>=TENDER_FIRST_YEAR;t--)rows.push(['tcount:'+t,'tcount',null,null,t,2,now]);
  // The 2,000 tenders closing soonest come first.
  for(let p=0;p<WATCH_PAGES;p++)rows.push(['watch:'+p,'watch',String(p),null,null,p<20?0:3,now]);
  for(const s of Object.keys(SITES))rows.push(['site:'+s,'site',s,null,null,1,now]);
  rows.push(['plan','plan',null,null,null,4,now]);
  const month=todayIST().slice(0,7);for(const m of [month,nextDay(month+'-01',-1).slice(0,7)])rows.push(['notes:'+m,'notes',m,null,null,0,now]);
  return addJobs(env,rows);
}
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
  acts(html,url){const out=[],seen=new Set();let year=null,listed=0,skipped=0;for(const m of html.matchAll(/<p class='Day'>\s*((?:19|20)\d{2})\s*<|<a[^>]*href\s*=\s*['"]([^'"]*act_notification[^'"]*\.pdf)['"][^>]*>([\s\S]*?)<\/a>/gi)){if(m[1]){year=m[1];continue}listed++;const source=allowedLink(unentity(m[2]),url),title=plain(m[3]);if(!year||!source||!title||seen.has(source)){skipped++;continue}seen.add(source);out.push({id:'act-'+slug(docName(source)),grp:'d',kind:'act',ref:'Act or notification, '+year,dept:'Not stated',title,date:year,source,archive:url,origin:'portal'})}return {records:out,listed,skipped}}
};
function parseDocs(html,url,dept,year){const out=[],seen=new Set();let listed=0;const blocks=html.split(/row go-list/).length>1?html.split(/row go-list/).slice(1):html.split(/(?=<a\b[^>]*href\s*=\s*['"][^'"]*\/document\/)/i).slice(1);
  for(const b of blocks){const href=b.match(/href\s*=\s*['"]([^'"]*\/document\/(?!GO\/)[^'"]*\.pdf)['"]/i)?.[1];if(!href)continue;listed++;const source=allowedLink(unentity(href),url),title=plain(b.match(/event-detail[^>]*>([\s\S]*?)<\/p>/i)?.[1])||plain(b.match(/event-name[^>]*>([\s\S]*?)<\/h4>/i)?.[1])||plain(b.match(/>([\s\S]*?)<\/a>/)?.[1]);if(!source||title.length<4||seen.has(source))continue;seen.add(source);
    const type=/citizen/i.test(title+href)?['charter','Citizen charter']:/budget/i.test(title+href)?['budget','Performance budget']:/policy|note/i.test(title+href)?['policy','Policy note']:['document','Department document'],fy=year+'–'+String(year+1).slice(2);
    out.push({id:'doc-'+dept+'-'+year+'-'+slug(docName(source)),grp:'d',kind:type[0],ref:type[1]+' '+fy,dept:DEPTS[dept]||'Not stated',title:title.toLowerCase()===type[1].toLowerCase()?type[1]+' '+fy+', '+(DEPTS[dept]||''):title,date:String(year),source,archive:url,origin:'portal'})}
  return {records:out,listed}}
