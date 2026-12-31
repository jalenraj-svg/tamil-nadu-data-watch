// The picture for a kind of work is chosen from the subject, and never for staff, court or loss matters.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {shared} from '../scripts/assemble.mjs';
const c=vm.createContext({URL,URLSearchParams,TextEncoder,btoa,atob});vm.runInContext(shared()+';globalThis.t={sceneOf,SCENES,cardIllustration}',c);const {sceneOf,SCENES,cardIllustration}=c.t,of=title=>sceneOf({title});
for(const [title,id] of [['Installation of new LED street lights in the town','street-light'],['Fixing CCTV cameras at junctions','cctv'],['Construction of a road over bridge','road-bridge'],['Repairs to the damaged bridge','bridge-repair'],
  ['Improvement and strengthening of 125 road works','road-repair'],['Desilting of the lake','lake-desilting'],['Construction of public toilets','toilet'],['Construction of new class rooms in Government Schools','new-school'],['Renovation of school buildings','school-repair']])assert.equal(of(title),id,title);
for(const title of ['Continuance of 86 temporary posts in the Government Hospital','Amendment to the road rules','Land acquisition for a new road','Budget estimates'])assert.equal(of(title),null,title);
assert.equal(new Set(SCENES.map(x=>x[0])).size,SCENES.length);
const table=fs.readFileSync('automation/SCENES.md','utf8');for(const [id] of SCENES)assert.ok(table.includes('| '+id+' |'),id);
const pic=p=>({path:p,width:1200,height:675}),list={topics:{road:pic('/images/topics/road.webp')},scenes:{'road-repair':pic('/images/scenes/road-repair.webp')},records:{}};
assert.equal(cardIllustration(list,{id:'a',title:'Strengthening of roads'}).path,'/images/scenes/road-repair.webp');
assert.equal(cardIllustration(list,{id:'a',title:'Flood damage: repair of roads'}).path,'/images/topics/road.webp');
console.log('Scene checks passed: '+SCENES.length);
