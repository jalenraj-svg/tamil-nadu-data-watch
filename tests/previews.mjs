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

{ // Lists have their own title and address; the front page's pictures wait on them.
  const src=fs.readFileSync('src/server/views.js','utf8'),nav=fs.readFileSync('src/index.html','utf8'),views=[...src.match(/const VIEWS=\{.*\};/)[0].matchAll(/(\w+):\['/g)].map(m=>m[1]);
  for(const m of nav.matchAll(/<button[^>]*data-view="(\w+)"/g))if(!['home','districts','all'].includes(m[1]))assert.ok(views.includes(m[1]),m[1]+' has no title of its own');
  const w=(await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync('worker/index.js','utf8')).toString('base64'))).default,page=async p=>(await w.fetch(new Request('https://site.test'+p),{},{waitUntil(){}})).text();
  const g=await page('/?view=gos&page=3'),h=await page('/'),x=await page('/?view=%22%3E%3Cscript%3E');
  assert.ok(g.includes('<title>Government orders | Tamil Nadu Data Watch</title><link rel="canonical" href="https://site.test/?view=gos">')&&g.includes('<section id="home" hidden>'));
  assert.ok(h.includes('<link rel="canonical" href="https://site.test/">')&&h.includes('<section id="home">'));assert.ok(!x.includes('"><script>'));
}
