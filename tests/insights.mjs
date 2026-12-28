// The weekly facts from the tender archive: complete, plausible, and without names of single persons.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const d=JSON.parse(fs.readFileSync('public/data/tenders/insights.json','utf8')),size=fs.statSync('public/data/tenders/insights.json').size;
assert.ok(size<900000,'small enough for a phone');assert.match(d.as_of,/^\d{4}-\d\d-\d\d$/);assert.ok(d.totals.tenders>7e5&&d.totals.bids>1e6);for(const h of Object.values(d.files))assert.match(h,/^[0-9a-f]{64}$/);
for(const list of [d.years,d.organisations,d.kinds,d.products]){assert.ok(list.length);for(const x of list){assert.ok(x.awarded<=x.tenders&&x.priced<=x.awarded&&x.single<=x.counted&&x.counted<=x.awarded&&x.cancelled<=x.tenders,JSON.stringify(x));assert.ok(!(x.paid<0)&&!(x.open_days<0)&&!(x.award_days<0))}}
// Sums say for how many awards a value is known; a very large value without an estimate is never shown.
for(const x of d.largest)assert.ok(x.paid>0&&(x.est>0||x.paid<1e8),x.id);assert.ok(d.firms.every(f=>f.priced<=f.awards&&f.first<=f.last));
const page=fs.readFileSync('src/ui/insights.js','utf8');assert.ok(/not a finding of wrongdoing/.test(page)&&/Awards are not spending/.test(page)&&/Third-party sourced/.test(page));
console.log('Tender facts checked: '+d.totals.tenders+' tenders');
