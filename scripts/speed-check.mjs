// How fast the main pages answer: node scripts/speed-check.mjs [address] [rounds]
// Gentle on purpose: one request at a time, a pause between them, never more than 30 in all.
const site=(process.argv[2]||'http://localhost:8899').replace(/\/+$/,''),PAGES=['/','/api/home','/api/coverage','/api/priority','/api/records?group=orders','/api/records?q=water&groups=1','/api/deadlines','/app.js'],MOST=30;
if(!/^https?:\/\//.test(site)){console.error('Give a full address, for example https://example.org');process.exit(1)}
const rounds=Math.max(1,Math.min(Math.floor(MOST/PAGES.length),Math.floor(Number(process.argv[3]))||3)),times=Object.fromEntries(PAGES.map(p=>[p,{ms:[],kb:0,failed:0,edge:''}]));
for(let i=0;i<rounds;i++)for(const p of PAGES){const t=times[p],start=performance.now();
  try{const r=await fetch(site+p,{headers:{'user-agent':'TamilNaduDataWatch-speed-check'},signal:AbortSignal.timeout(30000)}),body=await r.arrayBuffer();if(!r.ok)throw Error(r.status);t.ms.push(performance.now()-start);t.kb=body.byteLength/1024;t.edge=r.headers.get('cf-cache-status')||''}catch(e){t.failed++}
  await new Promise(f=>setTimeout(f,500))}
const median=a=>{const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
console.log(site+', '+rounds+' rounds, '+rounds*PAGES.length+' requests\n'+'page'.padEnd(34)+'median ms'.padStart(10)+'slowest ms'.padStart(12)+'size KB'.padStart(9)+'  failed');
for(const [p,t] of Object.entries(times))console.log(p.padEnd(34)+(t.ms.length?Math.round(median(t.ms))+'':'-').padStart(10)+(t.ms.length?Math.round(Math.max(...t.ms))+'':'-').padStart(12)+t.kb.toFixed(0).padStart(9)+'  '+(t.failed||'')+(t.edge?'  '+t.edge:''));
if(Object.values(times).some(t=>t.failed))process.exitCode=1;
