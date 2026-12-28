// The same records through every door, in every order: the Worker's own reading of two official lists, a file in the import inbox, the same file
// under another name, other spellings of the links, a third-party copy and an order cited by the Gazette. Expected each time: one main record,
// every source link kept, and nothing written when all of it comes again.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {shared,server} from '../scripts/assemble.mjs';
const w=await import('data:text/javascript;base64,'+Buffer.from('const PAGE="";\n'+shared()+server()+'\nexport {JOBS,storeRecords,recheckRecords,linkKey,goPage,inboxProblem,SITES}').toString('base64'));
const schema=fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort().map(f=>fs.readFileSync('drizzle/'+f,'utf8')).join('\n');
const open=()=>{const db=new DatabaseSync(':memory:');db.exec(schema);const n=()=>db.prepare('SELECT total_changes() c').get().c;
  const stmt=(q,a=[])=>({bind:(...x)=>stmt(q,x),async run(){const b=n(),s=db.prepare(q),results=/^\s*(SELECT|WITH)/i.test(q)?s.all(...a):(s.run(...a),[]);return {results,meta:{rows_written:n()-b}}},all(){return this.run()},async first(){return (await this.run()).results[0]??null}});
  return {db,env:{DB:{prepare:q=>stmt(q),batch:async l=>{const o=[];for(const s of l)o.push(await s.run());return o}},ASSETS:{fetch:async r=>new Response(assets[new URL(r.url).pathname])}}}};
// Three orders of the Environment department, as the portal, the Board's own page and the others show them.
const DEPT='Environment, Climate Change and Forests',GO='https://cms.tn.gov.in/cms_migrated/document/GO/',list=w.goPage(8,2025);
const orders=[['91','13','06','Environment - Restoration of Pallikaranai marsh land - Sanction of funds - Orders issued.','envt_e_91_ms_2025'],['92','14','06','Climate Change Mission - District offices - Creation of posts','envt e 92 ms 2025'],['93','15','07','Pollution control - Common effluent treatment plants at Tiruppur - Subsidy','envt_t_93_ms_2025']];
const portal='<html>'+orders.map(([n,d,m,t,f])=>`<div class="row go-list"><b>${d}-${m}-2025</b><h4 class="event-name"><a href='${GO}${encodeURI(f)}.pdf'>G.O.(Ms) No.${n}</a></h4><p class="event-detail">${t}</p></div>`).join('')+`<a href='go.php?year=${btoa('2025')}'>`;
const board='<table>'+orders.map(([n,d,m,t])=>`<tr><td>1</td><td>G.O (Ms).No:${n}</td><td>${d}/${m}/2025</td><td>${t}</td><td><a href="../PDF/a/GONo${n}_${d}625.pdf">View</a></td></tr>`).join('')+'</table>';
globalThis.fetch=async u=>new Response(/tnpcb/.test(u)?board:portal);
const row=([n,d,m,t,f],x)=>({id:'go-'+f.replace(/ /g,'-').replace(/_/g,'-'),grp:'o',kind:'go',ref:'G.O.(Ms) No.'+n,dept:DEPT,title:t,date:`2025-${m}-${d}`,source:GO+encodeURI(f)+'.pdf',archive:list,origin:'portal',...x});
const spelled=[f=>GO.replace('https://cms','http://www.cms')+encodeURI(f)+'.pdf',f=>GO+f+'.pdf',f=>GO+encodeURI(f)+'.pdf/'];
const files={file:orders.map(o=>row(o)),spelling:orders.map((o,i)=>row(o,{id:'go-inbox-'+o[0],ref:'G.O. (Ms.) No. '+o[0],source:spelled[i](o[4])})),third:orders.map(o=>row(o,{id:o[0]==='91'?row(o).id:'index-'+o[0],origin:'index',dept:'Not stated',archive:'https://www.tamilnadudata.org/go/'+o[0]})),
  dte:orders.map(o=>row(o,{id:'go-dte-'+o[0],origin:'dte',dept:'Technical Education (Directorate)',source:'https://dte.tn.gov.in/uploads/gos/6/'+o[0]+'.pdf',archive:'https://dte.tn.gov.in/Govt_orders'})),
  cited:orders.map(o=>row(o,{id:'cited-'+o[0],kind:'cited',origin:'gazette',dept:'Environment',source:'https://stationeryprinting.tn.gov.in/e/'+o[0]+'.pdf',archive:'https://stationeryprinting.tn.gov.in/a'}))};
for(const l of Object.values(files))for(const r of l)assert.equal(w.inboxProblem(r),null);
const assets={};for(const k in files)assets['/import/'+k+'.json']=JSON.stringify(files[k]);assets['/import/again.json']=JSON.stringify([...files.file].reverse());
const inbox=k=>env=>w.JOBS.import(env,{part:k+'.json'}),doors={portal:env=>w.JOBS.go(env,{part:'8',year:2025,label:DEPT}),board:env=>w.JOBS.site(env,{part:'tnpcb'}),...Object.fromEntries(['file','again','spelling','third','dte','cited'].map(k=>[k,inbox(k)]))};
const perms=l=>l.length<2?[l]:l.flatMap((x,i)=>perms([...l.slice(0,i),...l.slice(i+1)]).map(p=>[x,...p]));
const problems=new Map(),wanted=o=>[GO+encodeURI(o[4])+'.pdf',`https://tnpcb.gov.in/PDF/a/GONo${o[0]}_${o[1]}625.pdf`,'https://www.tamilnadudata.org/go/'+o[0],'https://dte.tn.gov.in/uploads/gos/6/'+o[0]+'.pdf','https://stationeryprinting.tn.gov.in/e/'+o[0]+'.pdf'].map(w.linkKey).sort();
const check=async names=>{const x=open(),bad=t=>problems.set(t,problems.get(t)||names.join(' > '));
  for(const n of names)await doors[n](x.env);
  const mains=x.db.prepare('SELECT * FROM records WHERE same_as IS NULL ORDER BY date').all();if(mains.length!==3)bad('main records '+mains.length);
  else for(const [i,m] of mains.entries()){const links=[m.source,...x.db.prepare('SELECT source s FROM record_sources WHERE record_id=?').all(m.id).map(r=>r.s)].map(w.linkKey).sort(),own=x.db.prepare("SELECT archive a FROM record_sources WHERE record_id=? AND origin='index'").all(m.id).map(r=>w.linkKey(r.a)),want=wanted(orders[i]).filter(l=>/cms/.test(l)?names.some(n=>/portal|file|again|spelling|third/.test(n)):names.includes(/tnpcb/.test(l)?'board':/tamilnadudata/.test(l)?'third':/dte/.test(l)?'dte':'cited'));
    const lost=want.filter(l=>!links.includes(l)&&!own.includes(l));if(lost.length)bad('lost '+lost.map(l=>l.split('/')[0]));if(new Set(links).size!==links.length)bad('link twice '+links.find((l,i)=>links.indexOf(l)!==i).split('/')[0]);if(m.dept!==DEPT&&names.some(n=>n!=='dte'&&n!=='third'&&n!=='cited'))bad('department '+m.dept);if(m.origin==='index')bad('third party is main')}
  for(const r of x.db.prepare('SELECT a.id FROM records a JOIN records b ON b.id=a.same_as WHERE b.same_as IS NOT NULL').all())bad('copy of a copy '+r.id.split('-')[0]);
  const dump=()=>JSON.stringify(['records','record_sources','aliases','revisions'].map(t=>x.db.prepare('SELECT * FROM '+t).all())),before=dump();let writes=0;
  for(const n of names){const s=await doors[n](x.env);writes+=s.writes||0}
  if(writes)bad('second pass writes');if(dump()!==before)bad('second pass changes')};
let runs=0;const all=Object.keys(doors);
// Every pair and three in every order; and a spread of the 40,320 orders of all eight.
for(const a of all)for(const b of all)for(const c of all)if(new Set([a,b,c]).size===3){await check([a,b,c]);runs++}
const full=perms(all);for(let i=0;i<full.length;i+=+process.env.STEP||331){await check(full[i]);runs++}
// Entries without an order number, or with only a year: a letter, an order dated by year, an Act and a Gazette notice, each under other addresses and
// spellings and from another list. Both orders, and all three together.
const base={letter:row(orders[0],{id:'go-letter-9',kind:'letter',ref:'Letter No.9/A1',title:'Guidelines for rainwater harvesting structures in schools',source:GO+'letter%209.pdf'}),year:row(orders[0],{id:'go-envt-e-77',ref:'G.O.(Ms) No.77',title:'Planting of trees along state highways in all districts',source:GO+'envt_e_77.pdf',date:'2019'}),
  act:row(orders[0],{id:'act-act35-2020',grp:'d',kind:'act',ref:'Act or notification, 2020',dept:'Not stated',title:'Public Safety Measures Amendment Act, 2020',date:'2020',source:'https://cms.tn.gov.in/cms_migrated/document/act_notification/act35_2020.pdf'}),
  notice:row(orders[0],{id:'gazette-extra-2015-03-31-76-PartIV-1',grp:'g',kind:'extraordinary',ref:'Extraordinary Gazette 76 · Part IV',dept:'Law',title:'Bill on inland fisheries of the State',date:'2015-03-31',issue:76,source:'https://stationeryprinting.tn.gov.in/e/76.pdf',archive:'https://stationeryprinting.tn.gov.in/a',origin:'gazette'})};
for(const [k,b] of Object.entries(base)){const same={...b,source:b.source.replace('https://','http://www.')+'/'},third={...b,id:'index-'+k,origin:'index',archive:'https://www.tamilnadudata.org/'+k},site={...b,id:b.id.replace(/^(go|act)-/,'go-dte-'),origin:'dte',archive:'https://dte.tn.gov.in/Govt_orders'},l=k==='notice'?{b,same,third}:{b,same,third,site};
  for(const order of perms(Object.keys(l))){const x=open(),put=async n=>(await w.storeRecords(x.env,[{...l[n]}])).writes;for(const n of order)await put(n);const m=x.db.prepare('SELECT * FROM records WHERE same_as IS NULL').all(),at=k+': '+order.join(' > ');
    assert.equal(m.length,1,at);assert.notEqual(m[0].origin,'index',at);const kept=x.db.prepare('SELECT source s,archive a FROM record_sources').all().flatMap(r=>[r.s,r.a]);assert.ok(kept.includes(third.archive)||m[0].archive===third.archive,at+' lost the third party page');
    let again=0;for(const n of order)again+=await put(n);assert.equal(again,0,at+' writes again');runs++}}
assert.deepEqual([...problems],[]);
console.log('Every door, every order: '+runs+' sequences passed');
