// Attribution, ranking and infographic rules.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const c=vm.createContext({});vm.runInContext(fs.readFileSync('src/shared.js','utf8')+';globalThis.t={TERMS,PARTIES,PRIORITY,inOffice,officeText,govRanges,citedDate,priorityOf,topicOf,revision,infographic,AMOUNT_KINDS,emWidth}',c);const t=c.t;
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
for(const ta of [false,true])for(const r of [{ref:'G.O.(Ms) No.1',title:'<b>"A" & B</b> '+'மிக நீளமான தலைப்பு கொண்ட அரசாணை '.repeat(12),department:'Finance',date:'2026-10-28',amount:5e7,recordType:'go'},{tender_id:'2026_X_1_1',title:'Road work',organisation:'Highways',status:'awarded',published_at:'2021-04-01',award_date:'2021-06-01',award_winner:'Firm',award_amount:100000,value_inr:120000}]){const v=t.infographic(r,ta);assert.ok(!/<b>|undefined|null|NaN/.test(v),v.match(/.{30}(undefined|null|NaN).{30}/)?.[0]);for(const m of v.matchAll(/<text x="(\d+)" y="(\d+)" font-size="(\d+)"[^>]*>([^<]*)</g))assert.ok(+m[1]+t.emWidth(m[4].replace(/&amp;/g,'&').replace(/&(lt|gt|quot);/g,'"'))*m[3]<=1085&&+m[2]<=1340,m[0])}
// The infographic names the kind of amount as the record page does; without a known kind, and for tenders, its own label stays.
for(const ta of [false,true]){const label=x=>t.infographic({ref:'G.O. 1',title:'Work',date:'2026-10-28',amount:5e7,recordType:'go',...x},ta),kinds=Object.entries(t.AMOUNT_KINDS),neutral='>ஆணையில் குறிப்பிட்ட தொகை · Amount stated in the order<';assert.equal(kinds.length,8);
  for(const [k,[en,tamil]] of kinds){const v=label({amountKind:k});assert.ok(v.includes('>'+tamil+' · '+en+'<'),k);assert.ok(!v.includes(neutral),k)}
  for(const k of [undefined,'other'])assert.ok(label({amountKind:k}).includes(neutral));
  assert.ok(label({tender_id:'2026_X_1_1',status:'live',value_inr:5,amountKind:'sanction'}).includes('>ஒப்பந்த மதிப்பீடு · Tender estimate<'));assert.ok(!label({amount:null,amountKind:'sanction'}).includes('Amount sanctioned'))}
console.log('Shared rules checks passed');
