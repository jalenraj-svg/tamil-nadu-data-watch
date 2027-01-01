// A number a person has read in the original is no longer an open question on the Coverage list.
import assert from 'node:assert/strict';import fs from 'node:fs';
const {settledNumber}=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync('worker/index.js','utf8')+'\nexport{settledNumber}').toString('base64'));
const row=(person,f={ref:'differs',date:'ok',amount:'ok',subject:'ok'})=>({person,date:'2026-12-14',c:JSON.stringify({docRef:'G.O.(D) No.656',f})});
assert.equal(settledNumber(row('G.O.(D) No.656')),true);
assert.equal(settledNumber(row(null)),false,'nobody has read it');
assert.equal(settledNumber(row('G.O.(Ms) No.656')),false,'the person read another number');
assert.equal(settledNumber(row('G.O.(D) No.656',{ref:'differs',date:'ok',amount:'differs',subject:'ok'})),false,'another difference stays open');
console.log('Settled number checks passed');
