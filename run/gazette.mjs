// Temporary, never merged. Reads the official Gazette year pages and the page of every ordinary issue, one request at a time, and keeps
// the pages as they came (run/out/*.gz). Parsing happens later with the site's own parser.
import fs from 'node:fs';import {gzipSync} from 'node:zlib';import {execSync} from 'node:child_process';
const B='https://stationeryprinting.tn.gov.in/',UA='TamilNaduDataWatch/1.0 (public-interest records explorer)',b64=s=>encodeURIComponent(Buffer.from(String(s)).toString('base64'));
const out='run/out/',log=[],sleep=ms=>new Promise(r=>setTimeout(r,ms));fs.mkdirSync(out,{recursive:true});let refused=0;
async function get(u){for(let k=0;k<3;k++){const t=Date.now();let s=0,h='',e='';try{const r=await fetch(u,{headers:{'User-Agent':UA},signal:AbortSignal.timeout(30000)});s=r.status;h=await r.text()}catch(x){e=String(x.cause?.code||x.message).slice(0,100)}
  log.push([s,Date.now()-t,h.length,u,e].join('\t'));await sleep(Math.max(200,1000-(Date.now()-t)));
  if([401,403,429].includes(s)){if(++refused>=2){save('refused');process.exit(0)}return null}if(s===200)return h;if(s&&s<500)return null;await sleep(4000)}return null}
const save=m=>{fs.writeFileSync(out+'log.tsv',log.join('\n')+'\n');execSync('git add run/out && (git diff --cached --quiet || (git commit -qm "Gazette pages: '+m+'" && git push -q))',{stdio:'inherit'})};
const now=new Date().getFullYear(),years=Array.from({length:now-2007},(_,i)=>now-i),lists={};
for(const y of years)for(const [k,p] of [['ordinary','Gazette_Publications_2008.php'],['extra','extra_ordinary_lists.php']]){const h=await get(B+p+'?id='+b64(y));if(h){(lists[k]??={})[y]=h;fs.writeFileSync(out+k+'-'+y+'.html.gz',gzipSync(h,{level:9}))}}
save('year lists');
const wed=(a,b)=>{const o=[];for(let t=Date.parse(a)+DAY;t<Date.parse(b);t+=DAY)o.push(new Date(t).toISOString().slice(0,10));return o.sort((x,y)=>(new Date(y).getUTCDay()===3)-(new Date(x).getUTCDay()===3))},DAY=864e5;
for(const y of years){const h=(lists.ordinary?.[y]||''),ids=[...new Map([...h.matchAll(/gazette_list_details\.php\?id=([A-Za-z0-9+/%=]+)&(?:amp;)?date=([A-Za-z0-9+/%=]+)/g)].map(m=>{const d=x=>{x=decodeURIComponent(x);return /^\d+$|^\d{4}-/.test(x)?x:Buffer.from(x,'base64').toString()};return [d(m[1]),d(m[2])]}).filter(x=>/^\d+$/.test(x[0])&&/^\d{4}-\d\d-\d\d$/.test(x[1])).map(x=>[x.join('|'),x])).values()],pages=[];
  const url=(n,d)=>B+'gazette_list_details.php?id='+Buffer.from(n).toString('base64')+'&date='+Buffer.from(d).toString('base64');
  for(const [n,d] of ids){const p=await get(url(n,d));pages.push({n:+n,date:d,url:url(n,d),html:p})}
  // An issue number that the list leaves out: its page is asked for with the Wednesday between its neighbours only.
  const have=new Map(ids.map(x=>[+x[0],x[1]])),max=Math.max(0,...have.keys());
  for(let i=2;i<max;i++)if(!have.has(i)&&have.has(i-1)&&have.has(i+1)){const d=wed(have.get(i-1),have.get(i+1))[0];if(d)pages.push({n:i,date:d,url:url(String(i),d),html:await get(url(String(i),d)),unlisted:true})}
  fs.writeFileSync(out+'issues-'+y+'.jsonl.gz',gzipSync(pages.map(x=>JSON.stringify(x)).join('\n'),{level:9}));if(y===now||y===2018)save('issues to '+y)}
save('all issues');
