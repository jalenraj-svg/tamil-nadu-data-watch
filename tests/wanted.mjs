// Documents we are looking for: complete in both languages, a copy elsewhere is never called official, no private details, and "found" only for the same number and day.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const raw=fs.readFileSync('public/data/wanted/list.json','utf8'),d=JSON.parse(raw),ids=new Set(),imported=new Set(['cma/road-milling-2026-11','contributor/road-relaying-2026-12'].flatMap(f=>JSON.parse(fs.readFileSync('public/import/'+f+'.json','utf8')).map(r=>r.id)));
for(const x of d.items){assert.ok(/^[a-z0-9-]+$/.test(x.id)&&!ids.has(x.id),x.id);ids.add(x.id);assert.ok(x.ref.includes(x.find)&&/^\d+$/.test(x.find),x.id);for(const k of ['date','checked'])assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(x[k]));for(const k of ['dept','what','seen','looked'])assert.ok(x[k].length===2&&/[\u0b80-\u0bff]/.test(x[k][1]),x.id+' '+k)}
for(const x of d.items){if(x.copy)assert.ok(/^https:/.test(x.copy)&&!/\.(gov|nic)\.in$/.test(new URL(x.copy).hostname),'an official copy belongs into the records');for(const t of [...(x.says||[]),...(x.title?[x.title]:[]),...(x.related||[]).map(r=>r.slice(1))])assert.ok(t.length===2&&/[\u0b80-\u0bff]/.test(t[1]));
  assert.ok(!x.says||x.copy&&x.says.every(s=>/page \d/.test(s[0])),'what it says needs a copy and a page');for(const [id] of x.related||[])assert.ok(imported.has(id)||/^go-[a-z0-9-]+$/.test(id),id)}
assert.ok(!/https?:|@|\.(?:jpe?g|png|webp|pdf)|(?:\+91|\b0\d{2,4}[ –-]+)\d{4}/i.test(raw.replace(/"copy": "[^"]+"/g,'')),'no picture, link or contact detail');assert.ok(!/DMK|AIADMK|TVK|minister/i.test(raw));
const src=fs.readFileSync('src/ui/wanted.js','utf8'),f=vm.runInNewContext(src.slice(src.indexOf('const wantedMatch'))+';wantedMatch',{}),x=d.items.find(x=>x.find==='15989014');
const same={ref:'Letter No.15989014/HN2/2026',date:'2026-10-26',dept:'Highways and Minor Ports'};
assert.equal(f(x,[same]),same);for(const o of [{date:'2026-10-27'},{ref:'G.O. 1'},{ref:'Letter No.115989014'},{dept:'Finance'}])assert.equal(f(x,[{...same,...o}]),null);assert.equal(f(x,undefined),null);
assert.ok(!/wanted/.test(fs.readFileSync('src/server/search.js','utf8')+fs.readFileSync('src/server/pages.js','utf8')),'never part of the records');
console.log('Wanted list checks passed: '+d.items.length);
