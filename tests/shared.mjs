// Attribution, ranking and infographic rules.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const c=vm.createContext({});vm.runInContext(fs.readFileSync('src/shared.js','utf8')+';globalThis.t={TERMS,PARTIES,PRIORITY,inOffice,officeText,govRanges,citedDate,priorityOf,topicOf,revision,infographic,AMOUNT_KINDS,emWidth,cmOnDate,infographicOfficeDay,CM_NAMES,CM_PORTRAITS}',c);const t=c.t;
for(const [d,x] of [['1965-03-01','inc'],['1967-03-05','inc'],['1976-06-01','pr'],['1979-01-01','aiadmk'],['1988-06-01','pr'],['1996-05-12','aiadmk'],['1996-05-14','dmk'],['2011-05-15','dmk'],['2021-05-06','aiadmk'],['2021-05-08','dmk'],['2026-05-09','dmk'],['2026-05-11','tvk']])assert.equal(t.inOffice(d).term.party,x,d);
for(const x of t.TERMS.slice(1))assert.equal(t.inOffice(x.from).change,true);
assert.ok(t.TERMS.every((x,i)=>!i||x.from>t.TERMS[i-1].from));assert.equal(t.inOffice(null),null);assert.equal(t.inOffice('not a date'),null);assert.equal(t.officeText(''),'Not established');
assert.equal(t.citedDate('G.O. (Ms) No.164, Finance, dated 28th October 2026'),'2026-10-28');assert.equal(t.citedDate('G.O.Ms.No.3 dt 05.02.2019'),'2019-02-05');assert.equal(t.citedDate('G.O. 12 of 2020'),null);assert.equal(t.citedDate('31.02.2020'),null);
// The rule book never looks at dates or parties: the same subject scores the same under any government.
const s={title:'New drinking water scheme for all districts at Rs.1200 crore',amount:1.2e10};
const scores=t.TERMS.map(x=>t.priorityOf({...s,date:x.from,department:'Water Resources'}).score);assert.equal(new Set(scores).size,1);assert.ok(scores[0]>=5);
assert.ok(!/dmk|tvk|aiadmk|congress|inOffice|r\.date/i.test(fs.readFileSync('src/shared.js','utf8').split('const PRIORITY=')[1].split('function revision')[0]));
assert.ok(t.priorityOf({title:'Estt - Continuance of 80 temporary posts'}).score<0);
const pts=x=>t.priorityOf({title:x}).score;assert.ok(pts('Usilampatti Municipality - Under Section-52(1) of the Tamil Nadu Urban Local Bodies Act, 1998, Mrs. K. Name, Council Chairperson')<0);assert.equal(pts('BILL No. 9 of 2021—The Bharathiar University (Amendment) Bill'),2);assert.ok(t.priorityOf({title:'Declaration of 24 Districts as affected by Drought - Rs.1000 Crores',amount:1e10}).score>=6);
const maws='Municipal Administration and Water Supply';assert.equal(t.topicOf({title:'Strengthening of 125 road works',department:maws})[0],'road');assert.equal(t.topicOf({title:'Financial year 2026-27 - Approval of 23 projects in various Municipalities and Corporations',department:maws})[0],'works');assert.equal(t.topicOf({title:'Orders issued',department:'Health and Family Welfare'})[0],'health');assert.equal(t.topicOf({})[0],'public');
// Different facts give a different revision; the same facts do not.
assert.equal(t.revision(s),t.revision({...s}));assert.notEqual(t.revision(s),t.revision({...s,amount:1}));
for(const ta of [false,true])for(const r of [{ref:'G.O.(Ms) No.1',title:'<b>"A" & B</b> '+'மிக நீளமான தலைப்பு கொண்ட அரசாணை '.repeat(12),department:'Finance',date:'2026-10-28',amount:5e7,recordType:'go'},{tender_id:'2026_X_1_1',title:'Road work',organisation:'Highways',status:'awarded',published_at:'2021-04-01',award_date:'2021-06-01',award_winner:'Firm',award_amount:100000,value_inr:120000}]){const v=t.infographic(r,ta);const markup=v.replace(/data:image\/jpeg;base64,[A-Za-z0-9+/=]+/g,"[portrait]");assert.ok(!/<b>|undefined|null|NaN/.test(markup),markup.match(/.{30}(undefined|null|NaN).{30}/)?.[0]);for(const m of v.matchAll(/<text x="(\d+)" y="(\d+)" font-size="(\d+)"[^>]*>([^<]*)</g))assert.ok(+m[1]+t.emWidth(m[4].replace(/&amp;/g,'&').replace(/&(lt|gt|quot);/g,'"'))*m[3]<=1085&&+m[2]<=1340,m[0])}
// The infographic names the kind of amount as the record page does; without a known kind, and for tenders, its own label stays.
for(const ta of [false,true]){const label=x=>t.infographic({ref:'G.O. 1',title:'Work',date:'2026-10-28',amount:5e7,recordType:'go',...x},ta),kinds=Object.entries(t.AMOUNT_KINDS),neutral='>ஆணையில் குறிப்பிட்ட தொகை · Amount stated in the order<';assert.equal(kinds.length,8);
  for(const [k,[en,tamil]] of kinds){const v=label({amountKind:k});assert.ok(v.includes('>'+tamil+' · '+en+'<'),k);assert.ok(!v.includes(neutral),k)}
  for(const k of [undefined,'other'])assert.ok(label({amountKind:k}).includes(neutral));
  assert.ok(label({tender_id:'2026_X_1_1',status:'live',value_inr:5,amountKind:'sanction'}).includes('>ஒப்பந்த மதிப்பீடு · Tender estimate<'));assert.ok(!label({amount:null,amountKind:'sanction'}).includes('Amount sanctioned'))}
// Portraits never follow the party alone. In particular, OPS has three non-consecutive terms.
for(const [date,id] of [['1953-01-01','rajaji'],['1956-01-01','kamaraj'],['1965-01-01','bhaktavatsalam'],['1968-01-01','annadurai'],['1969-02-05','nedunchezhiyan'],['1970-01-01','karunanidhi'],['1978-01-01','mgr'],['1988-01-15','janaki'],['1995-01-01','jayalalithaa'],['2001-12-01','ops'],['2009-01-01','karunanidhi'],['2014-01-01','jayalalithaa'],['2014-10-01','ops'],['2015-09-01','jayalalithaa'],['2017-01-01','ops'],['2018-01-01','eps'],['2023-01-01','stalin'],['2026-06-01','vijay']]) assert.equal(t.cmOnDate(date)?.id,id,date);
for(const date of [null,'2026','2026-02-30','2026-05-10','2021-05-07','2014-09-28','2016-12-05','2016-12-06','1988-06-01','1976-06-01','3000-01-01'])assert.equal(t.cmOnDate(date),null,String(date));
for(const [id,photo] of Object.entries(t.CM_PORTRAITS)){assert.ok(t.CM_NAMES[id]);assert.ok(photo.startsWith('data:image/jpeg;base64,'));assert.ok(Buffer.from(photo.split(',')[1],'base64').length<10000)}
const tender={tender_id:'2021_X_1_1',title:'Road work',published_at:'2021-04-01',closing_at:'2021-04-30',status:'live'};
for(const ta of [false,true]){
 const invite=t.infographic(tender,ta),award=t.infographic({...tender,status:'awarded',award_date:'2021-06-01'},ta);
 assert.ok(invite.includes(t.CM_PORTRAITS.eps));assert.ok(!invite.includes(t.CM_PORTRAITS.stalin));
 assert.ok(award.includes(t.CM_PORTRAITS.stalin));assert.ok(!award.includes(t.CM_PORTRAITS.eps));
 const late=t.infographic({...tender,status:'awarded',published_at:'2026-12-01',award_date:'2024-03-01'},ta);assert.ok(late.includes(t.CM_PORTRAITS.stalin));assert.ok(!late.includes(t.CM_PORTRAITS.vijay));
 const cancelled=t.infographic({...tender,status:'cancelled',published_at:'2026-12-01',cancelled_at:'2024-03-01'},ta);assert.ok(cancelled.includes(t.CM_PORTRAITS.stalin));
 for(const r of [{...tender,status:'awarded',award_date:null},{...tender,status:'awarded',award_date:'2021-04-10'},{...tender,closing_at:'2021-03-01'}, {ref:'G.O. 1',title:'Order',date:'2026-05-10'}, {ref:'Act',title:'Act',date:'2026-07-01',documentRecord:true}])assert.ok(!t.infographic(r,ta).includes('data:image/jpeg;base64,'));
 const g=t.infographic({gazette:true,title:'Gazette',date:'2015-01-10'},ta);assert.ok(!g.includes('data:image/jpeg;base64,'));for(const word of t.CM_NAMES.ops[ta?1:0].split(' '))assert.ok(g.includes(word),word);
 for(const [date,id] of [['2009-01-01','karunanidhi'],['2015-09-01','jayalalithaa'],['2018-01-01','eps'],['2023-01-01','stalin'],['2026-06-01','vijay']]){const g=t.infographic({gazette:true,title:'Gazette',date},ta);assert.ok(g.includes(t.CM_PORTRAITS[id]));assert.ok(g.includes('width="128" height="128"'));for(const m of g.matchAll(/<text x="(\d+)" y="(\d+)" font-size="(\d+)"[^>]*>([^<]*)</g))assert.ok(+m[1]+t.emWidth(m[4])*m[3]<=1085&&+m[2]<=1340,m[0])}
}
console.log('Shared rules and portrait checks passed');
