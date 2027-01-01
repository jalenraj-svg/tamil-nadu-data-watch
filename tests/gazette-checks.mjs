// Extraordinary Gazette entries compared with their own PDFs: what counts as the same, what counts as a certain difference, and how the results reach a page.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {server,shared} from '../scripts/assemble.mjs';
import {checkDocument,gazetteHeading,rules} from '../scripts/check-documents.mjs';
import {lineOf,stateOf,yearsFor,main} from '../scripts/check-gazette.mjs';
const t=rules(),page=(head,body='Part II\nNotifications or Orders\nPlanning Area of Hosur notified under the Town and Country Planning Act')=>[{page:1,method:'text',text:'GOVERNMENT OF TAMIL NADU [R. Dis. No. 197/2009.\nTAMIL NADU GOVERNMENT GAZETTE\nEXTRAORDINARY\n'+head+'\n'+body}],
  entry=(o={})=>({id:'gazette-extra-2023-08-25-320-PartII-1',ref:'Extraordinary Gazette 320 · Part II',title:'Planning Area of Hosur notified',date:'2023-08-25',amount:null,edition:'extraordinary',recordType:'gazette',issueNumber:320,source:'https://stationeryprinting.tn.gov.in/extraordinary/2023/320.pdf',...o}),
  facts=(head,o,body)=>{const c=checkDocument(entry(o),page(head,body),t);return [c.s,c.f.ref,c.f.date,c.docRef,c.docDate].filter(Boolean).join(' ')};
// Every way in which real headings are printed confirms the list.
for(const [head,no,date] of [['No. 320] CHENNAI, FRIDAY, AUGUST 25, 2023',320,'2023-08-25'],['No.363 CHENNAI, MONDAY, DECMBER 2, 2010',363,'2010-12-02'],['100] CHENNAI, THURSDAY, APRIL 12, 2012',100,'2012-04-12'],['No. 125] CHENNAI, FRIDAY, 20, JUNE 2014',125,'2014-06-20'],['No. 276] CHENNAI, FRIDAY 11, JUNE, 2021',276,'2021-06-11'],['No.296] CHENNAI, WEDNESDAY, JUNE 30 2021',296,'2021-06-30'],['No. 13] CHENNAI, TUESDAY 10, JANUARY 2023',13,'2023-01-10'],['No. 298] 000033 CHENNAI, FRIDAY, OCTOBER 1, 2010',298,'2010-10-01'],['No. 128-A] CHENNAI, THURSDAY, MAY 17, 2012',128,'2012-05-17'],['No. 182] CHENNAI, FRIDAY, ARRIL 25, 2025',182,'2025-04-25'],['No. 161 chennai, wednesday, april 3, 2019',161,'2019-04-03'],['No.466l CHENNAI, MONDAY NOVEMBER 9,2020',466,'2020-11-09'],['No. 55] ªê¡¬ù, Mò£ö‚Aö¬ñ, HŠóõK 7, 2019',55,'2019-02-07'],['No. 12] சென்னை, வெள்ளிக்கிழமை, ஜனவரி 2, 2026',12,'2026-01-02']]){const h=gazetteHeading(page(head)[0].text);assert.deepEqual([h.no,h.date],[no,date],head)}
assert.equal(facts('No. 320] CHENNAI, FRIDAY, AUGUST 25, 2023'),'official ok ok');
// A difference is stated only when the heading is certain.
assert.equal(facts('No. 320] CHENNAI, FRIDAY, AUGUST 25, 2023',{date:'2023-09-25'}),'conflict ok differs 2023-08-25');
assert.equal(facts('No. 318] CHENNAI, FRIDAY, AUGUST 25, 2023'),'conflict differs ok Extraordinary Gazette 318');
assert.equal(facts('No. 320] CHENNAI, MONDAY, AUGUST 25, 2023',{date:'2023-09-25'}),'partial ok missing','the day of the week does not fit: a misprint in the document');
assert.equal(facts('No. 320] CHENNAI, FRIDAY, AUGIST 25, 2023',{date:'2023-09-25'}),'partial ok missing','a misspelt month proves nothing');
assert.equal(facts('No. 11] CHENNAI, MONDAY, AUGUST 25, 2023'),'partial missing ok');assert.equal(facts('No. 3 2] CHENNAI, FRIDAY, AUGUST 25, 2023'),'partial missing ok','digits that stand apart');
assert.equal(facts('No. 320] CHENNAI, garbled\nMinisterial order dated 07-08-2006'),'partial ok missing','a date further down is not the date of the issue');
{const c=checkDocument(entry({date:'2023-09-25'}),page('No. 320] CHENNAI, FRIDAY, AUGUST 25, 2023').map(p=>({...p,method:'ocr'})),t);assert.equal(c.s,'partial','a recognised scan can be misread')}
// "Bills (English)" says nothing by itself: the number and name of the Bill beside it must be there.
const bill={title:'Bills (Enlish)',goReference:'L.A.Bill No. 3 of 2011—Tamil Nadu Municipal Laws (Amendment) Act.'},bills='Tamil Nadu Bills\nNo. 3 of 2011—Tamil Nadu Municipal Laws (Amendment) Act',head='No. 320] CHENNAI, FRIDAY, AUGUST 25, 2023';
assert.equal(facts(head,bill,bills),'official ok ok');assert.equal(facts(head,bill,bills.replace('No. 3','No. 4')),'partial ok ok');assert.equal(facts(head,{...bill,title:'Bills (Tamil)'},'â‡ 3/2011—îI›ï£´ ïèó£†Cò„ ê†ìƒèœ'),'partial ok ok','a Tamil Bill cannot confirm an English name');
// Lines: short, and read back the same by the Worker.
const context=vm.createContext({URL,URLSearchParams,Response,Request,TextEncoder,btoa,atob,console,setTimeout,crypto,fetch,AbortSignal});context.PAGE='';vm.runInContext(shared()+server().replace(/^export default /m,()=>'const handler = ')+';globalThis.t={withGazetteChecks,gazetteKey,gazetteTally,gazetteFiles,shape}',context);const w=context.t;
const row={id:entry().id,grp:'g',kind:'extraordinary',ref:entry().ref,dept:'Housing',title:entry().title,date:'2023-08-25',source:entry().source,issue:320,origin:'gazette',extra:null},key=w.gazetteKey(w.shape(row)),line=c=>lineOf(row.id,key,'2026-12-29',c),ok={s:'official',m:'text',f:{ref:'ok',date:'ok',amount:'none',subject:'ok'}};
assert.equal(line(ok),row.id+'|'+key+'|2026-12-29|t|oono');assert.equal(line({s:'conflict',m:'text',f:{...ok.f,ref:'differs'},docRef:'Extraordinary Gazette 318'}).split('|').slice(4).join('|'),'dono||Extraordinary Gazette 318');
assert.deepEqual([line(ok),line({...ok,f:{...ok.f,subject:'missing'}}),line({...ok,f:{...ok.f,date:'differs'}}),line({s:'unread',why:'HTTP 404'}),line({s:'unread',why:'none'}).replace(/none$/,'timed out')].map(stateOf),['official','partial','conflict','unread','unread']);
const show=async(text,r=row,status=200)=>{let asked=0;for(const k in w.gazetteFiles)delete w.gazetteFiles[k];const env={ASSETS:{fetch:async()=>{asked++;return new Response(text,{status})}}},l=await w.withGazetteChecks(env,[w.shape(r),w.shape({...r,id:'other'})]);await w.withGazetteChecks(env,[w.shape(r)]);assert.equal(asked,1,'one file, read once');assert.equal(l[1].verification.status,'listed');return l[0].verification};
let v=await show('a|b|c\n'+line(ok)+'\n');assert.equal(v.status,'official');assert.deepEqual({...v.facts},{ref:'ok',date:'ok',amount:'none',subject:'ok'});assert.equal(v.checkedAt,'2026-12-29');
v=await show(line({s:'conflict',m:'text',f:{...ok.f,date:'differs'},docDate:'2023-08-26'}));assert.deepEqual([v.status,v.documentDate],['conflict','2023-08-26']);
assert.equal((await show(line(ok),{...row,title:'Another subject'})).status,'listed','a changed entry is no longer verified');assert.equal((await show(line(ok),{...row,dept:'HOUSING DEPT'})).status,'official');
assert.equal((await show(line({s:'unread',why:'HTTP 404'}))).status,'listed');assert.equal((await show('',row,404)).status,'listed');
assert.equal((await show('',{...row,extra:JSON.stringify({check:{s:'read',rev:w.shape(row).rev,on:'2026-12-28',m:'text',f:ok.f}})},404)).status,'listed','an earlier comparison under the old rules is not shown');
{const env={ASSETS:{fetch:async()=>Response.json({total:{official:5,partial:2,conflict:1,unread:1}})}};delete w.gazetteFiles['index.json'];assert.equal((await w.gazetteTally(env,12)).waiting,3);delete w.gazetteFiles['index.json'];assert.deepEqual({...await w.gazetteTally({ASSETS:{fetch:async()=>{throw Error('down')}}},12)},{waiting:12})}
// Each night: this year, and one earlier year in turn.
{const seen=new Set();for(let d=0;d<17;d++){const y=yearsFor('new',new Date(Date.UTC(2026,5,1+d)).toISOString().slice(0,10));assert.equal(y[0],'2026');seen.add(y[1])}assert.equal(seen.size,17);assert.deepEqual(yearsFor('2015,2016','2026-01-01'),['2015','2016'])}
{ // The run itself, with stand-ins for the site and the PDF tool: known entries are not fetched again, a dead link waits, a silent site leaves no trace.
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gz-')),PATH=process.env.PATH,real=globalThis.fetch,log=console.log,wait=globalThis.setTimeout;fs.mkdirSync(dir+'/bin');fs.writeFileSync(dir+'/bin/pdftotext','#!/bin/sh\nprintf "No. 320] CHENNAI, FRIDAY, AUGUST 25, 2023\\nPlanning Area of Hosur notified\\f"\n',{mode:0o755});
  const pdf=n=>'https://stationeryprinting.tn.gov.in/extraordinary/2023/'+n+'.pdf',list=[entry(),entry({id:'gazette-b',source:pdf('dead')}),entry({id:'gazette-c',source:pdf('slow')}),entry({id:'gazette-d',source:'https://elsewhere.example/x.pdf'})];let got=[];
  try{process.env.PATH=dir+'/bin:'+PATH;console.log=()=>{};globalThis.setTimeout=(f,ms,...a)=>wait(f,0,...a);
    globalThis.fetch=async u=>{u=String(u);if(u.includes('/api/records'))return Response.json({results:list});got.push(u.split('/').pop());return u.includes('dead')?new Response('',{status:404}):u.includes('slow')?new Response('',{status:503}):new Response('%PDF-1.4')};
    const go=()=>main(['2023','--static='+dir+'/out']),read=()=>fs.readFileSync(dir+'/out/2023.txt','utf8');
    const all=list.splice(0);await go();assert.ok(!fs.existsSync(dir+'/out/2023.txt'),'a year with no entries has no file');list.push(...all);
    await go();assert.deepEqual(got,['320.pdf','dead.pdf','slow.pdf']);assert.deepEqual(read().trim().split('\n').map(l=>l.split('|')[0]+' '+stateOf(l)),['gazette-b unread','gazette-extra-2023-08-25-320-PartII-1 official']);
    assert.deepEqual(JSON.parse(fs.readFileSync(dir+'/out/index.json','utf8')).total,{official:1,partial:0,conflict:0,unread:1});
    const before=read();got=[];await go();assert.deepEqual(got,['slow.pdf'],'only what is still open');assert.equal(read(),before);
    fs.writeFileSync(dir+'/out/2023.txt',before.replace(/\|\d{4}-\d\d-\d\d\|-\|/,'|2020-01-01|-|'));list[0]={...list[0],title:'Planning Area of Hosur changed'};got=[];await go();assert.deepEqual(got,['320.pdf','dead.pdf','slow.pdf'],'a changed entry and an old failure are read again');
    fs.writeFileSync(dir+'/out/2023.txt',read().replace(/2026-\d\d-\d\d(?=\|-)|\d{4}-\d\d-\d\d(?=\|-)/,'2020-01-01').replace('|HTTP 404','|not legible'));got=[];await go();assert.deepEqual(got,['slow.pdf'],'a document that was read is not read twice');
  }finally{process.env.PATH=PATH;globalThis.fetch=real;console.log=log;globalThis.setTimeout=wait;process.exitCode=0;fs.rmSync(dir,{recursive:true,force:true})}
}
{ // The published files: one valid line for each entry, in order, and totals that agree.
  const dir='public/checks/gazette/',sum={official:0,partial:0,conflict:0,unread:0};let n=0;
  for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.txt'))){let last='';for(const l of fs.readFileSync(dir+f,'utf8').trimEnd().split('\n')){assert.match(l,/^gazette-extra-[^|\s]+\|[0-9a-f]{12}\|\d{4}-\d\d-\d\d\|(?:[to]\|[odmn]{4}(?:\|(?:\d{4}-\d\d-\d\d)?(?:\|Extraordinary Gazette \d+)?)?|-\|[^|]+)$/);const id=l.split('|')[0];assert.ok(id>last&&id.startsWith('gazette-extra-'+f.slice(0,4)),id);last=id;assert.equal(/^o\|.*d/.test(l.split('|').slice(3,5).join('|')),false,'no difference from a scan');sum[stateOf(l)]++;n++}}
  assert.deepEqual(JSON.parse(fs.readFileSync(dir+'index.json','utf8')).total,sum);console.log('Gazette comparisons checked: '+n)}
