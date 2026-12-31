import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const t=vm.createContext({console,URL});vm.runInContext(fs.readFileSync('src/shared.js','utf8')+';globalThis.x={orderKind,cardIllustration,cardAmounts}',t);
const {orderKind,cardIllustration,cardAmounts}=t.x,pic={path:'/images/topics/public.webp'},list={topics:{public:pic,road:{path:'/images/topics/road.webp'}}};
const g802={id:'go-pub-e-802-2026',title:'MINISTERS - Allocation of Subjects among Ministers - Orders - Issued',department:'Public',amount:null};
assert.equal(orderKind(g802),'ministers');assert.equal(cardIllustration(list,g802),null);assert.equal(cardAmounts(g802).length,0);
assert.equal(orderKind({title:'RULES - Tamil Nadu Medical Rules - Amendment - Orders - Issued'}),'rules');
assert.equal(orderKind({title:'ESTABLISHMENT - Finance Department - Posting - Orders'}),'staff');
assert.equal(orderKind({title:'ESTABLISHMENT - sanction of Rs.5 lakh',amount:500000}),null);
assert.equal(orderKind({title:'Strengthening of 125 road works'}),null);
assert.equal(cardIllustration(list,{id:'a',title:'Announcement - Orders - Issued',department:'Public'}),null,'no village scene for an order with no topic');
assert.equal(cardIllustration(list,{id:'b',title:'Strengthening of rural road works'}).path,'/images/topics/road.webp');
assert.equal(cardAmounts({title:'Strengthening of rural road works',amount:null}).length,1);
const note=JSON.parse(fs.readFileSync('public/notes/2026-12.json','utf8'))['go-pub-e-802-2026'];assert.ok(note.summary&&note.summaryTa&&note.facts.every(f=>f.page===1));

const g240={title:'Municipal Administration and Water Supply Department - Recruitment of certain posts by Direct Recruitment - Medical Services Recruitment Board - Permitted - Amendment to the Tamil Nadu Urban Local Bodies Rules, 2023 - Orders - Issued.',amount:null,department:'Municipal Administration and Water Supply'};
assert.equal(orderKind(g240),'rules');assert.equal(cardIllustration({topics:{health:pic,water:pic}},g240),null,'no clinic picture on a recruitment rule');
// A word in the subject must not bring in a kind-of-work scene either: the real list, and every scene.
const real=JSON.parse(fs.readFileSync('public/images/index.json','utf8'));
for(const title of ['MINISTERS - Allocation of Subjects among Ministers - Municipal Administration, Urban and Water Supply - Orders - Issued',g240.title])
  assert.equal(cardIllustration(real,{title,amount:null,id:'t'}),null,title);
console.log('Order kind checks passed');
// The post table of G.O. 240, as counted from pages 3-6 of the official PDF.
const posts=JSON.parse(fs.readFileSync('public/notes/2026-12.json','utf8'))['go-go-ms-no-240'].posts,sum=(v,s)=>posts.filter(x=>x.via===v&&(!s||x.service===s)).reduce((n,x)=>n+x.names.length,0);
assert.deepEqual([sum('TNPSC'),sum('MRB')],[54,22]);
assert.deepEqual(['Municipal Service','Municipal Corporation Service','Municipal Council Service','Town Panchayat Service'].map(s=>[sum('TNPSC',s),sum('MRB',s)]),[[3,12],[27,6],[18,4],[6,0]]);
