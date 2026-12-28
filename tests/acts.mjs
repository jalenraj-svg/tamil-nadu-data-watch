// Tamil Nadu Acts: number and year from the file name, never a day; one Act stays one record, and a title alone never joins two.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import {server,shared} from '../scripts/assemble.mjs';
const c=vm.createContext({URL,URLSearchParams,Response,Request,TextEncoder,crypto,console,setTimeout,clearTimeout,AbortSignal,atob,btoa});
vm.runInContext('const PAGE="";'+(shared()+server()).replace(/export default/,'globalThis.worker=')+';globalThis.t={SITE_PARSERS,SOURCES,actNumber,sameAct,linkAct,inboxProblem,inboxRow,storeRecords,isThird}',c);const t=c.t,copy=x=>JSON.parse(JSON.stringify(x));
// Four rows as on prsindia.org, trimmed: three file-name forms, and a file without a number.
const at='https://prsindia.org/acts/states?state=Tamil+Nadu',row=(f,title)=>'<h3 class="file">\n<a href="/files/bills_acts/acts_states/tamil-nadu/'+f+'" title="'+title+'" data-pjax="0">'+title+'</a> </h3>';
const page=[row('2021/Act 5 of 2021 TN.pdf','The Dr. J. Jayalalithaa University Act, 2021'),row('2011/2011TN4.pdf','The Tamil Nadu Non-Resident Tamils&#039; Welfare Act, 2011'),row('1972/1972TN35.pdf','The Tamil Nadu Town and Country Planning Act, 1971'),row('1972/1972TN35.pdf','The same file again'),row('2012/notes.pdf','No number')].join('\n');
const p=copy(t.SITE_PARSERS.prs(page,at));assert.deepEqual([p.listed,p.skipped,p.records.length],[5,2,3]);
const [uni,nrt,town]=p.records;assert.deepEqual([uni.id,uni.ref,uni.date],['act-prs-2021-5','Act No. 5 of 2021','2021']);assert.equal(nrt.title,'The Tamil Nadu Non-Resident Tamils\' Welfare Act, 2011');
assert.equal(town.date,'1972','the year of the Act number, also when the short title names an earlier one');
for(const r of p.records){assert.equal(r.date.length,4,'no day is invented');assert.equal(t.inboxProblem(r),null);assert.ok(t.isThird(r))}assert.match(t.SOURCES.prs.licence,/CC BY 4\.0/);
// Identity.
const gaz=(n,title)=>({id:'gazette-extra-2021-02-25-123-PartIV--Section2-'+n,grp:'g',kind:'extraordinary',ref:'Extraordinary Gazette 123 · Part IV--Section 2',dept:'LAW',title,date:'2021-02-25',source:'https://stationeryprinting.tn.gov.in/extraordinary/2021/123_Ex_IV_2.pdf',archive:'https://stationeryprinting.tn.gov.in/extraordinary_gazette_details.php?id=MjAyMQ==',origin:'gazette'});
const act=(id,title,file,date)=>({id,grp:'d',kind:'act',ref:'Act or notification, '+date,dept:'Not stated',title,date,source:'https://cms.tn.gov.in/cms_migrated/document/act_notification/'+file,archive:'https://www.tn.gov.in/act_ordinances.php',origin:'portal'});
const five=gaz(6,'ACT No. 5 of 2021—The Dr. J. Jayalalitha University Act, 2021.'),four=gaz(5,'ACT No. 4 of 2021—The Tamil Nadu Panchayats (Amendment) Act, 2021.');
assert.equal(t.actNumber(five),'5-2021');assert.equal(t.actNumber(gaz(1,'Date of Coming Into Force of the Tamil Nadu University (Amendment) Act, 2012 (Act No. 20 of 2012)')),null,'a notice about an Act is not the Act');
assert.equal(t.actNumber(act('a','Studied in Tamil Medium Act, 2010','act40_2010_TN.pdf','2010')),'40-2010');assert.equal(t.actNumber(act('a','TN Act 28 of 2013 - TNVAT Act','x.pdf','2013')),'28-2013');assert.equal(t.actNumber(act('a','District Municipalities (Amendment) Ordinance 2004','Ordinance_7_of_2004.pdf','2004')),null);
const loka=act('act-lokayukta-act-2018','The Tamil Nadu Lokayukta Act, 2018','lokayukta_act_2018.pdf','2018'),prsLoka={...town,id:'act-prs-2018-33',ref:'Act No. 33 of 2018',title:'The Tamil Nadu Lokayukta Act, 2018',date:'2018'};
assert.equal(t.linkAct(prsLoka,[loka]),null,'an equal title without a number is not proof');assert.equal(t.linkAct({...uni,title:'The Tamil Nadu Panchayats (Amendment) Act, 2021'},[five,four]),null,'the subjects must agree too');
// Stored through the ordinary path: a known Act gains a link and keeps its official facts; a second import writes nothing.
const db=new DatabaseSync(':memory:');for(const f of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(fs.readFileSync('drizzle/'+f,'utf8'));
const stmt=(q,a=[])=>({bind:(...x)=>stmt(q,x),async run(){const n=()=>db.prepare('SELECT total_changes() c').get().c,b=n(),s=db.prepare(q),results=/^\s*(SELECT|WITH)/i.test(q)?s.all(...a):(s.run(...a),[]);return {results,meta:{rows_written:n()-b}}},all(){return this.run()},async first(){return (await this.run()).results[0]??null}}),env={DB:{prepare:q=>stmt(q),batch:async l=>{const o=[];for(const s of l)o.push(await s.run());return o}}};
await t.storeRecords(env,[five,four].map(t.inboxRow));const hand=()=>[t.linkAct(uni,[five,four]),nrt,town].map(r=>t.inboxRow(copy(r)));assert.equal(t.inboxProblem(hand()[0]),null);
const s=await t.storeRecords(env,hand());assert.deepEqual([s.added,s.duplicates,s.updated],[2,1,0]);
const main=db.prepare('SELECT * FROM records WHERE id=?').get(five.id),links=db.prepare('SELECT * FROM record_sources').all();assert.deepEqual([main.origin,main.title,main.date,main.source],['gazette',five.title,five.date,five.source]);
assert.equal(db.prepare('SELECT count(*) c FROM records').get().c,4);assert.deepEqual(links.map(x=>[x.record_id,x.source,x.origin]),[[five.id,uni.source,'prs']]);assert.equal((await t.storeRecords(env,hand())).writes,0,'the same rows again cost nothing');
console.log('Act checks passed');
