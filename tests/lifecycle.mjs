// Cancelled tenders that came back: strict pairs, the day on the official notice, and what the page says about them.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {spawnSync} from 'node:child_process';
import {shared,server} from '../scripts/assemble.mjs';
const title='CUDDALORE CORPORATION - Maintenance of Entire Corporation higher secondary school building',row=(id,pub,x={})=>({id,org:'MAWS||Cuddalore Municipality',title,ref:'ROC.NO.292/2026/E1',est:6300000,pub:pub+'T14:00:00',cancelled:false,...x});
const run=rows=>{const p=spawnSync('python3',['-B','scripts/tender-lifecycle.py','pairs'],{input:JSON.stringify(rows),encoding:'utf8'});assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout)},gone={cancelled:true};
{ // The real case: the replacement of 728036_1 is 729520_2. 729520_1 is another work of the same notice, whatever its number looks like.
  const lab={title:'CUDDALORE CORPORATION - Construction of Physics Lab at first floor of the school',est:3900000};
  assert.deepEqual(run([row('2026_MAWS_728036_1','2026-11-19',{...gone,title:title.replace(' - ',' -')}),row('2026_MAWS_729520_1','2026-11-23',lab),row('2026_MAWS_729520_2','2026-11-23')]),[[['2026_MAWS_728036_1','',''],['2026_MAWS_729520_2','s','re']]]);
  assert.deepEqual(run([row('A_1_1','2026-01-01',gone),row('A_1_2','2026-01-05',lab)]),[],'the number alone proves nothing');
}
{ const a=row('A','2026-01-01',gone),none=(b,why)=>assert.deepEqual(run([a,b]),[],why);
  none(row('B','2026-02-01',{org:'MAWS||Salem'}),'another office');none(row('B','2025-12-01'),'an earlier notice');none(row('B','2026-12-01'),'much later');none(row('B','2026-02-01',{ref:'X/99999',est:63000000}),'another file and ten times the estimate');none(row('B','2026-06-01',{ref:'X/99999',est:null}),'only a title, and late');
  assert.deepEqual(run([{...a,cancelled:false},row('B','2026-02-01')]),[],'the first was not cancelled');assert.deepEqual(run([{...a,title:'Supply of items'},row('B','2026-02-01',{title:'Supply of items'})]),[],'a short title');
  assert.deepEqual(run([a,row('B','2026-02-01',{ref:'X/99999',est:null})])[0][1],['B','p',''],'a title alone is only possible');assert.equal(run([a,row('B','2026-02-01',{ref:'X/99999'})])[0][1][2],'e');
  assert.deepEqual(run([a,row('B','2026-02-01'),row('C','2026-02-01')]),[],'two equal candidates');assert.deepEqual(run([a,row('A2','2026-01-01',gone),row('B','2026-02-01')]),[],'two cancelled ones for one replacement');
  assert.deepEqual(run([a,row('B','2026-02-01',gone),row('C','2026-03-01')]).map(c=>c.map(x=>x[0])),[['A','B','C']],'a chain');assert.deepEqual(run([a,...Array.from({length:9},(_,i)=>row('R'+i,'2026-02-0'+(i%9+1)))]),[],'a title used again and again');
}
// The published files: every pointer leads somewhere, and nothing private is in the texts.
const dir='public/data/tenders/life/',S=JSON.parse(fs.readFileSync(dir+'summary.json')),all={};let bytes=0;
const shard=id=>[...id].reduce((n,c)=>n+c.charCodeAt(0),0)%64;
for(let i=0;i<64;i++){const t=fs.readFileSync(dir+i+'.json','utf8');bytes=Math.max(bytes,t.length);for(const [k,v] of Object.entries(JSON.parse(t))){assert.equal(shard(k),i);all[k]=v}}
let strong=0,possible=0;assert.ok(bytes<120000);
for(const [k,v] of Object.entries(all)){if(v.f)assert.ok(all[v.f].c.some(x=>x[0]===k),k);if(v.c){assert.equal(v.c[0][0],k);assert.ok(v.c.length>1);v.c.forEach((x,i)=>{assert.ok(!i||x[3]>=v.c[i-1][3]&&/^[sp]$/.test(x[1]));if(i<v.c.length-1)assert.equal(x[5],1);if(i)x[1]==='s'?strong++:possible++})}
  if(v.n){assert.ok(!/[6-9]\d{9}|@/.test(v.n.text||''),k);assert.ok(!v.n.on||/^20\d\d-\d\d-\d\dT\d\d:\d\d$/.test(v.n.on),k)}}
assert.deepEqual([strong,possible],[S.strong,S.possible]);assert.deepEqual(all['2026_MAWS_728036_1'].c.map(x=>x[0]),['2026_MAWS_728036_1','2026_MAWS_729520_2']);
// The Worker: notices with their own time, and the history of the work.
const c=vm.createContext({URL,URLSearchParams,TextEncoder,btoa,atob,console:{...console,error(){}},Response,Request,Headers,crypto,AbortSignal,setTimeout,clearTimeout});vm.runInContext('const PAGE=\'<section id="home"></section><section id="detail" hidden></section>\';'+shared()+server().replace(/export default/,'globalThis.w=')+';globalThis.t={tenderDetail,tenderLife,cancelDay,placeName}',c);const t=c.t,plain=x=>JSON.parse(JSON.stringify(x));
const papers=[['Corrigendum: Date 2','Extension — 05-Dec-2026 12:05 AM'],['Corrigendum: Cancellation of Tender 1','Cancelled — by order — 20-Nov-2026 05:47 PM'],['NIT Document','NIT — 20-Nov-2026 05:47 PM'],['Corrigendum: Other 1','No time here']].map(([section,description],i)=>({section,description,filename:i+'.pdf',download_url:'https://tenders.reclaimchennai.city/doc/'+i}));
const D=plain(t.tenderDetail({documents:papers}));assert.deepEqual(D.notices.map(x=>[x.kind,x.at,x.title]),[['cancel','2026-11-20T17:47','Cancelled — by order'],['date','2026-12-05T00:05','Extension']]);assert.equal(D.cancel_notice_at,'2026-11-20T17:47');assert.equal(t.tenderDetail({documents:[]}).notices,undefined);
const env={ASSETS:{fetch:async r=>{const f='public'+new URL(r.url).pathname;return fs.existsSync(f)?new Response(fs.readFileSync(f)):new Response('',{status:404})}}};
const L=plain(await t.tenderLife(env,'2026_MAWS_729520_2'));assert.deepEqual(L.chain.map(x=>[x.id,x.cancelled,x.estimate]),[['2026_MAWS_728036_1',true,6300000],['2026_MAWS_729520_2',false,6300000]]);assert.equal(await t.tenderLife(env,'2026_NOBODY_1_1'),null);assert.equal(await t.tenderLife({ASSETS:{fetch:async()=>{throw Error('x')}}},'2026_MAWS_729520_2'),null,'the page works without it');
for(const [v,ok] of [['WORK',0],['works',0],['NA',0],['607001',0],['Salem',1],['TTPS',1],['Office of the BDO',1]])assert.equal(!!t.placeName(v),!!ok,v);
// The data address, the record page and the infographic give the same tender: one function makes it.
{ const raw={tender_id:'2026_MAWS_728036_1',title,short_name:'Cuddalore',organisation:'MAWS',status:'cancelled',published_at:'2021-01-05T10:00:00',closing_at:'2021-01-20T15:00:00',cancelled_at:'2026-08-30T05:00:00+00:00',bids:[],documents:[{section:'Corrigendum: Cancellation of Tender 1',description:'Cancelled — 10-Jan-2021 11:00 AM',filename:'c.pdf'}]};
  c.fetch=async()=>new Response(JSON.stringify(raw));const none={bind:()=>none,first:async()=>null,all:async()=>({results:[]}),run:async()=>({meta:{}})},E={...env,DB:{prepare:()=>none,batch:async a=>a.map(()=>({results:[]}))}},get=async p=>{const r=await c.w.fetch(new Request('https://site.test'+p),E,{waitUntil(){}});assert.equal(r.status,200,p);return r.text()};
  const api=JSON.parse(await get('/api/tender/2026_MAWS_728036_1')),page=JSON.parse((await get('/record/tender/2026_MAWS_728036_1')).match(/id="recordData">([\s\S]*?)<\/script>/)[1]).record,card=await get('/card/tender/2026_MAWS_728036_1.svg');
  assert.deepEqual(page,api);assert.equal(page.life.chain.length,2);assert.equal(page.cancel_notice_at,'2021-01-10T11:00');assert.ok(card.includes('10 January 2021')||/Palaniswami/.test(card),'the infographic uses the day on the notice');assert.ok(!/Joseph Vijay/.test(card));
  for(const f of ['main','routes'])assert.ok(!fs.readFileSync('src/server/'+f+'.js','utf8').includes("TENDER_API+'/tenders/'"),f+'.js must use fullTender');
}
// The page in both languages.
const els={},el=s=>els[s]??={dataset:{},style:{},hidden:false,innerHTML:'',textContent:'',remove(){},classList:{add(){},remove(){},toggle(){}},focus(){}};
const u=vm.createContext({console,setTimeout,clearTimeout,URL,encodeURIComponent,location:{origin:'https://site.test'},localStorage:{getItem:()=>null,setItem(){}},document:{querySelector:el,querySelectorAll:()=>[],documentElement:{}},fetch:async()=>({ok:true,json:async()=>({topics:{},records:{}})})});
vm.runInContext(shared()+['base','home','record','pictures','coverage'].map(f=>fs.readFileSync('src/ui/'+f+'.js','utf8')).join('')+";const orgName=o=>o;let lastBrowse=null;const GROUP={};globalThis.ui={sameWorkHtml,noticesHtml,lifecycle,noticeChanges,cancelText,cancelWhy,officeHtml,set:l=>{lang=l}}",u);const ui=u.ui;
const base={title,organisation:'MAWS',published_at:'2026-11-19T14:00:00',closing_at:'2026-12-07T15:00:00',portal_fields:{'Period Of Work(Days)':'180','Tender Value in ₹':'63,00,000','Tenderer Class':'II and above'},documents:[{filename:'BOQ_1.xls',sha256:'a'}]},old={...base,notices:D.notices,cancel_notice_at:D.cancel_notice_at,tender_id:'2026_MAWS_728036_1',status:'cancelled',cancelled_at:'2026-11-20T14:54:03+00:00',life:L},now={...base,tender_id:'2026_MAWS_729520_2',status:'closed',published_at:'2026-11-23T15:00:00',closing_at:'2026-12-09T15:30:00',life:L,portal_fields:{'Period Of Work(Days)':'90','Tender Value in ₹':'6300000','Tenderer Class':'II class'}};
for(const l of ['en','ta']){ui.set(l);for(const r of [old,now]){const h=ui.sameWorkHtml(r)+ui.noticesHtml(r)+ui.lifecycle(r);assert.ok(!/undefined|NaN|null/.test(h),h.slice(0,300));assert.ok(h.includes(r===old?'/record/tender/2026_MAWS_729520_2':'/record/tender/2026_MAWS_728036_1'))}}
ui.set('en');assert.ok(/invited again/.test(ui.sameWorkHtml(old))&&/invited before/.test(ui.sameWorkHtml(now))&&/No official notice states the link/.test(ui.sameWorkHtml(now)));assert.equal(ui.sameWorkHtml({...now,life:null}),'');
assert.deepEqual(plain(ui.noticeChanges(old,now)).rows.map(x=>[x[0][0],x[1],x[2]]),[['Period of work (days)','180','90'],['Class of contractor','II and above','II class'],['Days open for bids','18','16']]);assert.equal(ui.noticeChanges(old,now).boq,true);
// A day that the archive noticed years later is not shown as the day of the cancellation, nor as a stage of the government then in office.
const late={...base,published_at:'2021-01-05T10:00:00',closing_at:'2021-01-20T15:00:00',tender_id:'x',status:'cancelled',cancelled_at:'2026-08-30T05:00:00+00:00'};assert.ok(/Date not available/.test(ui.cancelText(late))&&!/2026/.test(ui.cancelText(late)));assert.ok(!/2026/.test(ui.officeHtml(late)));assert.ok(/Noticed by the archive/.test(ui.cancelText({...old,cancel_notice_at:null})));
for(const [k] of S.reasons)for(const l of ['en','ta']){ui.set(l);if(l==='ta')assert.ok(/[\u0B80-\u0BFF]/.test(ui.cancelWhy(k)),k)}
console.log('Tender history checks passed: '+strong+' very likely, '+possible+' possible');
