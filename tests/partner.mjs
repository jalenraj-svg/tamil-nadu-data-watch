// The contributors' door: a valid code only, official sources only, no overwriting, no task given twice, and facts proved by the document.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import vm from 'node:vm';
import {spawnSync} from 'node:child_process';
import {server,shared} from '../scripts/assemble.mjs';
const sql=new DatabaseSync(':memory:');for(const f of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+f,'utf8'));
const stmt=(q,args=[])=>({bind:(...a)=>stmt(q,a),async run(){const s=sql.prepare(q),read=/^\s*(SELECT|WITH)/i.test(q);if(read)return {results:s.all(...args),meta:{rows_written:0,changes:0}};const c=s.run(...args).changes;return {results:[],meta:{rows_written:Number(c),changes:Number(c)}}},all(){return this.run()},async first(){return (await this.run()).results[0]??null}}),DB={prepare:q=>stmt(q),batch:async l=>{const o=[];for(const s of l)o.push(await s.run());return o}};
const c=vm.createContext({URL,URLSearchParams,TextEncoder,TextDecoder,Blob,btoa,atob,console,Response,Request,Headers,crypto,fetch:()=>{throw Error('no requests')}});vm.runInContext('const PAGE="";'+shared()+server().replace(/export default/,'globalThis.w=')+';globalThis.digest1=digest;globalThis.sites=PARTNER_SITES',c);
const env={DB,ASSETS:{fetch:async()=>new Response('',{status:404})}},code='test-code-that-is-long-enough';sql.prepare('INSERT INTO partners(code_hash,name) VALUES(?,?)').run(await c.digest1('partner|'+code),'Test');
const call=async(path,body,auth=code)=>{const r=await c.w.fetch(new Request('https://site.test/api/partner/'+path,{method:body?'POST':'GET',headers:auth?{authorization:'Bearer '+auth}:{},...(body?{body:typeof body==='string'?body:JSON.stringify(body)}:{})}),env,{});return {s:r.status,b:await r.json()}};
for(const a of ['','short','another-code-that-is-long-enough'])assert.equal((await call('status',null,a)).s,401);
const rec=(x={})=>({kind:'go',ref:'G.O.(Ms) No.12',department:'Finance',title:'Construction of a new bus stand at Karur at a cost of Rs.25 crore',date:'2026-10-05',source:'https://karur.nic.in/files/go12.pdf',page:'https://karur.nic.in/orders/',...x});
let r=await call('records',{records:[rec(),rec({source:'https://example.com/a.pdf',ref:'G.O. 2'}),rec({date:'2026-02-31'}),rec({date:'2999-01-01'}),rec({title:'Call 98765 43210 for the order of the bus stand'}),rec({kind:'tender'}),rec({ref:'Order'}),rec({title:'<b>x</b> order'}),rec({source:'javascript:alert(1)'}),rec({source:'https://karur.nic.in/'})]});
assert.equal(r.s,200);assert.equal(r.b.added,1);assert.deepEqual(r.b.refused.map(x=>x.index),[1,2,3,4,5,6,7,8,9]);
let row=sql.prepare("SELECT * FROM records").get();assert.equal(row.origin,'contributor');assert.equal(row.amount,250000000);assert.equal((await call('records',{records:[rec()]})).b.already_known,1);
// Shown as not verified, and an official listing of the same order takes over.
r=await c.w.fetch(new Request('https://site.test/api/record/'+encodeURIComponent(row.id)),env,{});assert.equal((await r.json()).verification.status,'pending');
// What a site already gave can be asked beforehand, for one official site at a time.
r=await call('known?host=www.karur.nic.in');assert.equal(r.b.count,1);assert.deepEqual(r.b.links,['karur.nic.in/files/go12.pdf']);assert.equal((await call('known?host=salem.nic.in')).b.count,0);for(const h of ['','%25','example.com','nic.in%27'])assert.equal((await call('known?host='+h)).s,400,h);
// Work: nobody gets the same task twice while it is reserved.
const a=(await call('work?kind=sites&limit=3')).b.tasks,b=(await call('work?kind=sites&limit=3')).b.tasks;assert.equal(a.length,3);assert.equal(b.length,3);assert.ok(!a.some(x=>b.some(y=>x.task===y.task)));{const left=(Date.parse(sql.prepare('SELECT until FROM partner_tasks').get().until)-Date.now())/3600000;assert.ok(left>11.9&&left<=12,'a site stays reserved for half a day')}assert.equal((await call('done',{task:a[0].task,note:'nothing public'})).b.ok,true);
for(const [k,[u]] of Object.entries(c.sites))assert.ok(/^https:\/\//.test(u),k);
r=await call('work?kind=facts&limit=5');assert.equal(r.b.tasks.length,1);assert.equal((await call('work?kind=facts&limit=5')).b.tasks.length,0);
{ // An order closed without facts is offered again after a day, three times in all.
  const task=r.b.tasks[0].task,ago=h=>new Date(Date.now()-h*3600000).toISOString(),offered=async()=>(await call('work?kind=facts&limit=5')).b.tasks.length;
  await call('done',{task,note:'skipped'});sql.prepare('UPDATE partner_tasks SET until=? WHERE task=?').run(ago(20),task);assert.equal(await offered(),0,'not on the same day');
  sql.prepare('UPDATE partner_tasks SET done_at=? WHERE task=?').run(ago(25),task);assert.equal(await offered(),1);
  sql.prepare('UPDATE partner_tasks SET done_at=?,until=?,tries=3 WHERE task=?').run(ago(25),ago(25),task);assert.equal(await offered(),0,'three times are enough');
}
// Facts: the text must be this document, and every fact must stand in it.
const text='ABSTRACT Construction of a new bus stand at Karur at a cost of Rs.25 crore - Administrative Sanction - Orders - Issued. Finance Department G.O.(Ms) No.12 Dated 05.10.2026. The bus stand will have 40 bays. The work must be finished within 18 months from the date of the order and only after the clearance of the Highways Department. The District Collector, Karur will carry out the work through the Corporation in the year 2026-27.',ta=x=>[x,'தமிழ் விவரம்'];
const plan={title:ta('New bus stand at Karur'),subtitle:ta('Sanction for a bus stand'),numbers:[{v:'₹25 crore',l:ta('Cost'),p:1,q:'at a cost of Rs.25 crore'},{v:'40',l:ta('Bays'),p:1,q:'will have 40 bays'}],tables:[],points:[{k:'condition',x:ta('Only after Highways clearance'),p:1,q:'only after the clearance of the Highways Department'}],status:ta('Administrative sanction issued')},send=x=>call('facts',{id:row.id,source:row.source,model:'Claude <x>',pages:[{page:1,method:'text',text}],plan,...x});
assert.equal((await send({source:'https://karur.nic.in/other.pdf'})).s,404);assert.equal((await send({pages:[{page:1,method:'text',text:'Another document about drinking water in Theni district with a long text. '.repeat(8)}]})).b.accepted,false);
assert.equal((await send({plan:{...plan,numbers:[{v:'₹52 crore',l:ta('Cost'),p:1,q:'at a cost of Rs.52 crore'}]}})).b.accepted,false);
r=await send({});assert.equal(r.b.accepted,true);assert.ok(r.b.held);const extra=()=>JSON.parse(sql.prepare('SELECT extra FROM records').get().extra),kept=extra().submitted;assert.equal(kept.by,'contributor: Claude x');assert.equal(kept.numbers.length,2);assert.equal(extra().story,undefined,'sent text is not proof');
const page=async()=>(await c.w.fetch(new Request('https://site.test/api/record/'+encodeURIComponent(row.id)),env,{})).json();assert.equal((await page()).story,undefined);
assert.equal((await call('work?kind=facts&limit=5')).b.tasks.length,0,'a held reading is not asked for again');
// A contributor reading stored earlier stays in the database but is not public until it has been checked.
const put=s=>sql.prepare("UPDATE records SET extra=json_set(extra,'$.story',json(?))").run(JSON.stringify(s));
put(kept);assert.equal((await page()).story,undefined);assert.equal(extra().story.numbers.length,2);
put({...kept,checked:{on:'2026-12-30'}});assert.equal((await page()).story.title[0],'New bus stand at Karur');
// Limits, broken bodies, other methods.
assert.equal((await call('records','{')).s,400);assert.equal((await call('records',{records:Array(201).fill(rec())})).s,400);assert.equal((await call('records','x'.repeat(950000))).s,413);assert.equal((await call('other',{})).s,404);
sql.exec('UPDATE partners SET sent=20000');assert.equal((await call('records',{records:[rec()]})).s,429);sql.exec('UPDATE partners SET active=0');assert.equal((await call('status')).s,401);
for(const f of ['tndw.py','run.py'])assert.ok(!/TNDW_CODE\s*=\s*['"][A-Za-z0-9]|tndw-[A-Za-z0-9_-]{20}/.test(fs.readFileSync('public/contribute/'+f,'utf8')),'no code in the public helper');
assert.equal(spawnSync('python3',['tests/contribute_run.py'],{stdio:'inherit'}).status,0,'the unattended reader');
console.log('Contributor checks passed');
