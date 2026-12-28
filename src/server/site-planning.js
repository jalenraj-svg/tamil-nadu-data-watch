// Orders listed by the Town Planning directorate, the Chennai planning authority and the Public Service Commission. All three answer only
// from India, so the Worker reads them once a week. Formats as seen on 28 December 2026.
Object.assign(SOURCES,{
  tcp:{name:'Directorate of Town and Country Planning',nameTa:'நகர் ஊரமைப்பு இயக்ககம்',url:'https://tcp.tn.gov.in/gos',hosts:['tcp.tn.gov.in'],type:'official',licence:'Not recorded',access:'Public pages, read weekly',trust:3,status:'active',note:'Planning orders since 1974. The list does not name the department; it is given here only when the subject begins with it.'},
  cmda:{name:'Chennai Metropolitan Development Authority',nameTa:'சென்னைப் பெருநகர் வளர்ச்சிக் குழுமம்',url:'https://cmdachennai.gov.in/GO.html',hosts:['cmdachennai.gov.in'],type:'official',licence:'Not recorded',access:'Public page, read weekly',trust:3,status:'active',note:'A selection of planning orders since 1972, with date and department.'},
  tnpsc:{name:'Tamil Nadu Public Service Commission',nameTa:'தமிழ்நாடு அரசுப் பணியாளர் தேர்வாணையம்',url:'https://www.tnpsc.gov.in/Tamil/candidate-gos.html',hosts:['tnpsc.gov.in'],type:'official',licence:'Not recorded',access:'Public page',trust:3,status:'active',ownWords:true,note:'General rules on recruitment. The subjects are the Commission’s own short wording, not those of the orders.'}
});
// The directorate's older, unchanging page (https://tcp.tn.gov.in/governmentorders) was handed in once through the import inbox.
Object.assign(SITES,{tcp:SOURCES.tcp.url,cmda:SOURCES.cmda.url});
// Table rows without hidden (commented-out) parts. Links count only when they lead to the source itself, or to the State's document server.
const planRows=(html,url,hosts)=>html.replace(/<!--[\s\S]*?-->/g,'').split(/<tr\b[^>]*>/i).slice(1).map(row=>row.split(/<\/tr\s*>/i)[0].split(/<td\b[^>]*>/i).slice(1).map(c=>{let link='';const raw=c.match(/<a\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  if(raw)try{const u=new URL(unentity(raw[1]??raw[2]),url);if(u.hostname==='cms.tn.gov.in')u.protocol='https:';if(u.protocol==='https:'&&onHost(u.href,[...hosts,'cms.tn.gov.in'])&&/\.pdf$/i.test(u.pathname))link=u.href}catch{}return {text:plain(c),link}})).filter(c=>c.length);
const MONTHS=['january','february','march','april','may','june','july','august','september','october','november','december'];
// The only full date in a text, written 5.2.2019, 08-10-2026 or 6th July 1993. None when there are two different ones or it is no real day.
function statedDate(text){const all=[...str(text).matchAll(/(?<!\d)(\d{1,2})[.\/-](\d{1,2})[.\/-]((?:19|20)\d\d)(?!\d)/g)].map(m=>[m[3],+m[2],+m[1]]);for(const m of str(text).matchAll(/(?<!\d)(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+)\.?,?\s+((?:19|20)\d\d)(?!\d)/gi)){const n=MONTHS.indexOf(m[2].toLowerCase());if(n>=0)all.push([m[3],n+1,+m[1]])}
  const days=[...new Set(all.map(([y,m,d])=>y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0')))],d=days[0];return days.length===1&&new Date(d+'T00:00:00Z').toJSON()?.slice(0,10)===d&&d<=todayIST()?d:null}
// One order. Its address here is built from series, number and date, because the directorate's files have random names.
// A file name that states another date than the list makes the entry doubtful, and it is left out.
function planOrder(origin,archive,{ref,date,dept,title,source}){
  const key=date&&goKey(ref,date.slice(0,4)),named=/dated|dt/i.test(docName(source))?statedDate(docName(source)):null;
  if(!key||!source||title.length<12||named&&named!==date)return null;return listRow({id:'go-'+origin+'-'+key.replace(/-\d{4}$/,'')+'-'+date,ref,dept,title,date,source,origin},archive)}
function planList(rows,read){const out=[],seen=new Set();let skipped=0;for(const c of rows){const r=read(c);if(!r||seen.has(r.id)){skipped++;continue}seen.add(r.id);out.push(r)}return {records:out,listed:rows.length,skipped}}
// The reference without its date: "G.O Ms. No. 180 (08-10-2026)", "G.O.(Ms) No. 21, Dated: 5.2.2019".
const bareRef=t=>t.replace(/[\s,]*(?:\(\s*\d{1,2}[.\/-]\d{1,2}[.\/-]\d{4}\s*\)|(?:dated|dt)\b[\s\S]*)$/i,'').trim();
SITE_PARSERS.tcp=(html,url)=>planList(planRows(html,url,SOURCES.tcp.hosts).map(c=>/^\d*$/.test(c[0].text)?c.slice(1):c).filter(c=>c.length>=2),c=>
  planOrder('tcp',url,{ref:bareRef(c[0].text),date:statedDate(c[0].text),dept:/^(housing and )?urban development\b/i.test(c[1].text)?DEPTS[15]:'Not stated',title:c[1].text,source:c.find(x=>x.link)?.link}));
SITE_PARSERS.cmda=(html,url)=>planList(planRows(html,url,SOURCES.cmda.hosts).filter(c=>c.length>=5),c=>
  planOrder('cmda',url,{ref:c[1].text,date:statedDate(c[2].text),dept:canonDept(deptName(c[3].text.replace(/^Highways & /i,'Highways and ').replace(/^Finance \(.*\)$/i,'Finance'))),title:c[4].text,source:c[1].link}));
// Recruitment rules. Department names of that time are given as the portal files them today; an order of any other department, an order
// about one post holder and an entry without a file are left out.
const PSC_DEPTS=[[/P ?& ?AR|personnel and admin|HRM|மனித ?வள/i,22],[/backward classes/i,4],[/differently abled/i,35],[/youth welfare/i,34],[/social welfare/i,30],[/labour welfare/i,18],[/revenue|வருவாய்/i,26]];
// Not read yet (no entry in SITES): see "ownWords", which storeRecords has to know first.
SITE_PARSERS.tnpsc=(html,url)=>planList(planRows(html,url,SOURCES.tnpsc.hosts).filter(c=>c.length>=3),c=>{const m=c[1].text.match(/^((?:G\W{0,2}O|அரசாணை)\D*\d+)([\s\S]*)$/i),d=m&&PSC_DEPTS.find(x=>x[0].test(m[2]));
  return !d||/appointment as/i.test(c[2].text)?null:planOrder('tnpsc',url,{ref:m[1],date:statedDate(m[2]),dept:DEPTS[d[1]],title:c[2].text,source:c[1].link})});
