const TENDER_API='https://api.reclaim.city/tenders/v1';
const GAZETTE='https://stationeryprinting.tn.gov.in/extra_ordinary_lists.php?id=MjAyNg%3D%3D';
const ORDINARY='https://stationeryprinting.tn.gov.in/Gazette_Publications_2008.php?id=MjAyNg%3D%3D';
// The archive is one shared server: the same broad search has taken 2 s and 32 s. Hence the saved copies below.
const SEARCH_TIMEOUT=25000, SLOW_SEARCH=48000, RECENT_MONTHS=3, DETAIL_TIMEOUT=6000, MAX_LOOKUPS=40, SAVED_AWARDS=100, RECENT_DAYS=210, SEARCH_FRESH=3600000;
// Answers are kept by the reader's browser only when a number of seconds is given. Errors, partial answers and anything about corrections never are.
const jsonHeaders=seconds=>({'content-type':'application/json; charset=utf-8','cache-control':seconds?'public, max-age='+seconds:'no-store','x-content-type-options':'nosniff'});
const json=(body,status=200,seconds=0)=>new Response(JSON.stringify(body),{status,headers:jsonHeaders(status===200?seconds:0)});
// The site's own files only. Styles may be inline (bar widths, drawings); scripts may not, so text from a record can never run as one.
const PAGE_HEADERS={'content-type':'text/html; charset=utf-8','x-content-type-options':'nosniff','strict-transport-security':'max-age=31536000','referrer-policy':'strict-origin-when-cross-origin','content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; font-src 'self'; manifest-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",'permissions-policy':'camera=(), geolocation=(), microphone=(), payment=()'};
class BadRequest extends Error{}
// An address that is not valid percent-encoding is the visitor's mistake, not a failure of the site.
const decodePath=s=>{try{return decodeURIComponent(s)}catch{throw new BadRequest('Invalid address')}};
// A number from an address: whole and within limits, or the usual value.
const whole=(v,min,max,usual)=>{const n=Math.floor(Number(v));return v!=null&&v!==''&&Number.isFinite(n)?Math.max(min,Math.min(max,n)):usual};
const str=x=>String(x??'').trim();
function unentity(value){const v=str(value);return !v.includes('&')?v:v.replace(/&#(x[0-9a-f]+|[0-9]+);/gi,(_,n)=>{try{return String.fromCodePoint(n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):parseInt(n,10))}catch{return _}}).replace(/&(?:amp|quot|apos|lt|gt|nbsp);/g,x=>({'&amp;':'&','&quot;':'"','&apos;':"'",'&lt;':'<','&gt;':'>','&nbsp;':' '})[x])}
const allowedLink=(value,base)=>{try{const u=new URL(value,base);return u.protocol==='https:'&&/(^|\.)(tn|tnpcb)\.gov\.in$|(^|\.)reclaimchennai\.city$|(^|\.)reclaim\.city$/.test(u.hostname)?u.href:''}catch{return ''}};
async function fetchSource(url,timeout=12000){let r=await fetch(url,{headers:{'User-Agent':'TamilNaduDataWatch/1.0 ('+(url.startsWith(TENDER_API)?'+https://tamil-nadu-data-watch.tndatawatch.workers.dev':'public-interest records explorer')+')','Accept':'application/json,text/html,*/*'},signal:AbortSignal.timeout(timeout),cf:{cacheTtl:300,cacheEverything:true}});if(!r.ok)throw Error('Source HTTP '+r.status);return r;}
async function readCache(env,name){try{let row=await env.DB.prepare('SELECT body,updated_at FROM source_cache WHERE name=?').bind(name).first();return row?{data:JSON.parse(row.body),updated:row.updated_at}:null;}catch{return null}}
// With keep, a saved answer that would be identical is left alone.
async function writeCache(env,name,data,keep=false){const at=new Date().toISOString();await env.DB.prepare('INSERT INTO source_cache(name,body,updated_at) VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET body=excluded.body,updated_at=excluded.updated_at'+(keep?' WHERE source_cache.body<>excluded.body':'')).bind(name,JSON.stringify(data),at).run();return at;}
function isoDMY(s){const m=str(s).match(/(\d{2})[-\/.](\d{2})[-\/.](\d{4})/);return m?m[3]+'-'+m[2]+'-'+m[1]:null}
const yearUrl=(url,year)=>url.split('?')[0]+'?id='+encodeURIComponent(btoa(String(year)));
function todayIST(){return new Date(Date.now()+19800000).toISOString().slice(0,10)}
const daysAgo=n=>new Date(Date.now()+19800000-n*86400000).toISOString().slice(0,10);
