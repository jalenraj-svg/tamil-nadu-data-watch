// Searchable records database, the collection queue that fills it, and the record pages built from it.
const GO_PORTAL='https://www.tn.gov.in/go.php',GO_DEPTS='https://www.tn.gov.in/godept_list.php';
// Other official lists: one page each, or one page for each department and financial year.
const SITES={tnpcb:'https://tnpcb.gov.in/tamil/publicGOs.php',dte:'https://dte.tn.gov.in/Govt_orders',acts:'https://www.tn.gov.in/act_ordinances.php',cma:'https://www.tnurbantree.tn.gov.in/government-orders/'};
const docsPage=(dept,fy)=>'https://www.tn.gov.in/document.php?dep_id='+btoa(String(dept))+'&year='+btoa(fy)+'&cate_name=YWxs',fyOf=y=>y+'-'+(y+1),DOCS_FIRST_YEAR=2014;
const DEPTS={1:'Social Justice',2:'Agriculture - Farmers Welfare',3:'Animal Husbandry, Dairying, Fisheries and Fishermen Welfare',4:'BC, MBC & Minorities Welfare',5:'Co-operation, Food and Consumer Protection',6:'Commercial Taxes and Registration',7:'Energy',8:'Environment, Climate Change and Forests',9:'Finance',10:'Handlooms, Handicrafts, Textiles and Khadi',11:'Health and Family Welfare',12:'Higher Education',13:'Highways and Minor Ports',14:'Home, Prohibition and Excise',15:'Housing and Urban Development',16:'Industries, Investment Promotion & Commerce',17:'Artificial Intelligence, Information Technology and Digital Services',18:'Labour Welfare and Skill Development',19:'Law',21:'Municipal Administration and Water Supply',22:'Human Resources Management',23:'Planning and Development',24:'Public',26:'Revenue and Disaster Management',27:'Rural Development and Panchayat Raj',28:'School Education',29:'Micro, Small and Medium Enterprises',30:'Social Welfare and Women Empowerment',31:'Tamil Development and Information',32:'Tourism, Culture and Special Initiatives',33:'Transport',34:'Youth Welfare and Sports Development',35:'Welfare of Differently Abled Persons',38:'Public (Elections)',41:'Special Programme Implementation',42:'Public Works',44:'Water Resources',45:'Natural Resources',46:'Hindu Religious and Charitable Endowments'};
const GAZETTE_FIRST_YEAR=2008,WATCH_PAGES=100,SOONEST_PAGES=20;
// The paid plan includes 50 million row writes a month; more would be charged. A million a day is at most 31 million, so nothing extra is ever billed.
// Back on the free plan (100,000 a day) this must be 85000 again, with DAY_STOP=97000 in queue.js.
const WRITE_BUDGET=1000000;
// 5 GB of storage are included. Backfill stops before that; daily updates continue.
const STORAGE_LIMIT=4e9;
const slug=s=>str(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const plain=s=>unentity(str(s).replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim();
const deptName=s=>str(s).replace(/\s+/g,' ').replace(/\s*,\s*/g,', ').replace(/\s+(Department|Dept\.?)\.?$/i,'').trim()||'Not stated';
// One name for the many ways the official lists write a department: capitals, addresses, section names, typing slips.
const DEPT_KEYS=new Map(Object.values(DEPTS).map(d=>[slug(d),d]));
const canonCache=new Map();
function canonDept(raw){let out=canonCache.get(raw);if(out)return out;let s=str(raw).replace(/lesislative/i,'Legislative').replace(/\s*,?\s*(Chepauk|Fort St\.? George|Secretariat)?\s*,?\s*Chennai\s*[-–—]*\s*[\d ]*\.?\s*$/i,'').replace(/\s+(Department|Dept\.?)\s*(\([^)]*\))?\.?$/i,'').replace(/[\s,.]+$/,'').trim();
  if(/legislative assembly/i.test(s))s='Tamil Nadu Legislative Assembly Secretariat';else if(/election commission of india/i.test(s))s='Election Commission of India';else if(/state election commission/i.test(s))s='Tamil Nadu State Election Commission';
  const known=DEPT_KEYS.get(slug(s));if(known)s=known;else if(s===s.toUpperCase())s=s.toLowerCase().replace(/(^|[\s(,.\/-])([a-z])/g,(_,a,b)=>a+b.toUpperCase()).replace(/ (And|Of|The|For|In)(?= )/g,x=>x.toLowerCase());
  out=s||str(raw);if(canonCache.size<3000)canonCache.set(raw,out);return out}
const docName=u=>{try{return decodeURIComponent(new URL(u).pathname.split('/').pop()).toLowerCase().replace(/\.pdf$/,'').trim()}catch{return ''}};
const goPage=(dept,year)=>GO_PORTAL+'?dep_id='+btoa(String(dept))+'&year='+btoa(String(year));
// "G.O.(Ms) No.164" of 2026 becomes ms-164-2026. Used only to suggest related records, together with the department.
const SERIES='(m[^a-z0-9]?s|r[^a-z0-9]?t|[1-4]?[^a-z0-9]?d|p)',GO_REF=new RegExp('^[^a-z0-9]*g[^a-z0-9]*[o0][^a-z0-9]*(?:n[o0][^a-z0-9]*)?'+SERIES+'?[^a-z0-9]*(?:n[o0]s?[^a-z0-9]*)?(\\d+)','i'),CITED=new RegExp('(?<![a-z])G[^a-z0-9]{0,2}[O0][^a-z0-9]{0,3}(?:No[^a-z0-9]{0,2})?'+SERIES+'[^a-z0-9]{0,4}(?:N[o0]s?)?[^a-z0-9]{0,3}(\\d+)','i');
// Tamil lists write G.O.(Ms) as அரசாணை (நிலை) or (நி), and G.O.(D) as (டி). Other Tamil series are left without a key.
const TAMIL_REF=/^அரசாணை[\s(]*(நிலை|நி|[1-4]?டி)[\s).]*எண்[\s.:]*(\d+)/;
const isOrder=ref=>/^(?:g\.?\s*[o0]|அரசாணை)/i.test(str(ref)),seriesKey=s=>s?s.toLowerCase().replace(/[^a-z0-9]/g,''):'x';
function goKey(ref,year){if(!year)return null;const t=str(ref).match(TAMIL_REF),m=t?[0,t[1].startsWith('நி')?'ms':t[1].replace('டி','d'),t[2]]:str(ref).match(GO_REF);return m?seriesKey(m[1])+'-'+Number(m[2])+'-'+year:null}
// The year is the latest one the citation gives that is not after the Gazette itself: a Thiruvalluvar year (2054 for 2023) is not a date.
function citedKey(text,fallbackYear){const m=str(text).match(CITED);if(!m)return null;const y=str(text).match(/\b(?:19|20)\d\d\b/g)?.filter(x=>x<=fallbackYear);return seriesKey(m[1])+'-'+Number(m[2])+'-'+(y?.at(-1)||fallbackYear)}
// One department and year on the official portal. Entries are blocks, not table rows.
function parseGoPage(html,dept,year){
  const archive=goPage(dept,year),blocks=html.split('row go-list').slice(1),out=[],seen=new Map();let skipped=0,repeated=0;
  for(const b of blocks.reverse()){ // oldest first, so an existing record keeps its address when a later entry reuses its file
    const date=isoDMY(b.match(/<b>\s*(\d{2}-\d{2}-\d{4})/)?.[1]),head=b.match(/event-name[^>]*>([\s\S]*?)<\/h4>/i)?.[1]||'',ref=plain(head),title=plain(b.match(/event-detail[^>]*>([\s\S]*?)<\/p>/i)?.[1]);
    const link=allowedLink(unentity(b.match(/href\s*=\s*['"]([^'"]+\.pdf[^'"]*)['"]/i)?.[1]),archive);
    if(!date||!/^(19|20)/.test(date)||new Date(date+'T00:00:00Z').toJSON()?.slice(0,10)!==date||date>todayIST()||!ref||!title){skipped++;continue}
    const alt=slug(ref)+'-'+date;let id='go-'+(slug(docName(link))||dept+'-'+alt);const prior=seen.get(id);
    if(prior){if(prior.has(alt)){repeated++;continue}prior.add(alt);id+='-'+alt}else seen.set(id,new Set([alt]));
    const a=cleanGO({title,summary:'',department:''}),letter=!isOrder(ref);
    out.push({id,alt,grp:'o',kind:letter?'letter':'go',ref,dept:DEPTS[dept]||deptName(dept),title,date,amount:a.amount??null,amb:a.amountAmbiguous?1:null,source:link||archive,archive,origin:'portal',go_key:goKey(ref,date.slice(0,4))});
  }
  const years=[...new Set([...html.matchAll(/year=([A-Za-z0-9+/]+={0,2})/g)].map(m=>{try{return atob(m[1])}catch{return ''}}).filter(y=>/^(19|20)\d\d$/.test(y)))].map(Number);
  return {records:out,listed:blocks.length,skipped,repeated,years};
}
const gazetteRow=r=>{const a=cleanGO({title:r.title,summary:'',department:''}),ord=r.edition==='ordinary';return {id:r.id,grp:'g',kind:r.edition,ref:r.ref,dept:deptName(unentity(r.department)),title:ord?r.title+(r.summary?' · '+unentity(r.summary):''):a.title,date:r.date,issue:r.issueNumber,amount:a.amount??null,amb:a.amountAmbiguous?1:null,source:r.source,archive:r.archive,origin:'gazette',go_ref:str(unentity(r.goReference)).slice(0,300)||null,go_key:citedKey(r.goReference,r.date.slice(0,4))}};
// Issue numbers absent from the official list, below its highest number.
function issueGaps(records){const have=new Set(records.map(r=>r.issue)),max=Math.max(0,...have),gaps=[];for(let i=1;i<=max;i++)if(!have.has(i))gaps.push(i);return {max,gaps}}
