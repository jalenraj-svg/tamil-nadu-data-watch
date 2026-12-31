// Collectors for third-party open data. They return ordinary records with "origin" set to the source's id in the register.
// Internet Archive: copies of the parts of each ordinary Gazette issue. The official pages give the same, see parseIssue in gazette.js.
const IA='https://archive.org/',IA_PAGE=50,IA_FIRST_YEAR=2009;
const iaPage=(year,start)=>IA+'advancedsearch.php?q='+encodeURIComponent('identifier:in.gazette.tamilnadu.* AND title:Ordinary AND date:['+year+'-01-01 TO '+year+'-12-31]')+'&fl[]=identifier&fl[]=date&fl[]=description&sort[]='+encodeURIComponent('identifier asc')+'&rows='+IA_PAGE+'&page='+(start/IA_PAGE+1)+'&output=json';
// "official" holds the date of each issue number on the official list; an issue dated differently there is left out.
function parseGazetteParts(docs,official=new Map()){
  const records=[],seen=new Set();let skipped=0,conflicts=0;
  for(const d of docs){
    const m=str(d.identifier).match(/^in\.gazette\.tamilnadu\.((\d{4})-\d\d-\d\d)\.Ordinary[_.](\d+)[_.](?:Part-)?([IVX]+)(?:[_-](?:Section-)?([\w.-]+))?$/i),text=plain(d.description);
    // Two layouts: "Notifications: … Subject: heading URL: Original Source" (older) and "Notifications: … Section: Section 1" (newer).
    const from=text.indexOf('Notifications: '),older=text.endsWith(' URL: Original Source'),end=older?text.lastIndexOf(' Subject: '):text.search(/ Section: Section \S+$/);
    const said=from<0||older&&end<from?'':text.slice(from+15,end<0?undefined:end),part=m?.[4].toUpperCase(),section=str(m?.[5]).replace(/\.$/,'');
    if(!m||str(d.date).slice(0,10)!==m[1]||+(text.match(/\bGazette Number: (\d+)/)?.[1])!==+m[3]){skipped++;continue}
    const known=official.get(+m[3]);if(known&&known!==m[1]){conflicts++;continue}
    const r=partRow({date:m[1],issue:+m[3],part,section,text:said,source:IA+'details/'+d.identifier,archive:yearUrl(ORDINARY,m[2])});
    if(!r||seen.has(r.id)){skipped++;continue}seen.add(r.id);records.push({...r,origin:'archive-org'})}
  return {records,skipped,conflicts};
}
// One year, 50 parts at a time; the place is kept in the job's note. A later pass stops after the first page when that and the total are the same.
async function readGazetteParts(env,j){
  const old=j.note?JSON.parse(j.note):{},at=old.next||0,go=at?old:{},d=(await (await fetchSource(iaPage(j.year,at),25000)).json()).response;
  if(!Array.isArray(d?.docs)||!Number.isFinite(d.numFound))throw Error('Invalid archive response');
  const repeat=stillCurrent(j.year)?later(7*DAY):later(90*DAY);
  const hash=at?j.hash:await digest(d.numFound+JSON.stringify(d.docs));if(!at&&hash===j.hash)return {bytes:150000,same:true,due:repeat};
  if(at<d.numFound&&!d.docs.some(x=>x.description))throw Error('No entries found; earlier records kept');
  const official=new Map((await env.DB.prepare("SELECT issue,date FROM records WHERE grp='g' AND kind='ordinary' AND origin='gazette' AND date BETWEEN ?1 AND ?2").bind(j.year+'-01-01',j.year+'-12-31').all()).results.map(r=>[r.issue,r.date]));
  if(!official.size)return {bytes:150000,listed:null,stored:null,note:null,due:later(DAY)}; // the official list comes first
  const p=parseGazetteParts(d.docs,official),s=await storeRecords(env,p.records),next=at+IA_PAGE,more=next<d.numFound,sum=k=>(go[k]||0)+p[k];
  return {bytes:300000,stats:s,writes:s.writes,listed:d.numFound,stored:(go.kept||0)+p.records.length,hash,note:{skipped:sum('skipped'),conflicts:sum('conflicts'),kept:(go.kept||0)+p.records.length,...(more?{next}:{})},due:more?later(0):repeat};
}
const EXTERNAL={'archive-org':readGazetteParts};
// Off: archive.org's terms (31 December 2014) give access "for scholarship and research purposes only", which does not clearly allow publishing here.
const ARCHIVE_ORG=null;
const externalJobs=()=>{const now=new Date().toISOString();return !ARCHIVE_ORG?[]:Array.from({length:thisYear()-IA_FIRST_YEAR+1},(_,i)=>thisYear()-i).map(y=>['external:archive-org:'+y,'external','archive-org',null,y,3,now])};
