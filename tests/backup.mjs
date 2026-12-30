// The private copy: every row arrives, a changed row keeps its earlier version, and the copy restores to the same data.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import vm from 'node:vm';
import {server,shared} from '../scripts/assemble.mjs';
const open=()=>{const s=new DatabaseSync(':memory:');return s},migrate=s=>{for(const f of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())s.exec(fs.readFileSync('drizzle/'+f,'utf8'))};
const d1=sql=>{const stmt=(q,args=[])=>({bind:(...a)=>stmt(q,a),async run(){const s=sql.prepare(q);if(/^\s*(SELECT|WITH)/i.test(q))return {results:s.all(...args),meta:{rows_written:0,changes:0}};const c=s.run(...args);return {results:[],meta:{rows_written:Number(c.changes),changes:Number(c.changes)}}},async all(){return {results:sql.prepare(q).all(...args)}},async first(){return sql.prepare(q).get(...args)??null}});return {prepare:q=>stmt(q),async batch(l){const out=[];for(const x of l)out.push(await x.run());return out}}};
const main=open(),copy=open(),back=open();migrate(main);migrate(back);
const add=main.prepare("INSERT INTO records(n,id,grp,kind,ref,dept,title,date,source,archive,origin,extra) VALUES(?,?,'o','go',?,'Finance','Title','2026-01-01','https://x.tn.gov.in/a.pdf','https://x.tn.gov.in/','portal',?)");
for(let i=1;i<=450;i++)add.run(i,'go-'+i,'No. '+i,i===7?'{"submitted":{"by":"x"}}':null);
main.exec("INSERT INTO aliases VALUES('a','go-1'),('b','go-2');INSERT INTO revisions VALUES('go-1','2026-01-02','{}')");
const c=vm.createContext({URL,URLSearchParams,TextEncoder,TextDecoder,Blob,btoa,atob,Response,Request,Headers,crypto,console});vm.runInContext('const PAGE="";'+shared()+server().replace(/export default/,'globalThis.w=')+';globalThis.J=JOBS',c);
const env={DB:d1(main),BACKUP:d1(copy)};let note=null,runs=0,due;
const round=async()=>{do{const r=await c.J.backup(env,{note});note=JSON.stringify(r.note);due=r.due;runs++;assert.ok(runs<40)}while(!JSON.parse(note).finished||JSON.parse(note).table)};
await round();const count=t=>copy.prepare('SELECT count(*) c FROM copy WHERE tbl=?').get(t).c;
assert.equal(count('records'),450);assert.equal(count('aliases'),2);assert.equal(count('revisions'),1);assert.ok(due>new Date().toISOString(),'once a day');
main.exec("UPDATE records SET title='Changed' WHERE n=3");runs=0;await round();assert.equal(JSON.parse(note).changed,1);assert.equal(copy.prepare('SELECT count(*) c FROM earlier').get().c,1);
// The restore as RESTORE.md describes it.
for(const t of ['records','aliases','revisions']){const rows=copy.prepare('SELECT body FROM copy WHERE tbl=?').all(t).map(x=>JSON.parse(x.body)),cols=Object.keys(rows[0]);back.prepare('INSERT INTO '+t+'('+cols+') SELECT '+cols.map(k=>"value->>'"+k+"'")+' FROM json_each(?)').run(JSON.stringify(rows))}
for(const t of ['records','aliases','revisions']){const all=s=>JSON.stringify(s.prepare('SELECT * FROM '+t+' ORDER BY 1,2').all());assert.equal(all(back),all(main),t)}
console.log('Backup and restore checks passed');
