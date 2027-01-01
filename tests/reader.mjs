// The model proposes, the document decides: nothing reaches an infographic that the PDF's own text does not prove.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import vm from 'node:vm';
import {server,shared} from '../scripts/assemble.mjs';
import {publishText,clearOld,fromSaved} from '../scripts/read-texts.mjs';
const c=vm.createContext({URL,URLSearchParams,TextEncoder,btoa,atob,console,Response,Request,crypto});vm.runInContext('const PAGE="";'+shared()+server().replace(/export default/,'globalThis.w=')+';globalThis.t={approvalStated,settleStory,checkStory,orderText,readOrder,infographic,JOBS,READ_UNITS}',c);const t=c.t,plain=x=>JSON.parse(JSON.stringify(x));
const pages=[{page:1,method:'ocr',text:'ABSTRACT\nMission works - Approval to take up 20 projects at a total cost of Rs.10.50 crore for the year 2026-27 - Administrative Sanction - Orders - Issued.\nThe work order to be issued only after the clearance from the NABARD and the Government in this Department.\nOther words about the scheme and its guidelines follow in this paragraph of the order.'},
 {page:2,method:'ocr',text:'Rs.in crore\nNo Type of Work Works Appraised share share\n1. | Parks 15 2.500 2,250 0.250\n2. | Water Supply 5 8.000 7.200 0.800\nTotal 20 10.500 9.450 1.050\nwith a State share of Rs.9.45 crore and a local share of Rs.1.05 crore for these works\n\nTo\nThe Accountant General, Chennai.'}];
const ta=x=>[x,'தமிழ் விவரம்'],plan=(x={})=>({title:ta('Approval for 20 projects'),subtitle:ta('Works for the year 2026-27'),status:ta('Administrative sanction issued'),numbers:[{v:'₹10.50 crore',l:ta('Total cost'),p:1,q:'total cost of Rs.10.50 crore'},{v:'20',l:ta('Projects'),p:'1',q:'20 projects'}],
 tables:[{t:ta('Works'),kind:'projects',rows:[{n:ta('Parks'),count:15,crore:2.25,p:2,q:'Parks 15 2.500 2,250'},{n:ta('Water Supply'),count:5,crore:7.2,p:2,q:'Water Supply 5 8.000 7.200'}]},{t:ta('Who pays'),kind:'funding',rows:[{n:ta('State'),crore:9.45,p:2,q:'State share of Rs.9.45 crore'},{n:ta('Local bodies'),crore:1.05,p:2,q:'local share of Rs.1.05 crore'}]}],
 points:[{k:'condition',x:ta('Work order only after NABARD clearance'),p:2,q:'only after the clearance from the NABARD'},{k:'period',x:ta('Year 2026-27'),p:1,q:'for the year 2026-27'}],...x});
let r=plain(t.checkStory(plan(),pages,{amount:105000000}));assert.deepEqual(r.wrong,[]);
// Shares given for full costs are put right from the printed row, because the full costs make the stated total.
assert.deepEqual(r.story.tables[0].rows.map(x=>x.rs),[25000000,80000000]);assert.equal(r.story.tables[0].total,105000000);assert.equal(r.story.tables[1].rows.length,2);
// The page comes from the text, whatever the model said.
assert.equal(r.story.points[0].p,1);assert.equal(r.story.numbers[0].rs,105000000);assert.equal(r.story.numbers[1].v,'20');
assert.equal(plain(t.checkStory(plan({title:['Approval for 20 projects','2026-27年度 அனுமதி']}),pages,{amount:105000000})).story.title[1],'2026-27 அனுமதி','letters of another script are cut out');
const only=(x,k)=>plain(t.checkStory(plan(x),pages,{amount:105000000})).story?.[k];
// Invented or altered figures, quotes that are not in the document, praise, a missing Tamil text and marks of code are dropped.
for(const n of [{v:'₹12 crore',l:ta('Cost'),p:1,q:'total cost of Rs.10.50 crore'},{v:'₹10.50 lakh',l:ta('Cost'),p:1,q:'total cost of Rs.10.50 crore'},{v:'21',l:ta('Projects'),p:1,q:'20 projects'},{v:'₹10.50 crore',l:ta('Cost'),p:1,q:'at a cost of Rs.10.50 crore only'},{v:'20',l:['Projects',''],p:1,q:'20 projects'},{v:'20',l:ta('<b>Projects'),p:1,q:'20 projects'}])assert.equal(only({numbers:[n]},'numbers')?.length||0,0,JSON.stringify(n));
assert.ok(!only({points:[...plan().points,{k:'what',x:ta('A historic boost for towns'),p:1,q:'Mission works'}]},'points').some(p=>/historic/.test(p.x[0])));
assert.ok(!only({points:[...plan().points,{k:'what',x:ta('Benefits 500 villages'),p:1,q:'Mission works'}]},'points').some(p=>/500/.test(p.x[0])));
assert.equal(t.checkStory(plan({title:ta('Approval for 99 projects')}),pages,{}).story,null);
// Parts that make no stated total are not shown, and the model is told why.
{const x=plain(t.checkStory(plan({tables:[{t:ta('Who pays'),kind:'funding',rows:[{n:ta('State'),crore:9.45,p:2,q:'State share of Rs.9.45 crore'},{n:ta('State again'),crore:9.45,p:2,q:'State share of Rs.9.45 crore'}]}]}),pages,{amount:105000000}));assert.equal(x.story.tables.length,0);assert.match(x.wrong[0],/18\.900 crore/)}
// The kind of approval must stand in the document. A saved plan is put right without asking the model.
assert.equal(only({},'status')[0],'Administrative sanction issued');assert.equal(only({status:ta('Administrative and Financial sanction issued')},'status'),undefined);assert.equal(only({status:['Order issued','நிர்வாக மற்றும் நிதி அனுமதி']},'status'),undefined);
{const saved=f=>JSON.parse(fs.readFileSync('data/documents/'+f+'.json','utf8')).text;assert.equal(t.approvalStated(ta('Administrative sanction issued'),saved('go-msme-a-40-ms-2026')[0].text),false);
 const x=plain(t.settleStory({title:['Sports Plus Centres, விளையாட்டு மையங்கள்','விளையாட்டு மையங்கள்'],status:ta('Administrative and Financial sanction issued'),numbers:[]},saved('go-schedu-e-226-2026')));assert.equal(x.title[0],'Sports Plus Centres');assert.ok(x.status);
 assert.equal(plain(t.settleStory({title:ta('Fund'),status:['நிர்வாக அனுமதி','நிர்வாக அனுமதி']},saved('go-schedu-e-226-2026'))).status,undefined);assert.equal(plain(t.settleStory({title:ta('Fund,'),status:ta('Administrative sanction issued')},saved('go-msme-a-40-ms-2026'))).status,undefined)}
assert.equal(only({title:['Approval for 20 projects, 20 பணிகள்','20 பணிகள்']},'title')[0],'Approval for 20 projects');
// The job: a saved plan of the earlier rules is corrected, stored under the new mark, and costs nothing.
{const text=[{page:1,method:'ocr',text:'Sanction of Rs.5 crore for the year.'}],row={n:1,id:'go-a',k:0,grp:'o',kind:'go',ref:'G.O.(Ms) No.1',dept:'Water',title:'x',date:'2026-12-01',source:'https://x/a.pdf',archive:'',origin:'portal',extra:JSON.stringify({story:{of:'abc',title:ta('Fund,'),status:ta('Administrative sanction issued'),numbers:[],tables:[],points:[]}})};let kept,sql='';
 const env={AI:{run:()=>{throw Error('asked again')}},ASSETS:{fetch:async q=>{const u=String(q.url||q);return new Response(u.includes('index.json')?JSON.stringify([{id:'go-a',hash:'abc',file:'a.json'}]):JSON.stringify({id:'go-a',source:row.source,pages:text}))}},DB:{prepare:s=>({bind:(...a)=>({all:async()=>{sql=s;return {results:[row]}},run:async()=>{kept=JSON.parse(a[0]);return {meta:{changes:1,rows_written:1}}}})})}};
 const x=await t.JOBS.read(env,{});assert.equal(kept.of,'abc-3');assert.equal(kept.title[0],'Fund');assert.equal(kept.status,undefined);assert.equal(JSON.parse(JSON.stringify(x.note)).units,0);assert.match(sql,/\|\|'-3'/)}
assert.ok(!t.orderText(pages).includes('Accountant General'));
// One reading when all holds, a second one when not; a reply that is no JSON gives nothing.
const env=(...replies)=>{const asked=[];return {asked,AI:{run:async(m,x)=>{asked.push(x);return {choices:[{message:{content:replies.shift()}}],usage:{neurons:40}}}}}};
{const e=env(JSON.stringify(plan())),x=await t.readOrder(e,pages,{amount:105000000});assert.equal(e.asked.length,1);assert.equal(x.units,40);assert.ok(x.story)}
{const e=env('sorry',JSON.stringify(plan())),x=await t.readOrder(e,pages,{});assert.equal(e.asked.length,2);assert.ok(x.story);assert.equal(x.units,80)}
{const x=await t.readOrder(env('no','no'),pages,{});assert.equal(x.story,null);assert.ok(x.why)}
// The day's free allowance is respected, and without the model the job rests.
{const day=new Date().toISOString().slice(0,10),full=await t.JOBS.read({AI:{}},{note:JSON.stringify({day,units:t.READ_UNITS})});assert.equal(full.same,true);assert.equal((await t.JOBS.read({},{})).same,true)}
// The card: figures, both tables, the condition, the source of the facts, and no line outside it.
for(const lang of [false,true]){const v=t.infographic({ref:'G.O.(D) No.1',title:'Announcement of the scheme – Construction of many works in several towns of the State – Administrative Sanction – Orders – Issued.',date:'2026-12-01',department:'Water',amount:105000000,amountKind:'administrative-sanction',source:'https://x/a.pdf',story:r.story},lang);
 assert.ok(v.includes('10.5'));assert.ok(v.includes('stroke-dasharray'));assert.ok(!v.includes('Announcement of the scheme'),'one subtitle only');assert.ok(v.includes(lang?'AI மூலம்':'read from the PDF by AI'));assert.ok(v.includes(lang?'பணி நிறைவு உறுதிப்படுத்தப்படவில்லை':'Completion not confirmed'));
 const bottom=+v.match(/viewBox="0 0 1080 (\d+)"/)[1];for(const m of v.matchAll(/<text x="([\d.]+)" y="(\d+)"/g))assert.ok(+m[1]>=0&&+m[1]<=1080&&+m[2]<bottom,m[0])}
// Texts for the reader: unchanged ones are not written again, the day has a limit, old files go.
{const dir=fs.mkdtempSync(os.tmpdir()+'/read-'),long='Government order text. '.repeat(30),one=(id,text=long,today='2026-12-29',most=2)=>publishText({id,source:'https://x/'+id+'.pdf'},[{page:1,method:'text',text}],{dir,today,most});
 assert.equal(one('A 1'),true);assert.equal(one('A 1'),false);assert.equal(one('B'),true);assert.equal(one('C'),false,'the day is full');assert.equal(one('D','short','2026-12-30'),false);assert.equal(one('C',long,'2026-12-30'),true);
 assert.equal(clearOld({dir,today:'2027-01-09'}),2);assert.deepEqual(JSON.parse(fs.readFileSync(dir+'/index.json','utf8')).map(x=>x.id),['C']);assert.deepEqual(fs.readdirSync(dir).sort(),['c.json','index.json']);fs.rmSync(dir,{recursive:true})}
// Replaying priority texts must not roll back a direct read, revive expired files or overwrite another ID.
{
  const root=fs.mkdtempSync(os.tmpdir()+'/read-history-'),dir=root+'/read',today='2026-12-29',opts={dir,today};
  const text=[{page:1,text:'A source paragraph. '.repeat(24)}],source='https://cms.tn.gov.in/a.pdf';
  const one=(id,rev='2')=>publishText({id,rev,source},text,opts);
  const rows=()=>JSON.parse(fs.readFileSync(dir+'/index.json','utf8'));
  try{
    fs.mkdirSync(root+'/docs');
    const save=(id,read_on)=>fs.writeFileSync(root+'/docs/'+id+'.json',JSON.stringify({id,read_on,text,source:source+'?old',rev:'1'}));
    save('go-a-b',today);save('go-expired','2026-12-01');
    for(const id of ['go-a-b','go-a_b','index','a'.repeat(101),'a'.repeat(100)+'b'])assert.equal(one(id),true);
    assert.equal(fromSaved(root+'/docs',opts),0);
    assert.equal(new Set(rows().map(x=>x.file)).size,5);
    for(const x of rows()){
      const body=JSON.parse(fs.readFileSync(dir+'/'+x.file,'utf8'));
      assert.equal(body.id,x.id);assert.equal(body.rev,'2');assert.equal(body.source,source);
    }
    assert.equal(one('go-a-b','3'),true,'same URL, new revision');
    fs.unlinkSync(dir+'/go-a-b.json');
    fs.writeFileSync(root+'/docs/go-a-b.json',JSON.stringify({id:'go-a-b',read_on:today,text,source,rev:'3'}));
    const manifest=rows();
    assert.equal(fromSaved(root+'/docs',opts),1,'repair missing file using an identical saved copy');
    assert.deepEqual(rows(),manifest);
    assert.equal(clearOld({dir,today:'2027-01-09'}),5);
    assert.equal(fromSaved(root+'/docs',{dir,today:'2027-01-09'}),0);
    assert.deepEqual(rows(),[]);
  }finally{fs.rmSync(root,{recursive:true,force:true})}
}
console.log('Reader checks passed');
{ // The document's own word for the main figure: a project cost is not called "Amount sanctioned". Without such a word the label stays.
  const r={ref:'G.O.(4D) No.43',title:'Construction of 3279 dwelling units at a total project cost of Rs.77682.64 lakh – Administrative Sanction – Orders',date:'2026-11-11',amount:7768264000,amountKind:'sanction',recordType:'go'},story=l=>({title:['Homes','வீடுகள்'],subtitle:['Homes','வீடுகள்'],status:['Administrative sanction accorded','நிர்வாக ஒப்புதல்'],numbers:[{v:null,rs:7768264000,l,p:5}],tables:[],points:[]});
  const cost=l=>[false,true].map(lang=>t.infographic({...r,story:story(l)},lang));
  let [en,ta]=cost(['Total project cost','மொத்த திட்டச் செலவு']);assert.ok(en.includes('>Total project cost<')&&!en.includes('>Amount sanctioned<'));assert.ok(ta.includes('மொத்த திட்டச் செலவு'));assert.equal(en.split('776.83 crore').length,2,'the figure is shown once');
  [en]=cost(['Sanctioned sum','ஒப்புதல் தொகை']);assert.ok(en.includes('>Amount sanctioned<')&&!en.includes('>Sanctioned sum<'));
}
