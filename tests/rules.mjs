// Service rule documents: third-party copies are labelled, never records, both languages, no contact details, official links only to record pages.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const raw=fs.readFileSync('public/data/rules/list.json','utf8'),d=JSON.parse(raw),urls=new Set();
assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(d.checked)&&/^https:/.test(d.from));
for(const g of d.groups){assert.ok(g.name.length===2&&/[\u0b80-\u0bff]/.test(g.name[1]));for(const [title,url,official] of g.items){assert.ok(title.length>5,title);const u=new URL(url);assert.ok(u.protocol==='https:'&&!/\.(gov|nic)\.in$/.test(u.hostname),'a copy is never an official address');assert.ok(!urls.has(url),url);urls.add(url);if(official)assert.match(official,/^go-[a-z0-9-]+$/)}}
assert.ok(!/@|(?:\+91|\b0\d{2,4}[ –-]+)\d{6}/.test(raw),'no contact detail');
const src=fs.readFileSync('src/ui/rules.js','utf8');assert.ok(src.includes('not an official website')&&src.includes('rel="noopener nofollow"'));
assert.ok(!/data\/rules/.test(fs.readFileSync('src/server/search.js','utf8')+fs.readFileSync('src/server/pages.js','utf8')),'never part of the records');
console.log('Service rule list checks passed: '+urls.size);
