// Coverage counts use unique records and one archive snapshot, including undated tenders.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const ui=vm.createContext({});
vm.runInContext(read('src/shared.js')+read('src/ui/coverage.js'),ui);
const tenderStats=(c,s)=>vm.runInContext('coverageTenderStats(c,s)',Object.assign(ui,{c,s}));
const departmentRows=c=>vm.runInContext('coverageOrderDepartments(c)',Object.assign(ui,{c}));
const cached={tenders:[{year:2025,count:15,awarded:4}]};
const snapshot={years:[{year:2025,all:10,awarded:3},{year:2026,all:20,awarded:8}],undated:{all:4,awarded:1},totals:{all:34,awarded:12}};
let a=tenderStats(cached,snapshot);
assert.equal(a.full,true);assert.equal(a.all,34);assert.equal(a.awarded,12);assert.equal(a.undated,4);assert.equal(a.undatedAwards,1);
assert.equal(a.years.reduce((n,r)=>n+r.count,0),30);assert.equal(a.years[0].count,10);
a=tenderStats(cached,{...snapshot,totals:{all:35,awarded:12}});
assert.equal(a.full,false);assert.equal(a.all,15);assert.equal(a.awarded,4);
assert.equal(tenderStats({tenders:[]},null).all,null);
assert.equal(tenderStats(cached,{...snapshot,years:[...snapshot.years,snapshot.years[0]]}).full,false);

const db=new DatabaseSync(':memory:');
db.exec(`CREATE TABLE records (grp TEXT,kind TEXT,dept TEXT,date TEXT,same_as TEXT);
CREATE TABLE daily (day TEXT,added INTEGER,updated INTEGER);
CREATE TABLE tender_watch (changed_at TEXT,first_closing_at TEXT);
INSERT INTO daily VALUES ('2026-12-30',5,0);
INSERT INTO records VALUES
('o','go','Health','2024-01-02',NULL),
('o','letter','Health and Family Welfare','2026-01-02',NULL),
('o','cited','Health','2025-01-02',NULL),
('o','go','Another department','2010-01-01',NULL),
('o','go','Health','2024-01-02','duplicate'),
('o','other','Health','2001-01-01',NULL),
('g','extraordinary','Health','2008-01-01',NULL),
('d','policy','Health','2025-01-01',NULL);
`);
const cache=new Map([['counts',{updated:new Date().toISOString(),data:{mark:'2026-12-30,5,0'}}]]);
const adapter={prepare(sql){const q=db.prepare(sql);return {first:async()=>q.get(),all:async()=>({results:q.all()})}},batch:async statements=>Promise.all(statements.map(s=>s.all()))};
const server=vm.createContext({DAY:864e5,canonDept:d=>d==='Health'?'Health and Family Welfare':d,readCache:async(_env,k)=>cache.get(k),writeCache:async(_env,k,data)=>cache.set(k,{updated:new Date().toISOString(),data}),env:{DB:adapter}});
vm.runInContext(read('src/shared.js')+read('src/server/coverage.js'),server);
const counts=await vm.runInContext('recordCounts(env,false,false)',server);
const rows=JSON.parse(JSON.stringify(counts.orderDepartments));
assert.deepEqual(rows,[{dept:'Health and Family Welfare',count:3,from:2024,to:2026},{dept:'Another department',count:1,from:2010,to:2010}]);
assert.equal(rows.reduce((n,r)=>n+r.count,0),4);
assert.equal(departmentRows(counts).length,2);
assert.equal(departmentRows({...counts,orderDepartments:undefined}),null);
assert.equal(departmentRows({...counts,orderDepartments:rows.slice(0,1)}),null);
assert.equal((await vm.runInContext('recordCounts(env,false,false)',server)).orderDepartments.length,2);
server.readAsset=async()=>JSON.stringify({...snapshot,made:'2026-12-26T13:55:10'});
let archived=await vm.runInContext('tenderCoverage(env)',server);
assert.equal(archived.tenderArchive.all,34);assert.equal(archived.tenderArchive.awarded,12);
assert.equal(archived.tenders.reduce((n,r)=>n+r.count,0),30);
cache.set('coverage',{data:cached});
server.readAsset=async()=>JSON.stringify({...snapshot,totals:{...snapshot.totals,all:999},made:'2026-12-26T13:55:10'});
archived=await vm.runInContext('tenderCoverage(env)',server);
assert.equal(archived.tenderArchive,null);assert.equal(archived.tenders[0].count,15);
db.close();
console.log('Coverage reconciliation: passed');
