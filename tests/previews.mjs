import assert from 'node:assert/strict';
import fs from 'node:fs';
// Link previews follow the record page's picture rule, and last year's lists stay current through January.
const pages=fs.readFileSync('src/server/pages.js','utf8'),sources=fs.readFileSync('src/server/sources.js','utf8');
const list={topics:{public:{path:'/images/topics/public.webp',width:1200},road:{path:'/images/topics/road.webp',width:1200}},records:{},scenes:{}};
const preview=new Function('orderKind','topicOf','pictureScene','images','revision','CARD_GRAVE','documentArt','livestockArt',pages.match(/async function previewImage[\s\S]*?\n(?=\/\/ A district)/)[0]+';return previewImage');
const run=(kind,topic)=>preview(()=>kind,()=>[topic],()=>null,async()=>list,()=>'',/$^/,()=>null,()=>null)({},'',{id:'x',title:'t'});
assert.equal(await run('rules','road'),null);assert.equal(await run(null,'public'),null);assert.equal((await run(null,'road')).path,list.topics.road.path);
const rule=sources.match(/const stillCurrent=.*;/)[0];
for(const [today,year,want] of [['2027-01-15',2026,true],['2027-02-01',2026,false],['2027-01-15',2025,false],['2027-06-01',2027,true]])
  assert.equal(new Function('thisYear','todayIST',rule+'return stillCurrent')(()=>+today.slice(0,4),()=>today)(year),want,today+' '+year);
console.log('Preview and rollover checks passed');
