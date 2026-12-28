const TENDER_API='https://api.reclaim.city/tenders/v1';
const GAZETTE='https://stationeryprinting.tn.gov.in/extra_ordinary_lists.php?id=MjAyNg%3D%3D';
const ORDINARY='https://stationeryprinting.tn.gov.in/Gazette_Publications_2008.php?id=MjAyNg%3D%3D';
// The archive is one shared server: the same broad search has taken 2 s and 32 s. Hence the saved copies below.
const SEARCH_TIMEOUT=25000, SLOW_SEARCH=48000, RECENT_MONTHS=3, DETAIL_TIMEOUT=6000, MAX_LOOKUPS=40, SAVED_AWARDS=100, RECENT_DAYS=210, SEARCH_FRESH=3600000;
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const str=x=>String(x??'').trim();
function unentity(value){const v=str(value);return !v.includes('&')?v:v.replace(/&#(x[0-9a-f]+|[0-9]+);/gi,(_,n)=>{try{return String.fromCodePoint(n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):parseInt(n,10))}catch{return _}}).replace(/&(?:amp|quot|apos|lt|gt|nbsp);/g,x=>({'&amp;':'&','&quot;':'"','&apos;':"'",'&lt;':'<','&gt;':'>','&nbsp;':' '})[x])}
const allowedLink=(value,base)=>{try{const u=new URL(value,base);return u.protocol==='https:'&&/(^|\.)(tn|tnpcb)\.gov\.in$|(^|\.)reclaimchennai\.city$|(^|\.)reclaim\.city$/.test(u.hostname)?u.href:''}catch{return ''}};
async function fetchSource(url,timeout=12000){let r=await fetch(url,{headers:{'User-Agent':'TamilNaduDataWatch/1.0 (public-interest records explorer)','Accept':'application/json,text/html,*/*'},signal:AbortSignal.timeout(timeout),cf:{cacheTtl:300,cacheEverything:true}});if(!r.ok)throw Error('Source HTTP '+r.status);return r;}
async function readCache(env,name){try{let row=await env.DB.prepare('SELECT body,updated_at FROM source_cache WHERE name=?').bind(name).first();return row?{data:JSON.parse(row.body),updated:row.updated_at}:null;}catch{return null}}
async function writeCache(env,name,data){const at=new Date().toISOString();await env.DB.prepare('INSERT INTO source_cache(name,body,updated_at) VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET body=excluded.body,updated_at=excluded.updated_at').bind(name,JSON.stringify(data),at).run();return at;}
function isoDMY(s){const m=str(s).match(/(\d{2})[-\/.](\d{2})[-\/.](\d{4})/);return m?m[3]+'-'+m[2]+'-'+m[1]:null}
const yearUrl=(url,year)=>url.split('?')[0]+'?id='+encodeURIComponent(btoa(String(year)));
function todayIST(){return new Date(Date.now()+19800000).toISOString().slice(0,10)}
const daysAgo=n=>new Date(Date.now()+19800000-n*86400000).toISOString().slice(0,10);
