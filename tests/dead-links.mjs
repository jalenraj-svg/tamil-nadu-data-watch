import assert from 'node:assert/strict';
import fs from 'node:fs';
// Every listed broken link is an official Gazette file, listed once, and the record page reads the list.
const days=JSON.parse(fs.readFileSync('public/dead-links.json','utf8')),all=Object.values(days).flat();
assert.ok(Object.keys(days).every(d=>/^\d{4}-\d\d-\d\d$/.test(d)));
assert.equal(new Set(all).size,all.length);
assert.ok(all.every(p=>/^(extraordinary|gazette)\//.test(p)));
assert.ok(fs.readFileSync('src/ui/record.js','utf8').includes("fetch('/dead-links.json')"));
console.log('Dead link checks passed');
