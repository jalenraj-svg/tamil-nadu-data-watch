// District press releases and announcements: what is kept from each list, and that every file belongs to a district.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
const parse=(d,k,page)=>JSON.parse(execFileSync('python3',['scripts/district-releases.py','parse'],{input:JSON.stringify({d,k,page}),encoding:'utf8'}));
const card=t=>'<div class="pressRelese"><h2 class="heading4">'+t+'</h2><strong>Published on:</strong>\n 28/12/2026 </span><p>Call 9876543210 today(PDF 3KB)</p><a href="https://salem.nic.in/x/" aria-label="x, View Details" class="b">';
const got=parse('Salem','press',card('Crop subsidy for farmers')+card('Missing child found'));
assert.equal(got.length,1);assert.equal(got[0].date,'2026-12-28');assert.equal(got[0].url,'https://salem.nic.in/x/');assert.ok(!/9876543210/.test(JSON.stringify(got)));
assert.equal(parse('Salem','press','<html>changed</html>'),null);
const u=vm.createContext({});vm.runInContext(fs.readFileSync('src/shared.js','utf8')+';globalThis.s=DISTRICTS.map(d=>placeSlug(d[0]))',u);
if(fs.existsSync('public/data/releases'))for(const f of fs.readdirSync('public/data/releases')){assert.ok(u.s.includes(f.replace('.json','')),f);const {items}=JSON.parse(fs.readFileSync('public/data/releases/'+f,'utf8'));assert.ok(items.every(x=>x.title&&/^https:\/\//.test(x.url)),f)}
console.log('District release checks passed');
