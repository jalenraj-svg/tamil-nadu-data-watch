// Deep search against SQLite through a small D1 stand-in: related words, spellings, Tamil, numbers, years, filters, limits.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
const sql=new DatabaseSync(':memory:');for(const f of ['0000_cache','0001_corrections','0002_records','0003_change_dates','0004_integrity','0005_tender_outcome'])sql.exec(fs.readFileSync('drizzle/'+f+'.sql','utf8'));
let reads=0;
const d1=()=>{const stmt=(q,args=[])=>({bind:(...a)=>stmt(q,a),async run(){reads++;return {results:sql.prepare(q).all(...args)}},async all(){reads++;return {results:sql.prepare(q).all(...args)}},async first(){return sql.prepare(q).get(...args)??null}});return {prepare:q=>stmt(q),batch:list=>Promise.all(list.map(s=>s.run()))}};
const env={DB:d1(),ASSETS:{fetch:async()=>new Response('',{status:404})}};
const worker=(await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync('worker/index.js','utf8')).toString('base64'))).default;
const get=async path=>{const r=await worker.fetch(new Request('https://site.test'+path),env,{waitUntil(){}});return {status:r.status,body:await r.json()}};
const add=(id,ref,title,date,dept='School Education')=>{const have=sql.prepare('PRAGMA table_info(records)').all(),row={id,grp:'o',kind:'go',ref,title,date,dept,source:'https://cms.tn.gov.in/'+id+'.pdf'};
  for(const c of have)if(c.notnull&&c.dflt_value==null&&!c.pk&&!(c.name in row))row[c.name]=c.type==='INTEGER'?0:'';
  const k=Object.keys(row);sql.prepare('INSERT INTO records('+k.join(',')+') VALUES('+k.map(()=>'?').join(',')+')').run(...k.map(x=>row[x]));
  sql.prepare('INSERT INTO records_fts(rowid,ref,dept,title,go_ref) SELECT n,ref,dept,title,go_ref FROM records WHERE id=?').run(id)};
add('a','G.O.(Ms) No.11','Construction of school buildings in Madurai','2026-02-01');
add('b','G.O.(Ms) No.12','Education department buildings sanctioned','2025-03-01','Public Works');
add('c','G.O.(Ms) No.13','Drinking water scheme for Salem town','2026-04-01','Municipal Administration');
add('d','G.O.(Ms) No.14','Fishermen welfare assistance','2024-05-01','Fisheries');
const ids=async path=>(await get(path)).body.results.map(r=>r.id+':'+r.match);
assert.deepEqual(await ids('/api/deep?q=school+buildings'),['a:exact','b:related'],'another name for the same thing is related, not exact');
assert.deepEqual(await ids('/api/deep?q=fishrmen+welfare'),['d:related'],'one wrong letter is forgiven');
assert.deepEqual(await ids('/api/deep?q=drinking+watr+salem'),['c:related'],'a letter missing from a short word');
assert.deepEqual(await ids('/api/deep?q='+encodeURIComponent('குடிநீர் சேலம்')),['c:exact'],'Tamil words find English subjects');
assert.deepEqual(await ids('/api/deep?q=school+buildings+spaceship'),['a:partial','b:partial'],'one word may be missing, and it says so');
assert.deepEqual(await ids('/api/deep?q=school+buildings+99'),[],'a number is never dropped');
assert.deepEqual(await ids('/api/deep?q=school+buildings+spaceship+2025'),['b:partial'],'a year stays a filter');
assert.deepEqual(await ids('/api/deep?q=school+buildings&from=2026-01-01'),['a:exact'],'chosen filters are respected');
assert.deepEqual(await ids('/api/deep?q=show+me+orders+about+fishermen'),['d:related'],'filler words are ignored');
assert.deepEqual(await ids('/api/deep?q=%22%29+OR+%2A'),[],'index syntax typed by a reader does nothing');
reads=0;await get('/api/deep?q=school+buildings+today');assert.ok(reads<=3,'at most three index queries');
reads=0;await get('/api/deep?q=school+buildings+today');assert.equal(reads,0,'a repeated search is answered from memory');
assert.equal((await get('/api/deep?q=school&words=1')).body.keywords,'school');
let busy=false;for(let i=0;i<50&&!busy;i++)busy=(await get('/api/deep?q=water+'+i)).status===429;assert.ok(busy,'new searches are limited');
console.log('deep search tests passed');
{ // Dates, grouped figures, short forms and Tamil in English letters in the ordinary search.
  add('s1','G.O.(Ms) No.464','Vaccine store at Tiruchirappalli','2026-12-08','Health and Family Welfare');add('s2','G.O.(Ms) No.70','Metro rail corridor at a cost of Rs.19,058 crore','2026-05-02','Planning');
  add('s3','G.O.(Ms) No.71','Drought relief to farmers','2025-05-02','Revenue');add('s4','G.O.(Ms) No.72','Drains in towns','2025-06-02','Municipal Administration and Water Supply');add('s5','G.O.(Ms) No.73','Waiving of crop loan dues','2024-06-02','Co-operation');
  const plain=async(q,more='')=>(await get('/api/records?q='+encodeURIComponent(q)+more)).body.results.map(r=>r.id);
  for(const [q,id] of [['G.O.Ms.No.464 dated 08.12.2026','s1'],['health 464 2026','s1'],['464 2026-12-08','s1'],['19058 crore','s2'],['cmrl','s2'],['varatchi nivaranam','s3'],['crop loan waiver','s5'],['payir kadan','s5'],['தடுப்பூசி','s1'],['மெட்ரோ','s2']])assert.deepEqual(await plain(q),[id],q);
  assert.ok((await plain('maws')).includes('s4'));
  assert.deepEqual(await plain('464 dated 09.12.2026'),[],'another date finds nothing');assert.deepEqual(await plain('464 31.31.2026'),[]);
  assert.deepEqual(await plain('health 464 2026','&from=2025-01-01&to=2025-12-31'),[],'chosen dates stay');
}
{const b=(await get('/api/deep?q=school+building+madurai&words=1')).body;assert.equal(b.district,'Madurai','the district goes to the tender archive as a filter');assert.equal(b.keywords,'school building')}
assert.equal((await worker.fetch(new Request('https://site.test/no-such-page'),env,{waitUntil(){}})).status,404,'an unknown address says so');
assert.equal((await worker.fetch(new Request('https://site.test/?view=gos'),env,{waitUntil(){}})).status,200);
console.log('page and district checks passed');
