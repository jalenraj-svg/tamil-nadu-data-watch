// Collectors for third-party open data. They return ordinary records with "origin" set to the source's id in the register.
// Internet Archive: the parts of each ordinary Gazette issue, with their own subjects. The official list gives only one row for a whole issue.
const IA='https://archive.org/',IA_PAGE=50,IA_FIRST_YEAR=2009;
const iaPage=(year,start)=>IA+'advancedsearch.php?q='+encodeURIComponent('identifier:in.gazette.tamilnadu.* AND title:Ordinary AND date:['+year+'-01-01 TO '+year+'-12-31]')+'&fl[]=identifier&fl[]=date&fl[]=description&sort[]='+encodeURIComponent('identifier asc')+'&rows='+IA_PAGE+'&page='+(start/IA_PAGE+1)+'&output=json';
// The heading that is the same every week, such as "Statutory Notifications and Orders issued by Heads of Departments."
const IA_HEADING=/^(?:Notifications?|Statutory|General Statutory|Service Rules)\b.{0,200}?issued by (?:the )?(?:Secretariat Departments|Heads of Departments?|cost recoverable institutions of State and Central Governments|Quasi-Government bodies and Public Sector Undertakings)(?:,? etc)?\.?\s*/i;
// "official" holds the date of each issue number on the official list. Left out: appointments of named people (Part I), private notices
// such as name changes (Part VI, Section 4), parts whose subject says nothing beyond the heading, and issues dated differently on the official list.
function parseGazetteParts(docs,official=new Map()){
  const records=[],seen=new Set();let skipped=0,conflicts=0;
  for(const d of docs){
    const m=str(d.identifier).match(/^in\.gazette\.tamilnadu\.((\d{4})-\d\d-\d\d)\.Ordinary[_.](\d+)[_.](?:Part-)?([IVX]+)(?:[_-](?:Section-)?([\w.-]+))?$/i),text=plain(d.description);
    // Two layouts: "Notifications: … Subject: heading URL: Original Source" (older) and "Notifications: … Section: Section 1" (newer).
    const from=text.indexOf('Notifications: '),older=text.endsWith(' URL: Original Source'),end=older?text.lastIndexOf(' Subject: '):text.search(/ Section: Section \S+$/);
    const said=from<0||older&&end<from?'':text.slice(from+15,end<0?undefined:end),part=m?.[4].toUpperCase(),section=str(m?.[5]).replace(/\.$/,'');
    if(!m||str(d.date).slice(0,10)!==m[1]||+(text.match(/\bGazette Number: (\d+)/)?.[1])!==+m[3]||part==='I'||part==='VI'&&/^4/.test(section)){skipped++;continue}
    const [list,...refs]=said.replace(IA_HEADING,'').split(/\s-\s+(?=Notification No)/),subject=[...new Set(list.split(/\s+--\s+/).map(str).filter(Boolean))].join(' -- '),bare=subject.slice(0,400).replace(/GOVERNMENT EXAMINATIONS \/ EDUCATIONAL OFFICERS\s*[-–—]\s*Loss of Certificates\.?|\bNIL\b|Loss of Certificates\.?/gi,'').replace(/[^\p{L}]/gu,'');
    if(bare.length<12){skipped++;continue}
    const known=official.get(+m[3]);if(known&&known!==m[1]){conflicts++;continue}
    const id='gazette-part-'+slug([m[1],m[3],part,section].join('-'));if(seen.has(id)){skipped++;continue}seen.add(id);
    const cited=refs.join(' - '),short=subject.length>1200?subject.slice(0,1200).replace(/\s+\S*$/,'')+' …':subject,name='Part '+part+(section?' – Section '+section:'');
    const r=gazetteRow({id,edition:'ordinary',ref:'Ordinary Gazette '+m[3]+' · '+name,issueNumber:+m[3],department:'Stationery and Printing',title:'Ordinary Gazette issue '+m[3]+', '+name,summary:short,date:m[1],goReference:cited,source:IA+'details/'+d.identifier,archive:yearUrl(ORDINARY,m[2])});
    // A part holds many notices. An order number is taken only when it cannot belong to another one.
    if((cited.match(/G\.?\s*O\b/gi)||[]).length!==1)r.go_key=null;
    records.push({...r,origin:'archive-org'})}
  return {records,skipped,conflicts};
}
// One year, 50 parts at a time; the place is kept in the job's note. A later pass stops after the first page when that and the total are the same.
async function readGazetteParts(env,j){
  const old=j.note?JSON.parse(j.note):{},at=old.next||0,go=at?old:{},d=(await (await fetchSource(iaPage(j.year,at),25000)).json()).response;
  if(!Array.isArray(d?.docs)||!Number.isFinite(d.numFound))throw Error('Invalid archive response');
  const repeat=j.year>=thisYear()?later(7*DAY):later(90*DAY);
  const hash=at?j.hash:await digest(d.numFound+JSON.stringify(d.docs));if(!at&&hash===j.hash)return {bytes:150000,same:true,due:repeat};
  if(at<d.numFound&&!d.docs.some(x=>x.description))throw Error('No entries found; earlier records kept');
  const official=new Map((await env.DB.prepare("SELECT issue,date FROM records WHERE grp='g' AND kind='ordinary' AND origin='gazette' AND date BETWEEN ?1 AND ?2").bind(j.year+'-01-01',j.year+'-12-31').all()).results.map(r=>[r.issue,r.date]));
  if(!official.size)return {bytes:150000,listed:null,stored:null,note:null,due:later(DAY)}; // the official list comes first
  const p=parseGazetteParts(d.docs,official),s=await storeRecords(env,p.records),next=at+IA_PAGE,more=next<d.numFound,sum=k=>(go[k]||0)+p[k];
  return {bytes:300000,stats:s,writes:s.writes,listed:d.numFound,stored:(go.kept||0)+p.records.length,hash,note:{skipped:sum('skipped'),conflicts:sum('conflicts'),kept:(go.kept||0)+p.records.length,...(more?{next}:{})},due:more?later(0):repeat};
}
const EXTERNAL={'archive-org':readGazetteParts};
const externalJobs=()=>{const now=new Date().toISOString();return Array.from({length:thisYear()-IA_FIRST_YEAR+1},(_,i)=>thisYear()-i).map(y=>['external:archive-org:'+y,'external','archive-org',null,y,3,now])};
