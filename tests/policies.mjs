// Policy documents by year and department: the answer of the server and the governments named beside a year.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import {shared,server} from '../scripts/assemble.mjs';
const c=vm.createContext({URL,URLSearchParams,TextEncoder,TextDecoder,btoa,atob,console,Response,Request,Headers,crypto,AbortSignal,AbortController,setTimeout,clearTimeout});
vm.runInContext('const PAGE="";'+shared()+server().replace(/export default/,'globalThis.w='),c);
const sql=new DatabaseSync(':memory:');for(const f of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+f,'utf8'));
const stmt=(q,a=[])=>({bind:(...b)=>stmt(q,b),all:async()=>({results:sql.prepare(q).all(...a)}),first:async()=>sql.prepare(q).get(...a)??null}),env={DB:{prepare:q=>stmt(q),batch:l=>Promise.all(l.map(s=>s.all()))}};
const add=(id,kind,dept,date,same=null)=>sql.prepare("INSERT INTO records(id,grp,kind,ref,dept,title,date,source,archive,origin,same_as) VALUES(?,'d',?,'x',?,?,?,?,'a','portal',?)").run(id,kind,dept,'Policy Note '+id,date,'https://cms.tn.gov.in/'+id+'.pdf',same);
add('p1','policy','Finance','2026');add('p2','policy','Energy','2026');add('p3','policy','Energy','2026');add('p4','policy','Energy','2025');add('b1','budget','Finance','2026');add('p5','policy','Finance','2026','p1');
const get=async q=>JSON.parse(await (await c.w.fetch(new Request('https://site.test/api/policies'+q),env,{waitUntil(){}})).text());
let d=await get('');assert.deepEqual(d.years,[{year:2026,count:3,departments:2},{year:2025,count:1,departments:1}],'budgets and linked copies are not counted');assert.deepEqual(d.results,[]);
d=await get('?year=2026');assert.deepEqual(d.results.map(r=>r.id).sort(),['p1','p2','p3']);assert.equal(d.results[0].source.startsWith('https://cms.tn.gov.in/'),true);
assert.deepEqual((await get("?year=2026' OR 1")).results,[]);assert.deepEqual((await get('?year=1999')).results,[]);
// The page: a year with a change names both governments; departments stand in alphabetical order, policy notes before other documents.
const u=vm.createContext({});vm.runInContext(shared()+";let lang='en';const tr=(a,b)=>lang==='ta'?b:a,deptLabel=d=>d;"+fs.readFileSync('src/ui/policies.js','utf8')+';globalThis.t={officesInYear,policyDepartments,budgetYear}',u);const t=u.t,who=y=>t.officesInYear(y).map(x=>x.party).join();
assert.equal(who(2026),'dmk,tvk');assert.equal(who(2021),'aiadmk,dmk');assert.equal(who(2025),'dmk');assert.equal(who(2020),'aiadmk');assert.equal(who(2010),'dmk');assert.equal(t.budgetYear(2026),'2026–27');
const g=JSON.parse(JSON.stringify(t.policyDepartments([{department:'Water',title:'Policy Note A'},{department:'Energy',title:'Solar Policy'},{department:'Energy',title:'Policy Note B'}])));assert.deepEqual(g.map(x=>[x[0],x[1].map(r=>r.title)]),[['Energy',['Policy Note B','Solar Policy']],['Water',['Policy Note A']]]);
// Every department picture is a small local file with a description in both languages.
const art=vm.runInContext('DEPT_ART',u);assert.equal(Object.keys(art).length,39);
for(const [name,[file,en,ta]] of Object.entries(art)){const size=fs.statSync('public/departments/'+file+'.webp').size;assert.ok(size<200_000,file+' is '+size+' bytes');assert.ok(en&&/[\u0B80-\u0BFF]/.test(ta),name)}
// Phones load a smaller copy of each department picture and district cover.
for(const d of ['departments','district-covers'])for(const n of fs.readdirSync('public/'+d).filter(n=>n.endsWith('.webp'))){const s='public/'+d+'/small/'+n;assert.ok(fs.existsSync(s),s+' is missing');assert.ok(fs.statSync(s).size<fs.statSync('public/'+d+'/'+n).size,s+' is not smaller')}
assert.equal(fs.readdirSync('public/departments').filter(n=>n.endsWith('.webp')).length,39);
// Every district has its own name board, a small local file.
const names=vm.runInContext('DISTRICTS.map(d=>placeSlug(d[0]))',u);assert.equal(names.length,38);
for(const n of names)assert.ok(fs.statSync('public/district-boards/'+n+'.webp').size<100_000,n);assert.equal(fs.readdirSync('public/district-boards').length,38);
// Every district with a cover has its picture, and every picture is listed.
const covers=fs.readFileSync('src/ui/district.js','utf8').match(/const COVERS=new Set\(\[(.*?)\]\)/)[1].split(',').map(x=>x.slice(1,-1));
assert.deepEqual(fs.readdirSync('public/district-covers').filter(n=>n.endsWith('.webp')).sort(),covers.map(n=>n+'.webp').sort());for(const n of covers){assert.ok(names.includes(n),n);assert.ok(fs.statSync('public/district-covers/'+n+'.webp').size<250_000,n)}
console.log('Policy document checks passed');
// A department's documents and livestock subjects never borrow the paddy-field picture.
const pick=r=>vm.runInContext('cardIllustration({topics:{agriculture:{path:"/images/topics/agriculture.webp"}}},'+JSON.stringify(r)+')?.path',u),husbandry='Animal Husbandry, Dairying, Fisheries and Fishermen Welfare';
assert.equal(pick({id:'a',documentRecord:true,recordType:'policy',department:husbandry,title:'Policy Note of Animal Husbandry Department - 2026-2027'}),'/departments/animal-husbandry-fisheries.webp');
assert.equal(pick({id:'b',documentRecord:true,recordType:'policy',department:'Law',title:'Policy Note of Law Department'}),'/departments/law.webp');
assert.equal(pick({id:'c',ref:'x',department:husbandry,title:'Dairy development - sanction of funds'}),'/departments/animal-husbandry-fisheries.webp');
assert.equal(pick({id:'d',ref:'x',department:'Agriculture - Farmers Welfare',title:'Crop cultivation assistance to farmers'}),'/images/topics/agriculture.webp');
console.log('Department picture checks passed');
