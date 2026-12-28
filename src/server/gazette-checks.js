// Comparisons of Extraordinary Gazette entries with their own PDFs, made by scripts/check-gazette.mjs. They are static files, one for each year,
// public/checks/gazette/YYYY.txt, looked up when a record is shown: nothing is written to the database and a visit costs no extra database read.
// One line: id|key|day|t or o (text layer or recognised scan)|facts|date in the document|number in the document, the last two only when they differ. Facts are number, date, amount, subject: o same, d differs, m not found, n none.
// A line without facts is a document that could not be read, with the reason.
const GAZETTE_FACTS=['ref','date','amount','subject'],FACT_WORDS={o:'ok',d:'differs',m:'missing',n:'none'},gazetteFiles={};
// The facts that were compared. A changed one makes the comparison void; a new spelling of the department does not.
const gazetteKey=r=>revision({ref:r.ref,title:r.title,published_at:r.date,value_inr:r.amount,status:r.goReference,source:r.source});
function gazetteCheck(text,r){
  const at=('\n'+text).indexOf('\n'+r.id+'|');if(at<0)return null;const [,rev,on,m,f,docDate,docRef]=text.slice(at,text.indexOf('\n',at)>>>0).split('|');
  return /^[odmn]{4}$/.test(f||'')?{s:'read',rev,on,m:m==='o'?'ocr':'text',f:Object.fromEntries(GAZETTE_FACTS.map((k,i)=>[k,FACT_WORDS[f[i]]])),...(docDate?{docDate}:{}),...(docRef?{docRef}:{})}:null}
// The files change only with a new version of the site, so each is read once and kept.
async function gazetteFile(env,name){if(gazetteFiles[name]!=null)return gazetteFiles[name];try{const r=await env.ASSETS.fetch(new Request('https://assets.local/checks/gazette/'+name));if(!r.ok&&r.status!==404)return '';return gazetteFiles[name]=r.ok?await r.text():''}catch{return ''}}
// Adds the comparison to records in the shape the site shows. Without a file they stay "on the official list".
async function withGazetteChecks(env,list){
  const mine=list.filter(r=>r.edition==='extraordinary'),files=Object.fromEntries(await Promise.all([...new Set(mine.map(r=>r.date.slice(0,4)))].map(async y=>[y,await gazetteFile(env,y+'.txt')])));
  for(const r of mine){const c=gazetteCheck(files[r.date.slice(0,4)],r);if(c)r.verification=withDocument(r.verification,{check:c},gazetteKey(r),r.ref,r.date)}
  return list}
// How many were verified, partly confirmed, different or unreadable; the rest waits.
async function gazetteTally(env,total){let t={};try{t=JSON.parse(await gazetteFile(env,'index.json')||'{}').total||{}}catch{}const known=Object.values(t).reduce((a,n)=>a+n,0);return {...t,waiting:Math.max(0,total-known)}}
