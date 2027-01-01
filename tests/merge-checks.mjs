// Comparisons kept between two runs join the published ones without repeats, and a damaged file loses nothing that is published.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import {merge,main} from '../scripts/merge-checks.mjs';
const r=(id,on,s='official',x={})=>({id,rev:'1',on,s,...x});
let m=merge([r('a','2026-12-28'),r('b','2026-12-28','unread')],[r('a','2026-12-28'),r('b','2026-12-28'),r('c','2026-12-27')]);assert.equal(m.added,2);assert.deepEqual(m.rows.map(x=>x.id+x.s),['aofficial','bofficial','cofficial']);
assert.equal(merge([r('a','2026-12-29')],[r('a','2026-12-28','conflict')]).added,0);assert.equal(merge([r('a','2026-12-28','unread')],[r('a','2026-12-29')]).rows.length,1);
for(const [a,b] of [['official','conflict'],['conflict','official']]){
  assert.equal(merge([r('a','2026-12-28',a)],[r('a','2026-12-28',b)]).rows[0].s,'conflict');
}
// Comparing an earlier document on the same day cannot displace the current revision.
const old=r('same','2026-12-29','conflict'),current={...old,rev:'2',s:'official'};
for(const [a,b] of [[old,current],[current,old]]){
  const both=merge([a],[b]);
  assert.equal(both.rows.length,2);
  assert.equal(merge(both.rows,[a,b]).added,0);
  assert.equal(both.rows.find(x=>x.rev==='2').s,'official');
}
const d=fs.mkdtempSync(os.tmpdir()+'/checks-'),log=console.log;console.log=()=>{};
try{fs.mkdirSync(d+'/kept');assert.equal(main(d+'/none',d+'/pub'),0);fs.writeFileSync(d+'/kept/2026-12.json',JSON.stringify([r('a','2026-12-28')]));fs.writeFileSync(d+'/kept/notes.txt','x');assert.equal(main(d+'/kept',d+'/pub'),1);assert.equal(main(d+'/kept',d+'/pub'),0);
  const was=fs.readFileSync(d+'/pub/2026-12.json','utf8');fs.writeFileSync(d+'/kept/2026-12.json','{broken');assert.equal(main(d+'/kept',d+'/pub'),0);assert.equal(fs.readFileSync(d+'/pub/2026-12.json','utf8'),was);
  fs.writeFileSync(d+'/pub/2026-12.json','{broken');
  fs.writeFileSync(d+'/kept/2026-12.json',JSON.stringify([current]));
  assert.throws(()=>main(d+'/kept',d+'/pub'),SyntaxError);
  assert.equal(fs.readFileSync(d+'/pub/2026-12.json','utf8'),'{broken');
}finally{console.log=log;fs.rmSync(d,{recursive:true,force:true})}
console.log('Kept comparison checks passed');
