// The editorial queue: only what needs a model or a person, each task small and complete, and none twice.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {server,shared} from '../scripts/assemble.mjs';
const w=await import('data:text/javascript;base64,'+Buffer.from('const PAGE="";\n'+shared()+server()+'\nexport {JOBS,shape,SCENES_TO_DRAW};').toString('base64'));
const db=new DatabaseSync(':memory:');for(const f of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(fs.readFileSync('drizzle/'+f,'utf8'));
const stmt=(q,a=[])=>({bind:(...x)=>stmt(q,x),async run(){const s=db.prepare(q);if(/^\s*(SELECT|WITH)/i.test(q))return {results:s.all(...a),meta:{rows_written:0}};return {results:[],meta:{rows_written:Number(s.run(...a).changes)}}},all(){return this.run()},async first(){return (await this.run()).results[0]??null}});
const day=n=>new Date(Date.now()+19800000+n*86400000).toISOString().slice(0,10),read=[],images={scenes:{},records:{}};
const env={DB:{prepare:q=>stmt(q),batch:async l=>{const o=[];for(const s of l)o.push(await s.run());return o}},ASSETS:{fetch:async r=>{const p=new URL(r.url).pathname;return p==='/read/index.json'?Response.json(read):p==='/images/index.json'?Response.json(images):new Response('',{status:404})}}};
const add=(id,extra,more={})=>{db.prepare('INSERT INTO records(id,grp,kind,ref,dept,title,date,source,archive,origin,amount,extra,added_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id,'o','go',more.ref||'G.O.(Ms) No.'+(read.length+1),'Health and Family Welfare',more.title||'Construction of a new hospital building at Salem – Sanctioned',more.date||day(-5),'https://cms.tn.gov.in/'+id+'.pdf','a','portal',more.amount??null,JSON.stringify(extra),'x');read.push({id,file:id+'.json',hash:'h'+id})};
const list=async()=>{await w.JOBS.editorial(env,{});return JSON.parse(db.prepare("SELECT body b FROM source_cache WHERE name='editorial'").get().b)},of=n=>({...db.prepare('SELECT * FROM records WHERE id=?').get(n)});
const none={story:{none:'nothing could be proved'}};
add('a',none,{amount:5e7});add('done',{story:{title:['x','y']}});add('short',{story:{none:'too little text'}});add('old',none,{date:'2015-01-01'});add('staff',none,{title:'Transfers and postings of officers – Orders'});add('named',none,{title:'Retirement of Thiru. K. Raman – Orders'});
add('differs',{story:{title:['x','y']},check:{s:'conflict',f:{amount:'differs',date:'same'}}});
let d=await list();assert.deepEqual(d.texts.tasks.map(t=>t.id).sort(),['a','differs'],'done, too short, old, staff and named-person records never reach a model');
const a=d.texts.tasks.find(t=>t.id==='a');assert.deepEqual([a.action,a.level,a.text,a.hash,a.verified.amount_inr],['summarise','economical','/read/a.json',w.shape(of('a'),false,false).rev,5e7]);assert.ok(JSON.stringify(a).length<1200,'small enough to send as it is');
assert.deepEqual([d.texts.tasks.find(t=>t.id==='differs').level,d.texts.tasks.find(t=>t.id==='differs').why.differs],['strong',['amount']]);
db.prepare("UPDATE records SET extra=json_set(extra,'$.review',json(?)) WHERE id='a'").run(JSON.stringify({rev:a.hash,data:{short:'x'}}));assert.ok(!(await list()).texts.tasks.some(t=>t.id==='a'),'a reviewed text leaves the list');
db.exec("UPDATE records SET title='Construction of a larger hospital building at Salem – Sanctioned' WHERE id='a'");assert.ok((await list()).texts.tasks.some(t=>t.id==='a'),'and comes back only when the record itself changes');
// Pictures: the approved proposals that have no file yet, then important records for which no shared picture fits.
assert.equal(d.pictures.scenes.waiting,w.SCENES_TO_DRAW.length);assert.equal(d.pictures.scenes.tasks.length,10);for(const s of w.SCENES_TO_DRAW){assert.ok(s.draw&&s.alt_en&&s.alt_ta,s.id);images.scenes[s.id]={path:'x'}}
const P=(id,title)=>({id,ref:'G.O. 1',date:day(-3),source:'https://x',title,department:'Public',score:3});
db.prepare("INSERT INTO source_cache VALUES('priority',?,'x')").run(JSON.stringify({results:[P('p1','New bridge over the river'),P('p2','Vetri scheme for the whole State'),P('p3','Transfers and postings')]}));
d=await list();assert.equal(d.pictures.scenes.waiting,0,'maintenance only once all are drawn');assert.deepEqual(d.pictures.records.tasks.map(t=>t.id),['p2'],'a shared picture serves the bridge; staff orders get none');
images.records.p2={rev:d.pictures.records.tasks[0].hash};assert.equal((await list()).pictures.records.waiting,0);
// Faults: only what did not put itself right within a day.
assert.deepEqual((await list()).attention,[]);db.prepare("INSERT INTO jobs(name,kind,due,tries,error,done_at) VALUES('go:1:2026','go','x',5,'down',?),('go:2:2026','go','x',5,'down',?)").run('2026-01-01T00:00:00.000Z',new Date().toISOString());
db.prepare("INSERT INTO source_cache VALUES('health',?,'x')").run(JSON.stringify({backup:{ok:false},corrections:{unresolved:2}}));d=await list();assert.deepEqual(d.attention.map(x=>x.what),['lists_failing','backup','corrections']);assert.equal(d.attention[0].count,1);
console.log('Editorial queue checks passed');
