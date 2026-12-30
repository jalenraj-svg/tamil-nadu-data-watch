// Search and filters: ranking, districts, sectors, kinds, governments and paging, with the real SQL in SQLite.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import {server,shared,ui} from '../scripts/assemble.mjs';
const db=new DatabaseSync(':memory:');for(const f of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(fs.readFileSync('drizzle/'+f,'utf8'));
const stmt=(q,a=[])=>({bind:(...x)=>stmt(q,x),async all(){return {results:db.prepare(q).all(...a)}},async run(){return this.all()},async first(){return (await this.all()).results[0]??null}});
const env={DB:{prepare:q=>stmt(q),batch:l=>Promise.all(l.map(s=>s.all()))}};
const c=vm.createContext({URL,URLSearchParams,Response,Request,TextEncoder,crypto,console,setTimeout,clearTimeout,AbortSignal,atob,btoa});
vm.runInContext('const PAGE="";'+(shared()+server()).replace(/export default/,'globalThis.worker=')+';globalThis.t={searchRecords,safeTenderParams,fallbackTenders,DISTRICTS,SECTORS,TOPICS,findDistrict}',c);const t=c.t;
let n=0;const add=(title,x={})=>{const r={id:'r'+ ++n,grp:'o',kind:'go',ref:'G.O.(Ms) No.'+(900+n),dept:'Finance',date:'2025-01-'+String(n%28+1).padStart(2,'0'),...x};db.prepare('INSERT INTO records(id,grp,kind,ref,dept,title,date,source,archive,origin) VALUES(?,?,?,?,?,?,?,?,?,?)').run(r.id,r.grp,r.kind,r.ref,r.dept,title,r.date,'https://x.tn.gov.in/a.pdf','a','portal');return r.id};
const search=async q=>JSON.parse(JSON.stringify(await t.searchRecords(env,new URLSearchParams(q)))),ids=async q=>(await search(q)).results.map(r=>r.id);
const byDept=add('Budget estimate approved',{dept:'Water Resources',date:'2026-12-01'}),bySubject=add('Drinking water for villages in Trichy',{date:'2020-01-01'}),newer=add('Water tank at Tiruchirappalli',{date:'2021-06-01'});
// Typed words list newest first, wherever they match (owner's rule); the number itself still comes before a mention of it.
assert.deepEqual(await ids('q=water'),[byDept,newer,bySubject]);
const mention=add('Reference to order 164',{date:'2026-12-20'}),exact=add('Lease of a building',{ref:'G.O.(Ms) No.164',date:'2019-02-02'});assert.deepEqual(await ids('q=G.O.+No.+164'),[exact,mention]);
// One district in all its spellings and in Tamil, only from the subject.
const tamil=add('திருச்சியில் புதிய பள்ளிக் கட்டடம்',{date:'2022-01-01'}),office=add('Staff matter',{dept:'Collector, Tiruchirappalli'});
assert.deepEqual((await ids('district=Tiruchirappalli')).sort(),[bySubject,newer,tamil].sort());assert.deepEqual(await ids('district=Tiruchirappalli&q=water'),[newer,bySubject]);assert.equal((await ids('q=trichy')).includes(tamil),true);assert.equal((await ids('district=Tiruchirappalli')).includes(office),false);
assert.equal((await search('district=Atlantis')).count,0);assert.equal((await search('sector=toString')).count,0);assert.equal((await search('district=Madurai%22%29+OR')).count,0);
const pairs=[['Thoothukudi','Tuticorin harbour'],['Kancheepuram','Kanchipuram town'],['Villupuram','Viluppuram bypass'],['The Nilgiris','Tea in Nilgiris'],['Ramanathapuram','இராமநாதபுரத்தில் சாலை'],['Salem','சேலத்தில் சாலை'],['Erode','ஈரோட்டில் சாலை'],['Thanjavur','தஞ்சாவூரில் சாலை']];for(const [d,title] of pairs){const id=add(title);assert.deepEqual(await ids('district='+encodeURIComponent(d)),[id],d)}
const saree=add('சேலை விநியோகம்');assert.equal((await ids('district=Salem')).includes(saree),false);assert.equal((await search('district=Chennai')).count,0);add('Judgment of the High Court of Madras');assert.equal((await search('district=Chennai')).count,0);
// Sector, district, department, year, count and downloads work together.
assert.deepEqual(await ids('sector=water&district=Tiruchirappalli'),[newer,bySubject]);assert.ok((await ids('sector=water')).includes(byDept));assert.deepEqual(await ids('sector=water&dept=Water+Resources'),[byDept]);assert.deepEqual(await ids('sector=water&from=2021-01-01&to=2021-12-31'),[newer]);
assert.equal((await search('sector=water&export=1&limit=500')).results.length,(await search('sector=water')).count);
for(const s of Object.keys(t.SECTORS))assert.ok((await search('sector='+s)).count>=0);assert.deepEqual(Object.keys(t.SECTORS),[...t.TOPICS].map(x=>x[0]).filter(x=>x!=='public'));
// Pages of a ranked list, by cursor and by offset, give every record once and in the same order.
for(let i=0;i<30;i++)add(i%3?'School repair '+i:'Repair '+i,{dept:'School Education',date:i%4?'2024-05-0'+(i%9+1):'2024'});
for(const q of ['q=school','q=school+repair+education','q=164','district=Tiruchirappalli']){const whole=await ids(q+'&limit=50'),pages=[];let cur='';for(let i=0;i<30;i++){const x=await search(q+'&limit=4'+(cur&&'&cursor='+cur));pages.push(...x.results.map(r=>r.id));cur=x.cursor||'';if(!cur)break}assert.deepEqual(pages,whole,q);assert.equal(new Set(whole).size,(await search(q)).count);assert.deepEqual(await ids(q+'&limit=4&offset=4'),whole.slice(4,8))}
// Kinds; and a year-only record in a year of change belongs to no government.
const act=add('Test Act',{grp:'d',kind:'act',date:'2021'}),act22=add('Other Act',{grp:'d',kind:'act',date:'2022'});add('Policy Note',{grp:'d',kind:'policy',date:'2022'});assert.deepEqual(await ids('group=documents&kind=act'),[act22,act]);assert.equal((await search('group=documents&gov=aiadmk')).count,0);assert.deepEqual(await ids('group=documents&kind=act&gov=dmk'),[act22]);
// With prepared counts, one kind has its own total.
db.prepare("INSERT INTO source_cache VALUES('home',?,'x')").run(JSON.stringify({years:{act:{count:30},policy:{count:12}}}));assert.equal((await search('group=documents')).count,42);assert.equal((await search('group=documents&kind=act')).count,30);assert.equal((await search('group=documents&kind=go')).count,0);
// Tenders: the district is added to the words; a tender number is left alone.
const tp=q=>t.safeTenderParams(new URL('https://x/?'+q));assert.equal(tp('q=road&district=Villupuram').get('q'),'road villupuram');assert.equal(tp('district=The+Nilgiris').get('q'),'nilgiris');assert.equal(tp('q=2026_HW_1_1&district=Salem').get('q'),'2026_HW_1_1');assert.equal(tp('q='+encodeURIComponent('மதுரை சாலை')).get('q'),'madurai road');assert.equal(tp('district=Nowhere').get('q'),null);
assert.equal(t.fallbackTenders(new URLSearchParams('q=road+villupuram'),[{tender_id:'A',title:'Villupuram: road work'},{tender_id:'B',title:'Road work'}]).count,1);
// The names offered in the browser are the ones the server knows, and every Tamil name is among its spellings.
const src=ui(),names=src.match(/DISTRICT_NAMES='([^']+)'/)[1].split('|').map(x=>x.split(':'));assert.equal(names.length,38);assert.deepEqual(names.map(x=>x[0]),[...t.DISTRICTS].map(x=>x[0]));for(const [en,ta] of names){assert.equal(t.findDistrict(ta)?.[0],en,ta);assert.equal(t.findDistrict(en)?.[0],en)}
const spellings=[...t.DISTRICTS].flatMap(d=>[...d].slice(1));assert.equal(new Set(spellings).size,spellings.length,'a spelling belongs to one district');
// Years offered fit the government; full names exist only for names the archive really uses.
const u=vm.createContext({});vm.runInContext(shared()+src.match(/const govYear=.*\n/)[0]+"let lang='en';"+src.match(/const ORG_NAMES=.*\n.*\n/)[0]+'globalThis.u={govYear,ORG_NAMES,orgName}',u);
assert.equal(u.u.govYear('dmk-2021','2021',false),true);assert.equal(u.u.govYear('dmk-2021','2021',true),false);assert.equal(u.u.govYear('dmk-2021','2020',false),false);assert.equal(u.u.govYear('dmk-2021','2026',true),false);assert.equal(u.u.govYear('tvk','2026',false),true);assert.equal(u.u.govYear('','1970',true),true);
const orgs=JSON.parse(fs.readFileSync('data/tender-departments.json')).organisations;for(const [k,v] of Object.entries(u.u.ORG_NAMES)){assert.ok(orgs.includes(k),k);assert.match(v[1],/[\u0b80-\u0bff]/)}assert.equal(u.u.orgName('Unknown Body'),'Unknown Body');
console.log('Search and filter checks passed');
// Chinna Salem is a town in Kallakurichi district, not Salem.
{const farm=add('Rabbit units at Chinna salem farm'),city=add('New bus stand in Salem');const got=await ids('district=Salem&limit=50');assert.ok(got.includes(city)&&!got.includes(farm))}
// One tender listed twice by the archive is shown once.
{const old=c.fetch;c.fetch=async()=>Response.json({count:3,results:[{tender_id:'X_1',title:'a'},{tender_id:'X_1',title:'a'},{tender_id:'X_2',title:'b'}]});vm.runInContext('globalThis.tl=tenderList',c);assert.equal((await c.tl(new URLSearchParams('q=a'))).results.length,2);c.fetch=old}
// An order from a list that names no department is recognised, whichever list comes first; the entry with the department is the main one.
{vm.runInContext('globalThis.store=storeRecords',c);const row=(id,dept,title,date='2018-05-23')=>({id,grp:'o',kind:'go',ref:'G.O.(Ms) No.51',dept,title,date,source:'https://x.tn.gov.in/'+id+'.pdf',archive:'a',origin:id[0]==='u'?'cma':'portal',go_key:'ms-51-2018'});
const same=id=>db.prepare('SELECT same_as s FROM records WHERE id=?').get(id)?.s,put=async r=>JSON.parse(JSON.stringify(await c.store(env,[r]))),W='Municipal Administration and Water Supply',T='Water Supply Improvement Scheme to Madurai Corporation – Sanction';
assert.equal((await put(row('u1','Not stated',T))).added,1);assert.equal((await put(row('p1',W,'AMRUT – '+T+' accorded'))).added,1);assert.equal(same('u1'),'p1');assert.equal(same('p1'),null);
assert.equal(db.prepare("SELECT count(*) n FROM record_sources WHERE record_id='p1'").get().n,1);assert.equal((await put(row('u1','Not stated',T))).unchanged,1);
assert.equal((await put(row('u2','Not stated',T))).duplicates,1);assert.equal((await put(row('u3','Not stated','Transfer of village officers in the northern region'))).added,1);assert.equal(same('u3'),null);
assert.equal((await put(row('p2','Finance','Transfer of godown lease rent'))).added,1);assert.equal(same('u3'),null);assert.equal((await put(row('u4','Not stated',T,'2018-05-24'))).added,1)}
