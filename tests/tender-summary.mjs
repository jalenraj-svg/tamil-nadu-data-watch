// Yearly tender counts from the archive's bulk file: the counting rules, the two saved files and the part of the coverage page that shows them.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import vm from 'node:vm';
import zlib from 'node:zlib';
import {shared} from '../scripts/assemble.mjs';
import {createHash} from 'node:crypto';
import {csv,summarise,PROBLEMS} from '../scripts/tender-summary.mjs';
import {refresh,entry} from '../scripts/refresh-tenders.mjs';
const all=async it=>{const l=[];for await(const x of it)l.push(x);return l};
{ // Quotes, commas and line breaks inside a field; a damaged line is counted, not guessed.
  const f=os.tmpdir()+'/tndw-'+process.pid+'.csv.gz';fs.writeFileSync(f,zlib.gzipSync('a,b\r\n"x ""q"", 1","l1\nl2"\r\n3,\r\n4\r\n5,"தமிழ்"'));
  assert.deepEqual(await all(csv(f)),[{a:'x "q", 1',b:'l1\nl2'},{a:'3',b:''},{unreadable:true},{a:'5',b:'தமிழ்'}]);fs.rmSync(f)}
const row=x=>({tender_id:'2025_A_1_1',organisation:'PWD||Salem',published_at:'2025-03-01T10:00:00',closing_at:'2025-03-10T15:00:00',opening_at:'2025-03-10T15:30:00',value_raw:'1,00,000',value_inr:'100000.0',emd_raw:'1,000',awarded_at:'',cancelled_at:'',corrigendum_count:'0',awarded_to:'SECRET FIRM',title:'SECRET TITLE',...x});
const rows=[row({}),row({tender_id:'2025_A_2_1',awarded_at:'2025-04-01T10:00:00',corrigendum_count:'2'}),row({tender_id:'2025_A_3_1',cancelled_at:'2026-01-01T00:00:00+00:00',value_raw:'0.00',value_inr:'0.0'}),
  row({tender_id:'2016_A_4_1',published_at:'2026-03-01T10:00:00',closing_at:'2016-03-10T15:00:00',value_raw:'NA',value_inr:''}),row({tender_id:'2026_B_5_1',organisation:'B  C||x',published_at:'',closing_at:'',opening_at:'',value_raw:'',value_inr:'',cancelled_at:'2026-01-01T00:00:00+00:00'}),
  row({tender_id:'2026_B_6_1',organisation:'B C',published_at:'2027-01-01T00:00:00',closing_at:'2028-02-01T00:00:00',opening_at:'2028-01-01T00:00:00',value_raw:'9',emd_raw:'500'}),row({tender_id:'2025_A_1_1',value_raw:'5,000',emd_raw:'5,000'}),{unreadable:true}];
const {summary:s,organisations:o}=await summarise(rows,'2026-12-26T13:55:10');
assert.deepEqual(s.totals,{all:7,awarded:1,cancelled:2,none:4,estimate:4,amended:1,openThen:1});assert.equal(s.undated.cancelled,1);assert.equal(s.repeated,1);assert.equal(s.unreadable,1);
assert.deepEqual(s.problems,{noPublished:1,future:1,oldNumber:2,closingFirst:1,openingFirst:1,longOpen:1,zeroEstimate:1,tinyEstimate:1,depositAbove:1,hugeEstimate:0});
assert.deepEqual(Object.keys(o.list),['B C','PWD']);assert.deepEqual(o.list.PWD,[[2025,4,1,1,2,3,1],[2026,1,0,0,1,0,0]],'₹0 and NA are not estimates');assert.ok(!JSON.stringify([s,o]).includes('SECRET'));

// The saved files agree with each other and hold nothing but counts and names of public bodies.
const read=f=>fs.readFileSync(new URL('../public/data/tenders/'+f,import.meta.url),'utf8'),S=JSON.parse(read('summary.json')),O=JSON.parse(read('organisations.json')),KEYS=['all','awarded','cancelled','none','estimate','amended'];
assert.ok(read('summary.json').length+read('organisations.json').length<1e6);assert.deepEqual(O.fields,['year',...KEYS]);assert.equal(S.made,O.made);
for(const x of [...S.years,S.undated,S.totals]){assert.equal(x.awarded+x.cancelled+x.none,x.all);assert.ok(x.estimate<=x.all&&x.amended<=x.all);if(x.months)assert.equal(x.months.reduce((a,b)=>a+b),x.all,'months of '+x.year)}
KEYS.forEach((k,i)=>{assert.equal(S.years.reduce((n,x)=>n+x[k],S.undated[k]),S.totals[k]);
  for(const x of [...S.years,{...S.undated,year:0}])assert.equal(Object.values(O.list).flat().filter(r=>r[0]===x.year).reduce((n,r)=>n+r[i+1],0),x[k],k+' of '+x.year)});
assert.equal(S.problems.noPublished,S.undated.all);assert.deepEqual(Object.keys(S.problems),PROBLEMS);

// The page: both languages, credit, status, reconciliation; silent when the file cannot be read.
const els={},el=q=>els[q]??={dataset:{},hidden:true,innerHTML:'',querySelector:x=>el(q+' '+x)};let fail=false,asked=[];
const c=vm.createContext({console,setTimeout,clearTimeout,URL,location:{origin:'https://site.test'},localStorage:{getItem:()=>null,setItem(){}},document:{querySelector:el,querySelectorAll:()=>[],documentElement:{}},fetch:async u=>{asked.push(u);if(fail)throw Error('offline');return {ok:true,text:async()=>read(u.split('/').pop())}}});
vm.runInContext(shared()+['base','filters','browse','coverage'].map(f=>fs.readFileSync('src/ui/'+f+'.js','utf8').replace(/^\$\(.*$/gm,'')).join('')+";globalThis.ui={loadTenderSummary,tenderOrgRows,tenderOrgPicker,tenderOrgLink,problems:TENDER_PROBLEMS,set:(l,p)=>{lang=l;currentPage=p}}",c);
const ui=c.ui,plain=h=>h.replace(/<[^>]+>/g,' ').replace(/\s+/g,' '),n=x=>x.toLocaleString('en-IN'),box=el('#tenderSummary');
assert.deepEqual([...ui.problems.map(p=>p[0])],PROBLEMS);for(const p of ui.problems)assert.ok(p.length===3&&/[\u0b80-\u0bff]/.test(p[2]),p[0]);
ui.set('en','home');await ui.loadTenderSummary(null);assert.ok(box.hidden,'nothing is drawn on another page');
ui.set('en','coverage');await ui.loadTenderSummary({all:763936,awarded:213865});let h=box.innerHTML;assert.ok(!box.hidden);
for(const x of [n(S.totals.all),n(S.undated.all),n(S.totals.all-S.undated.all),'7,63,936','2,13,865','Third-party sourced, pending verification','Reclaim Chennai','https://tenders.reclaimchennai.city/','No outcome recorded','Do not compare governments'])assert.ok(h.includes(x),x);
assert.ok(!/undefined|NaN|null/.test(h));assert.ok(!asked.some(u=>u.includes('organisations')),'the second file waits until it is opened');
const part=el('#tenderOrgs');part.open=true;part.querySelector('div select').value='PWD';await part.ontoggle();assert.ok(asked.at(-1).includes('organisations'));const t=el('#tenderOrgs div div').innerHTML;assert.ok(t.includes('<th scope="row">Total</th>')&&!/undefined|NaN/.test(t));
const org=ui.tenderOrgRows(O,'PWD');assert.equal(org.at(-1).all,O.list.PWD.reduce((a,r)=>a+r[1],0));assert.ok(!ui.tenderOrgPicker(O).includes('undefined'));
ui.set('ta','coverage');await ui.loadTenderSummary({all:763936,awarded:213865});h=plain(box.innerHTML);assert.match(h,/மூன்றாம் தரப்பு/);assert.ok(!/\b(the|not|and|from|of|with)\b/i.test(h),h.match(/.{30}\b(the|not|and|from|of|with)\b.{30}/i)?.[0]);
ui.set('en','coverage');await ui.loadTenderSummary({all:S.totals.all-S.undated.all,awarded:S.totals.awarded-S.undated.awarded});assert.match(box.innerHTML,/comes from the same file/);assert.ok(!box.innerHTML.includes('asked from the archive'));
assert.match(ui.tenderOrgLink('PWD'),/\?view=tenders&amp;org=PWD"/);assert.equal(ui.tenderOrgLink('TEST ORG'),'');
fail=true;box.hidden=true;await ui.loadTenderSummary(null);assert.ok(box.hidden);

{ // The weekly renewal: nothing is fetched while the hash is the same; a damaged, shrunken or differently built file changes nothing.
  const out=fs.mkdtempSync(os.tmpdir()+'/tndw-'),make=(n,at)=>{const h=Object.keys(row({})),body=zlib.gzipSync([h.join(),...Array.from({length:n},(_,i)=>Object.values(row({tender_id:'2025_A_'+i+'_1',value_raw:'100000',emd_raw:'1000'})).join())].join('\r\n')+'\r\n');
    return {body,m:{tables:[{table:'tenders',files:[{format:'csv.gz',url:'https://tenders.reclaimchennai.city/bulk/v1/tenders.csv.gz',rows:n,bytes:body.length,sha256:createHash('sha256').update(body).digest('hex'),generated_at:at}]}]}}};
  let now=make(100,'2026-12-26T08:25:10+00:00'),asked=[];const ask=async u=>{asked.push(u);return u.endsWith('.gz')?new Response(now.body):Response.json(now.m)},saved=()=>fs.readFileSync(out+'/summary.json','utf8');
  assert.equal(await refresh(out,ask),'renewed: 100 tenders');assert.equal(asked.length,2);assert.equal(JSON.parse(saved()).made,'2026-12-26T13:55:10');const first=saved();
  asked=[];assert.equal(await refresh(out,ask),'unchanged');assert.equal(asked.length,1);
  now=make(50,'2027-01-02T08:25:10+00:00');await assert.rejects(refresh(out,ask),/all fell from 100 to 50/);
  now=make(120,'2027-01-02T08:25:10+00:00');now.m.tables[0].files[0].rows=121;await assert.rejects(refresh(out,ask),/121 rows, 120/);
  now=make(120,'2027-01-02T08:25:10+00:00');now.body=now.body.subarray(0,-5);await assert.rejects(refresh(out,ask),/published hash/);assert.equal(saved(),first);
  now=make(120,'2027-01-02T08:25:10+00:00');now.m.tables[0].files[0].url='https://example.org/x.csv.gz';assert.throws(()=>entry(now.m),/changed its form/);
  now=make(120,'2027-01-02T08:25:10+00:00');assert.equal(await refresh(out,ask),'renewed: 120 tenders');fs.rmSync(out,{recursive:true})}
console.log('PASS yearly tender counts: rules, saved files, page and weekly renewal');
