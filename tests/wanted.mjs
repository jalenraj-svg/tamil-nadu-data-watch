// Documents we are looking for: complete in both languages, no picture or link that could pass for a source, no private details, and "found" only for the same number and day.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const raw=fs.readFileSync('public/data/wanted/list.json','utf8'),d=JSON.parse(raw),ids=new Set();
for(const x of d.items){assert.ok(/^[a-z0-9-]+$/.test(x.id)&&!ids.has(x.id),x.id);ids.add(x.id);assert.ok(x.ref.includes(x.find)&&/^\d{5,}$|\d.*[/-]/.test(x.find),x.id);for(const k of ['date','checked'])assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(x[k]));for(const k of ['dept','what','seen','looked'])assert.ok(x[k].length===2&&/[\u0b80-\u0bff]/.test(x[k][1]),x.id+' '+k)}
assert.ok(!/https?:|@|\.(?:jpe?g|png|webp|pdf)|(?:\+91|\b0\d{2,4}[ –-]+)\d{4}/i.test(raw),'no picture, link or contact detail');assert.ok(!/DMK|AIADMK|TVK|minister/i.test(raw));
const src=fs.readFileSync('src/ui/wanted.js','utf8'),f=vm.runInNewContext(src.slice(src.indexOf('const wantedMatch'))+';wantedMatch',{}),x=d.items[0];
assert.equal(f(x,[{ref:'Letter No.15989014/HN2/2026',date:'2026-10-26'}])?.date,'2026-10-26');assert.equal(f(x,[{ref:'Letter No.15989014/HN2/2026',date:'2026-10-27'},{ref:'G.O. 1',date:'2026-10-26'}]),null);assert.equal(f(x,undefined),null);
assert.ok(!/wanted/.test(fs.readFileSync('src/server/search.js','utf8')+fs.readFileSync('src/server/pages.js','utf8')),'never part of the records');
console.log('Wanted list checks passed: '+d.items.length);
