// The only door into the database for data collected outside the Worker (GitHub jobs, agents, collaborators). They put files under
// public/import/ and list them in index.json; the queue stores them in small steps within the daily allowance, through the same
// duplicate checks as everything else. Nobody else writes records.
const INBOX_STEP=250,INBOX_FIELDS={id:[1,160],grp:[1,1],kind:[2,20],ref:[1,300],dept:[1,200],title:[3,4000],date:[4,10],source:[12,600],archive:[1,600],origin:[2,30]};
// Problems of one record, or none. Used by the tests before a file can be merged and again before it is stored.
function inboxProblem(r){
  for(const [k,[a,b]] of Object.entries(INBOX_FIELDS))if(typeof r[k]!=='string'||r[k].length<a||r[k].length>b)return k;
  if(!Object.hasOwn(SOURCES,r.origin))return 'origin';if(!GROUPS[r.grp]?.includes(r.kind))return 'kind';if(!/^[a-z0-9][^\s<>"']*$/i.test(r.id))return 'id';
  if(!/^\d{4}(-\d{2}-\d{2})?$/.test(r.date)||r.date.length===10&&new Date(r.date+'T00:00:00Z').toJSON()?.slice(0,10)!==r.date||r.date.slice(0,10)>todayIST())return 'date';
  if(!onHost(r.source,SOURCES[r.origin].hosts||[])&&!officialLink(r.source))return 'source';if(r.amount!=null&&!(r.amount>0&&r.amount<1e14))return 'amount';if(/<[a-z!/]/i.test(r.title+r.ref+r.dept))return 'markup';return null}
// Amount and order key are always worked out here, by the same rules, whatever the file says.
const inboxRow=r=>{const a=cleanGO({title:r.title,summary:'',department:''});return {...r,title:a.title,amount:a.amount??null,amb:a.amountAmbiguous?1:null,go_key:r.grp==='o'?goKey(r.ref,r.date.slice(0,4)):r.kind==='part'?partKey(r.go_ref,r.date.slice(0,4)):r.go_ref?citedKey(r.go_ref,r.date.slice(0,4)):null}};
const readAsset=async(env,path)=>{const r=await env.ASSETS.fetch(new Request('https://assets.local'+path));return r.ok?r.text():null};
// The list of files: each new or changed file becomes one job with its own place in the queue.
async function readInbox(env,j){
  const text=await readAsset(env,'/import/index.json')||'[]',hash=await digest(text),due=later(3600000);if(hash===j.hash)return {bytes:1000,same:true,due};
  const files=JSON.parse(text),now=new Date().toISOString(),w=await addJobs(env,files.map(f=>['import:'+f.file+':'+f.hash,'import',f.file,f.source,null,f.prio??2,now]));
  return {bytes:2000,listed:files.length,stored:files.length,hash,writes:w,due}}
async function importFile(env,j){
  const old=j.note?JSON.parse(j.note):{},at=old.next||0,text=await readAsset(env,'/import/'+j.part);if(!text)throw Error('File not found');
  const all=JSON.parse(text),part=all.slice(at,at+INBOX_STEP),good=part.filter(r=>!inboxProblem(r)),s=await storeRecords(env,good.map(inboxRow)),next=at+part.length,sum=(k,n)=>(old[k]||0)+n;
  return {bytes:text.length,listed:all.length,stored:sum('kept',good.length),stats:s,writes:s.writes,note:{kept:sum('kept',good.length),refused:sum('refused',part.length-good.length),added:sum('added',s.added),same:sum('same',s.unchanged+s.duplicates),...(next<all.length?{next}:{})},due:next<all.length?later(0):'9999-01-01T00:00:00.000Z'}}
// Sources worth reading that do not answer from abroad: one polite request each from here, near Mumbai, and the start of the page is kept
// for whoever writes the collector. A refusal is recorded and respected.
const REACH={tcp:'https://tcp.tn.gov.in/gos',tcp2:'https://tcp.tn.gov.in/governmentorders',cmda:'https://cmdachennai.gov.in/GO.html',tnpsc:'https://www.tnpsc.gov.in/Tamil/candidate-gos.html',finance:'https://financedept.tn.gov.in/',budget:'https://tnbudget.tn.gov.in/',health:'https://tnhealth.tn.gov.in/',highways:'https://tnhighways.tn.gov.in/',wrd:'https://wrd.tn.gov.in/',twad:'https://twadboard.tn.gov.in/',ctd:'https://ctd.tn.gov.in/',hrce:'https://hrce.tn.gov.in/',spc:'https://spc.tn.gov.in/',tnsec:'https://tnsec.tn.gov.in/',tnerc:'https://www.tnerc.tn.gov.in/',
  portal_ta:'https://www.tn.gov.in/kyg_template_tn/godept_list.php',portal_docs:'https://www.tn.gov.in/document.php?dep_id=OQ==&year=MjAyMy0yMDI0&cate_name=YWxs',portal_press:'https://www.tn.gov.in/press_release.php'};
async function reach(env,j){
  if(!REACH[j.part])return {bytes:0,same:true,due:'9999-01-01T00:00:00.000Z'};
  const ask=async(url,ms)=>{const t=Date.now();try{const r=await fetch(url,{headers:{'User-Agent':AGENT},signal:AbortSignal.timeout(ms)}),text=(await r.text()).slice(0,300000);return {status:r.status,ms:Date.now()-t,type:r.headers.get('content-type'),url:r.url,text}}catch(e){return {status:0,ms:Date.now()-t,error:str(e.message).slice(0,120)}}};
  // The site's own rules come first: a site closed to robots is not read.
  const url=REACH[j.part],robots=await ask(new URL('/robots.txt',url).href,8000),closed=robots.status===200&&/user-agent:\s*\*[^]*?\n\s*disallow:\s*\/\s*(\n|$)/i.test(robots.text),page=closed?{status:0,error:'robots.txt closes this site'}:await ask(url,20000);
  await writeCache(env,'reach:'+j.part,{asked:url,...page,robots:robots?.status===200&&!/<html/i.test(robots.text)?robots.text.slice(0,3000):null});
  return {bytes:page.text?.length||1000,listed:page.status,stored:page.text?.length||0,writes:1,due:later(30*DAY)}}
