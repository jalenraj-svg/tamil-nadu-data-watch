// What a stranger could send: broken addresses, odd numbers, large bodies, other methods. Uses the built Worker with an empty database.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
const open=()=>{const s=new DatabaseSync(':memory:');for(const f of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())s.exec(fs.readFileSync('drizzle/'+f,'utf8'));return s};
const d1=sql=>{const stmt=(q,args=[])=>({bind:(...a)=>stmt(q,a),async run(){const s=sql.prepare(q),read=/^\s*(SELECT|WITH)/i.test(q);return {results:read?s.all(...args):(s.run(...args),[]),meta:{rows_written:read?0:1}}},all(){return this.run()},async first(){return (await this.run()).results[0]??null}});return {prepare:q=>stmt(q),batch:async l=>{const o=[];for(const s of l)o.push(await s.run());return o}}};
const sql=open(),env={DB:d1(sql),BACKUP:d1(open()),ASSETS:{fetch:async()=>new Response('',{status:404})}},site='https://site.test',asked=[];
let route=()=>new Response('',{status:404});const realFetch=globalThis.fetch,realError=console.error;globalThis.fetch=async u=>{asked.push(String(u?.url||u));return route(String(u?.url||u))};console.error=()=>{};
const worker=(await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync('worker/index.js','utf8')).toString('base64'))).default;
const get=(path,opts)=>worker.fetch(new Request(site+path,{redirect:'manual',...opts}),env,{waitUntil(){}});
sql.exec("INSERT INTO records(id,grp,kind,ref,dept,title,date,source,archive,origin) VALUES('r1','o','go','G.O. 1','Finance','<script>alert(1)</script></script><!-- \"quoted\"','2026-12-01','https://cms.tn.gov.in/a.pdf','a','portal')");
sql.exec("INSERT INTO tender_watch(tender_id,title,closing_at,first_closing_at) VALUES('T1','Road','2999-01-01T10:00:00','2999-01-01T10:00:00')");
// Pages: scripts only from this site, no framing, and nothing from a record can end the data block or run.
let r=await get('/record/r1'),html=await r.text();const csp=r.headers.get('content-security-policy');
assert.match(csp,/default-src 'none'/);assert.match(csp,/script-src 'self';/);assert.match(csp,/frame-ancestors 'none'/);assert.equal((await get('/')).headers.get('content-security-policy'),csp);
assert.ok(!html.includes('<script>alert'));assert.equal((html.match(/<\/script>/g)||[]).length,2);assert.equal(JSON.parse(html.match(/id="recordData">([^<]*)</)[1]).record.id,'r1');
// The policy fits the page only while it has no inline code. Data blocks are not code.
for(const f of ['src/index.html'])for(const m of fs.readFileSync(f,'utf8').matchAll(/<script\b[^>]*>([^<]*)/g))assert.equal(m[1],'','no inline script in '+f);assert.ok(!/<[^>]+\son[a-z]+\s*=/i.test(fs.readFileSync('src/index.html','utf8')),'no inline event handlers');
// Broken addresses and odd numbers are answered, never a server error, and no error text from inside is shown.
for(const p of ['/record/%','/api/record/%E0%A4%A','/card/%.svg','/api/priority/%.pdf','/record/tender/%','/api/tender/%'])assert.equal((await get(p)).status,400,p);
for(const q of ['limit=1.5','limit=-3','limit=1e999','offset=2.7','offset=x','days=1.5','days=-1',"q=%27%3BDROP TABLE jobs--","org=%27 OR 1%3D1--",'q='+'%25'.repeat(200),'mode=%27'])assert.equal((await get('/api/deadlines?'+q)).status,200,q);
assert.equal((await (await get("/api/deadlines?org=%27 OR 1%3D1--")).json()).count,0);assert.equal((await (await get("/api/deadlines?q=Road&limit=1.5")).json()).count,1);
for(const q of ["q=%22 OR *","q=a%27b(c)%22^{}","dept=%27 OR 1%3D1","from=x%27&to=%27","cursor=2026-12-01.1 OR 1","kind=go%27","gov=%27","after=-1.5&export=1"])assert.equal((await get('/api/records?'+q)).status,200,q);
{const p=env.DB.prepare;env.DB.prepare=()=>{throw Error('SECRET table name')};r=await get('/api/home');assert.equal(r.status,503);assert.equal(r.headers.get('cache-control'),'no-store');assert.ok(!(await r.text()).includes('SECRET'));env.DB.prepare=p}
// Old links lead to this site only. Writing methods are refused everywhere except the corrections form.
for(const x of ['//evil.example','https://evil.example','\\evil.example','/../x'])assert.ok((await get('/?record='+encodeURIComponent(x))).headers.get('location').startsWith(site+'/record/'));
for(const p of ['/','/api/home','/api/records','/record/r1','/queue','/nightly'])for(const method of ['POST','PUT','DELETE'])assert.equal((await get(p,{method,body:'x'})).status,405,method+' '+p);
// Not a proxy: tender numbers only, and only documents of the priority list on official sites.
asked.length=0;for(const p of ['/api/tender/..%2F..%2Fadmin','/api/tender/a%3Fb','/record/tender/a%2Fb','/card/tender/..%2Fx.svg','/api/priority/https%3A%2F%2Fevil.example.pdf'])assert.ok((await get(p)).status>=400,p);assert.deepEqual(asked,[]);
sql.exec("INSERT INTO records(id,grp,kind,ref,dept,title,date,source,archive,origin) VALUES('p1','o','go','Test','Finance','Test','2026-01-01','https://cms.tn.gov.in/a.pdf','a','portal')");
const list=x=>{sql.prepare("UPDATE records SET source=? WHERE id='p1'").run(x);return sql.prepare("INSERT INTO source_cache VALUES('priority',?,'x') ON CONFLICT(name) DO UPDATE SET body=excluded.body").run(JSON.stringify({results:[{id:'p1',source:x}]}))},pdf=()=>get('/api/priority/p1.pdf');
list('https://evil.example/a.pdf');assert.equal((await pdf()).status,404);assert.deepEqual(asked,[]);list('https://cms.tn.gov.in/a.pdf');
route=()=>new Response('<script>',{headers:{'content-type':'text/html'}});assert.equal((await pdf()).status,502);
route=()=>{const x=new Response('%PDF',{headers:{'content-type':'application/pdf'}});Object.defineProperty(x,'url',{value:'https://evil.example/a.pdf'});return x};assert.equal((await pdf()).status,502);
route=()=>new Response('%PDF',{headers:{'content-type':'application/pdf'}});r=await pdf();assert.equal(r.status,200);assert.equal(r.headers.get('x-content-type-options'),'nosniff');
// A link given by the tender archive is used only when it is an ordinary secure address.
route=()=>Response.json({tender_id:'T1',title:'Road',page_url:'javascript:alert(1)'});html=await (await get('/record/tender/T1')).text();assert.ok(!/href="javascript:/i.test(html));assert.match(html,/href="https:\/\/tntenders\.gov\.in\/"/);
// Corrections: same site only, small, well formed; the answer is never kept anywhere.
const send=(body,headers={origin:site})=>get('/api/corrections',{method:'POST',headers,body}),good=JSON.stringify({record:'G.O. 1',description:'The amount shown looks wrong here'});
assert.equal((await send(good,{})).status,403);assert.equal((await send(good,{origin:'https://evil.example'})).status,403);assert.equal((await send('x'.repeat(10001))).status,413);
let pulled=0;const endless=new ReadableStream({pull(c){pulled++;c.enqueue(new Uint8Array(4000))}});assert.equal((await get('/api/corrections',{method:'POST',headers:{origin:site},body:endless,duplex:'half'})).status,413);assert.ok(pulled<10,'an endless body is cut off');
for(const x of ['','null','5','"a"','{','[]','{"record":{},"description":[]}'])assert.equal((await send(x)).status,400,x);
r=await send(good);assert.equal(r.status,201);assert.equal(r.headers.get('cache-control'),'no-store');
{const one={origin:site,'cf-connecting-ip':'198.51.100.7'};for(let i=0;i<6;i++)assert.equal((await send(good,one)).status,201);assert.equal((await send(good,one)).status,429,'one address cannot use up the limit that everyone shares');}
for(let i=0;i<23;i++)await send(good);assert.equal((await send(good)).status,429);
// What may be kept: records and deadlines for some minutes; errors and missing pages not at all.
route=()=>new Response('',{status:500});for(const [p,c] of [['/api/records?group=orders','public, max-age=300'],['/api/record/r1','public, max-age=300'],['/api/deadlines','public, max-age=300'],['/api/record/none','no-store'],['/record/none','no-store'],['/api/tender/T1','no-store'],['/api/tenders?q=zzz','no-store']])assert.equal((await get(p)).headers.get('cache-control'),c,p);
globalThis.fetch=realFetch;console.error=realError;console.log('Security checks passed');
