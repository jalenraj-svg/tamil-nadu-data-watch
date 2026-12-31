// The picture for a kind of work is chosen from the subject, and never for staff, court or loss matters.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
import {shared} from '../scripts/assemble.mjs';
const c=vm.createContext({URL,URLSearchParams,TextEncoder,btoa,atob});vm.runInContext(shared()+';globalThis.t={sceneOf,SCENES,cardIllustration}',c);const {sceneOf,SCENES,cardIllustration}=c.t,of=title=>sceneOf({title});
for(const [title,id] of [['Installation of new LED street lights in the town','street-light'],['Fixing CCTV cameras at junctions','cctv'],['Construction of a road over bridge','road-bridge'],['Repairs to the damaged bridge','bridge-repair'],
  ['Improvement and strengthening of 125 road works','road-repair'],['Desilting of the lake','lake-desilting'],['Construction of public toilets','toilet'],['Construction of new class rooms in Government Schools','new-school'],['Renovation of school buildings','school-repair']])assert.equal(of(title),id,title);
for(const title of ['Continuance of 86 temporary posts in the Government Hospital','Amendment to the road rules','Land acquisition for a new road','Budget estimates'])assert.equal(of(title),null,title);
assert.equal(new Set(SCENES.map(x=>x[0])).size,SCENES.length);
const table=fs.readFileSync('automation/SCENES.md','utf8'),rows=[...table.matchAll(/^\| ([a-z0-9-]+) \|/gm)].map(m=>m[1]).filter(x=>x!=='id');assert.deepEqual(rows.sort(),Array.from(SCENES,x=>x[0]).sort(),'the table and the site list the same kinds');
// The Images workflow copies the check to a folder of its own and runs it there.
const alone=fs.mkdtempSync(os.tmpdir()+'/img-');fs.copyFileSync('scripts/validate-images.mjs',alone+'/check.mjs');execFileSync('node',[alone+'/check.mjs'],{stdio:'pipe'});fs.rmSync(alone,{recursive:true,force:true});
// Two batches drawn side by side: both lists are kept, a real clash is reported.
const {joinIndex}=await import('../scripts/join-images.mjs'),b0={scenes:{a:1},topics:{t:1}};
assert.deepEqual(joinIndex(b0,{scenes:{a:1,c:3},topics:{t:2}},{scenes:{a:1,b:2},topics:{t:1}}),{scenes:{a:1,b:2,c:3},topics:{t:2}});assert.throws(()=>joinIndex(b0,{scenes:{a:2}},{scenes:{a:3}}),/scenes\/a/);
const pic=p=>({path:p,width:1200,height:675}),list={topics:{road:pic('/images/topics/road.webp')},scenes:{'road-repair':pic('/images/scenes/road-repair.webp')},records:{}};
assert.equal(cardIllustration(list,{id:'a',title:'Strengthening of roads'}).path,'/images/scenes/road-repair.webp');
assert.equal(cardIllustration(list,{id:'a',title:'Flood damage: repair of roads'}).path,'/images/topics/road.webp');
console.log('Scene checks passed: '+SCENES.length);
