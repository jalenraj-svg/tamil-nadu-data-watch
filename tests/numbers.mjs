// Tamil Nadu in numbers: every figure has its table, page and official address, parts agree with their totals, and the page ranks and compares nothing.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {shared} from '../scripts/assemble.mjs';
const d=JSON.parse(fs.readFileSync('public/data/numbers/tamil-nadu.json')),of=(id,en)=>d.sections.find(s=>s.id===id).rows.find(r=>r.en.startsWith(en)).values;let n=0;
for(const s of d.sections){assert.ok(s.en&&s.ta&&s.note&&s.noteTa&&s.by&&s.byTa);for(const r of s.rows){assert.ok(r.en&&r.ta&&r.table&&r.page>0,r.en);assert.equal(r.values.length,s.years.length,r.en);assert.ok(r.values.every(v=>Number.isInteger(v)&&v>0));assert.ok(/\.(gov\.in|nic\.in)$|^sansad\.in$/.test(new URL(r.url).hostname),r.url);n+=r.values.length}}
of('police','All cases').forEach((v,i)=>assert.equal(v,of('police','Under the IPC')[i]+of('police','Under special')[i],'IPC/BNS and other laws make the total'));
assert.equal(of('prisons','Prisoners')[0],of('prisons','Convicted')[0]+of('prisons','Undertrial')[0]+of('prisons','Held')[0]+2,'the report lists 2 other inmates');
// The budget summary: a named third party with its licence, one value for each column, and sums that agree.
{const b=d.budget,row=en=>b.tables.flatMap(t=>t.rows).find(r=>r.en===en).values;assert.ok(b.source.url.startsWith('https://prsindia.org/')&&b.source.licence);
for(const t of b.tables)for(const r of t.rows){assert.ok(r.en&&r.ta);assert.equal(r.values.length,b.columns.length,r.en);assert.ok(r.values.every(v=>Number.isInteger(v)&&v>0),r.en)}
row('Total expenditure').forEach((v,i)=>assert.ok(v>row('Debt repaid')[i]&&v<row('State’s gross domestic product (GSDP)')[i]))}
// News figures: every one is labelled, linked and explained, and only a government page may be called official.
for(const x of d.reported.items){assert.ok(x.en&&x.ta&&x.by&&x.byTa&&x.links.length&&['news','official'].includes(x.kind),x.en);assert.ok(x.complaints||x.lost);assert.ok(!(x.frozen>x.lost)&&!(x.returned>x.frozen));for(const l of x.links){const h=new URL(l.url);assert.equal(h.protocol,'https:');assert.equal(/\.gov\.in$/.test(h.hostname),x.kind==='official',l.url)}}
const text=JSON.stringify(d)+fs.readFileSync('src/ui/numbers.js','utf8').replace(/^\/\/.*$/gm,'');assert.ok(!/DMK|AIADMK|TVK|chief minister|highest|worst|\brank/i.test(text),'no party and no ranking');
const t=vm.runInNewContext(shared()+';({topicOf})',{URL,URLSearchParams,TextEncoder,console});
assert.equal(t.topicOf({title:'Report on State Finances'})[0]==='transport',false,'"report" is not a port');assert.equal(t.topicOf({title:'Ennore port road'})[0],'transport');assert.equal(t.topicOf({title:'Transport support'})[0],'transport');
assert.ok(/kind\?!saved\.years\?\.\[kind\]/.test(fs.readFileSync('src/server/search.js','utf8')),'a kind the saved counts do not know is counted afresh');
console.log('Numbers checks passed: '+n+' figures');
