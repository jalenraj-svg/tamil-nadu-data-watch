// The import inbox: only complete, honest rows get in, each file is stored once in steps, and a repeat costs nothing. And claims: one winner.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {server,shared} from '../scripts/assemble.mjs';
import {DIR,INDEX,files,hashOf,tools} from '../scripts/inbox.mjs';
const t=tools(),row=(x={})=>({id:'go-dte-x1',grp:'o',kind:'go',ref:'G.O.(Ms) No.5',dept:'Not stated',title:'Sanction of Rs.5 crore for hostels',date:'2020-02-03',source:'https://dte.tn.gov.in/a/x1.pdf',archive:'https://dte.tn.gov.in/Govt_orders',origin:'dte',...x});
assert.equal(t.inboxProblem(row()),null);
for(const [k,x] of Object.entries({origin:{origin:'nobody'},kind:{kind:'party'},date:{date:'2020-02-31'},id:{id:'a b'},source:{source:'https://example.com/x.pdf'},markup:{title:'Sanction <b>x</b>'},title:{title:''}}))assert.equal(t.inboxProblem(row(x)),k,k);
assert.equal(t.inboxProblem(row({date:'2999-01-01'})),'date');assert.equal(t.inboxRow(row({amount:999})).amount,5e7,'the amount always comes from the subject');
// Every file in the inbox is complete, listed with its own hash, and no record is in two files.
const list=JSON.parse(fs.readFileSync(INDEX,'utf8')),seen=new Set();assert.deepEqual(list.map(x=>x.file).sort(),files().map(f=>f.split(path.sep).join('/')));
for(const f of list){const text=fs.readFileSync(path.join(DIR,f.file),'utf8'),rows=JSON.parse(text);assert.equal(hashOf(text),f.hash,f.file+': run "node scripts/inbox.mjs" again');assert.equal(rows.length,f.rows);assert.ok(text.length<5e6,f.file+' is too large');
  for(const r of rows){assert.equal(t.inboxProblem(r),null,f.file+' '+r.id);assert.equal(r.origin,f.source);const k=r.id+'|'+r.source;assert.ok(!seen.has(k),'twice: '+k);seen.add(k)}}
// Storing: in steps, once.
const db=new DatabaseSync(':memory:');for(const f of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(fs.readFileSync('drizzle/'+f,'utf8'));
const stmt=(q,a=[])=>({bind:(...x)=>stmt(q,x),async run(){const n=()=>db.prepare('SELECT total_changes() c').get().c,b=n(),read=/^\s*(SELECT|WITH)/i.test(q),s=db.prepare(q),results=read?s.all(...a):(s.run(...a),[]);return {results,meta:{rows_written:n()-b}}},all(){return this.run()},async first(){return (await this.run()).results[0]??null}});
const rows=Array.from({length:130},(_,i)=>row({id:'go-dte-n'+i,ref:'G.O.(Ms) No.'+(i+1),title:'Order about hostel building number '+i,source:'https://dte.tn.gov.in/a/n'+i+'.pdf'})).concat(row({id:'bad id'})),store={'/import/index.json':JSON.stringify([{file:'dte/a.json',hash:'h',source:'dte',rows:131}]),'/import/dte/a.json':JSON.stringify(rows)};
const env={DB:{prepare:q=>stmt(q),batch:async l=>{const o=[];for(const s of l)o.push(await s.run());return o}},ASSETS:{fetch:async r=>{const x=store[new URL(r.url).pathname];return new Response(x??'',{status:x?200:404})}}};
const c=vm.createContext({URL,URLSearchParams,Response,Request,TextEncoder,crypto,console,setTimeout,clearTimeout,AbortSignal,atob,btoa});vm.runInContext('const PAGE="";'+(shared()+server()).replace('INBOX_STEP=250','INBOX_STEP=60').replace(/export default/,'globalThis.worker=')+';globalThis.t={JOBS}',c);const J=c.t.JOBS,copy=x=>JSON.parse(JSON.stringify(x));
const first=copy(await J.inbox(env,{}));assert.equal(first.listed,1);assert.equal((await J.inbox(env,{hash:first.hash})).same,true);const job=db.prepare("SELECT * FROM jobs WHERE kind='import'").get();assert.equal(job.part,'dte/a.json');
let note=null,steps=0,r;do{r=copy(await J.import(env,{...job,note}));note=JSON.stringify(r.note);steps++}while(r.note.next);assert.equal(steps,3);assert.deepEqual([r.note.kept,r.note.refused,r.note.added],[130,1,130]);assert.ok(r.due>'9');
assert.equal(db.prepare('SELECT count(*) c FROM records').get().c,130);assert.equal(copy(await J.import(env,{...job})).writes,0,'the same rows again cost nothing');
// Claims, against a throwaway repository: of two workers only one gets the task, and it is free again after release.
const root=fs.mkdtempSync(path.join(os.tmpdir(),'claim-')),env2={...process.env,GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_NOSYSTEM:'1'};for(const k of Object.keys(env2))if(/^GIT_(DIR|WORK_TREE|INDEX_FILE)$/.test(k))delete env2[k];
const run=(dir,cmd,...a)=>execFileSync(cmd,a,{cwd:path.join(root,dir),env:env2,encoding:'utf8',stdio:['ignore','pipe','pipe']}),script=path.resolve('scripts/claim.mjs'),say=(dir,...a)=>{try{return run(dir,process.execPath,script,...a).trim()}catch(e){return e.stdout.trim()}};
try{run('.','git','init','-q','--bare','s.git');for(const w of ['a','b'])run('.','git','clone','-q','s.git',w);
  assert.equal(say('a','claim','gazette-2012','Alen'),'Claimed: gazette-2012');assert.match(say('b','claim','gazette-2012','Friend'),/^Taken: gazette-2012 claimed by Alen/);assert.equal(say('b','claim','gazette-2013','Friend'),'Claimed: gazette-2013');
  assert.equal(say('b','list').split('\n').length,2);assert.equal(say('a','release','gazette-2012'),'Released');assert.equal(say('b','claim','gazette-2012','Friend'),'Claimed: gazette-2012');
}finally{fs.rmSync(root,{recursive:true,force:true})}
console.log('Inbox and claim checks passed');

// A second import on the same day, or with the same explicit name, must preserve earlier chunks.
{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'batch-'));
  const cli=path.resolve('scripts/inbox.mjs');
  const batch=(from,n,...name)=>{
    const data=Array.from({length:n},(_,i)=>row({id:'go-dte-test-'+(from+i)}));
    fs.writeFileSync(path.join(tmp,'input.json'),JSON.stringify(data));
    return JSON.parse(execFileSync(process.execPath,[cli,'dte','input.json',...name],{cwd:tmp}));
  };
  try{
    assert.equal(batch(0,2).stored,2);
    assert.equal(batch(0,3).stored,1);
    assert.equal(batch(3,502,'same').stored,502);
    assert.equal(batch(504,502,'same').stored,501);
    assert.equal(batch(0,1006,'same').stored,0);
    const manifests=JSON.parse(fs.readFileSync(path.join(tmp,INDEX)));
    const union=manifests.flatMap(m=>{
      const data=fs.readFileSync(path.join(tmp,DIR,m.file),'utf8');
      assert.equal(hashOf(data),m.hash);assert.ok(m.rows<=500);
      return JSON.parse(data).map(r=>r.id);
    });
    assert.equal(union.length,1006);assert.equal(new Set(union).size,1006);
  }finally{fs.rmSync(tmp,{recursive:true,force:true})}
}
