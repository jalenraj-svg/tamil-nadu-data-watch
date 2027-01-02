// Amounts, order numbers, award dates and duplicates, checked against real subjects and references from the official lists.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import {shared,server} from '../scripts/assemble.mjs';
const context=vm.createContext({URL,URLSearchParams,Date,console,btoa,atob,AbortSignal,Response,Request,crypto,TextEncoder,setTimeout,clearTimeout,PAGE:''});
vm.runInContext(shared()+server().replace(/^export default /m,()=>'const handler = ')+';globalThis.test={cleanGO,awardInfo,goKey,citedKey,isOrder,orderKey,sameOrder,sameListing,storeRecords,recheckRecords,shape,parseGoPage,gazetteRow,todayIST}',context);
const f=context.test,read=title=>{const a=f.cleanGO({title});return a.amountAmbiguous?'many':a.amount??null},kind=title=>f.cleanGO({title}).amountKind;
// Spellings, digits and units as the lists write them.
for(const [title,amount] of [
  ['for a sum of Rs.272 .18crore to take up works for 21 packages',2721800000],['at a cost of Rs.60/- lakhs - Administrative and Financial Sanction',6000000],['at a total cost of Rs.11,332.7/- lakhs under National Health Mission',1133270000],['Sanction for Rs.121.27 cores as share capital',1212700000],['Sanction of a sum of Rs.90.50 laksh as the second Installment',9050000],
  ['consolidated pay of Rs.75 000/- per month',null],['at a cost of Rs 895 4844 crore Ph I as ODR',null],['தொகை மொத்தம் ரூ.4565 720-க்கு நிதி ஒப்பளிப்பு',null],['2nd installment amount of Rs.486.690',null],['Orders Issued. (Erode Rs.480.02)',null],['Special Incentive at Rs.195 per Metric Tonne',195],['sale of milk at Rs.2.50 per litre',2.5],['for Rs.5,00,000/- lakhs of rupees',500000],
  ['Release of a sum of Rs .6.7 crore from the Fund',67000000],['at a cost of Rs.35, 17,500- - Sanctioned',3517500],['sanction for a sum of Rs.2,02,72, 120 being 40 percentage State Share',20272120],
  ['at a total cost of Rs.87.74 cre - Administrative Sanction',877400000],['Creation of Fund of Rs.1.50 cres',15000000],['at a total cost of Rs.57 00 crore during the year 2026-2027',570000000],['at a total cost of Rs 523 70 lakh during',52370000],
  ['An amount of Rs.2.50,00,000 to Tamil Virtual Academy',25000000],['for a sum of Rs.5,36,65740 - Orders',53665740],['for Rs.643,00,09,766 Approved',6430009766],['Sanction of Rs.5. crore towards',50000000],['for an amount of Rs.1000 lakh',100000000],
  ['at a total cost of 23.75 crore – Administrative and Financial Sanction',237500000],['at a cost of Rs. 12,00,00,000- Crores Sanctioned',120000000],['Rs.12,00,00,000 crores sanctioned',120000000],['grant of Rs.22,02,565.49- towards',2202565.49],['Sanction of Rs80000000 towards',80000000],
  ['தொகை மொத்தம் ரூ.77,18,340.00க்கு நிதி ஒப்பளிப்பு',7718340],['ரூ.5 கோடி நிதி ஒப்பளிப்பு',50000000],['உதவித் தொகை ரூ.2.5 லட்சம்',250000],['₹1.5 lakh crore investment',1500000000000],
  ['Planting 65 lakhs seedlings in 32 districts',null],['Vaccination of 5 lakh community dogs',null],['for the financial years 2022-2023',null],['Survey Numbers 412/1, 413/1',null],['Fmers 2026',null],['Sanction of Rs.1,00,00,00- under state fund',null]
])assert.equal(read(title),amount,title);
// Several figures: a stated total is used, everything else stays "many". Parts are never added up.
for(const [title,amount] of [
  ['Sanction of Rs.1987.754 Lakh (Rs.1049.756 Lakh and Rs.131.668 Lakh towards Capital Assets and Rs.806.33 Lakh for Grants-in-Aid)',198775400],['Sanction of Rs.21,23,00,000 (for package-I Rs.12,33,00,000 and for Package-II Rs.8,90,00,000)',212300000],
  ['at Rs.37,830- for 1,500 sq. ft. at the rate of Rs.25.22- per sq. ft., and Rs.1,50,000- (5,000 x Rs.30) for godown space, totaling Rs.1,87,830- – Orders',187830],['at an estimated cost of Rs 60 lakh for each Farm totally Rs18000000 Sanction',18000000],
  ['Allocation amounting to Rs. 14,20,104 for machinery – An amount of Rs. 14,20,104 sanctioned',1420104],['subsidy of Rs.20,000 each to 2000 workers - Sanction of expenditure Rs.4,00,00,000',40000000],['supply at the rate of Rs.2.00 per Kg - Sanction of Rs.8,53,94,954-',85394954],
  ['waiving an additional amount of Rs.953,05,60,000, so as to disburse the amount of Rs.40,000, to each of the 2,38,264 farmers',9530560000],
  ['Rs.10 crore and Rs.7 crore',"many"],['for two parts Rs.12 crore and Rs.8 crore and Rs.3 crore','many'],['Administrative Sanction of Rs.28.16 crores - Release of funds of Rs, 7.16 crores',"many"],['Sanction for a sum of Ps.1380.20 Crore and to release a sum of Rs.75.00 Crore','many'],
  ['cost of Rs.9.07 crore - Central Share Rs.2.50 Crore and State Share of Rs.1.67 Crore totally Rs.4.17 Crore','many'],['Sanction for Rs. 1,80,00,000 - Financial sanction of Rs. 1,00,00,00-','many'],
  ['Enhancement of rent from Rs.21, 850 to Rs.25,126 for three years','many'],['Revision of wage rate from Rs.336 to Rs.345 per person per day','many'],['உதவித் தொகையை ரூ.500 லிருந்து ரூ.600 ஆக உயர்த்தி','many']
])assert.equal(read(title),amount,title);
// What the figure is, only from the words beside it.
for(const [title,k] of [
  ['Dam works at an estimated cost of Rs.4.65 crore - Administrative Sanction - Accorded','estimate'],['component is estimated at a total cost of Rs.3.15 crore Administrative Sanction','estimate'],['Units at a cost of Rs.1.80 crore - Administrative Sanction - Orders','sanction'],['Financial sanction for a sum of Rs.22,89,00,000','sanction'],
  ['Sanction and release of a sum of Rs.10.24 crore towards operations','release'],['Release of balance sanctioned amount of Rs.1.35 crore','release'],['Revised Administrative Sanction for Rs.13,06,10,000 Accorded','revised'],['building at a total cost of Rs.53.39 crore – Revised administrative sanction – Accorded','revised'],
  ['Procurement exceeding Rs.10 lakh - Amendment','limit'],['a unit cost of Rs.2.40 lakh per house - Administrative sanction','mentioned'],['Sanction an amount of Rs.6,39,000 for each to five patients','mentioned'],['ஆய்வுக் கட்டணமாக ரூ.6,50,000 நிதி ஒப்பளிப்பு','sanction'],
  ['Based on the press release of the Chief Minister, waiving the loan outstanding amount of Rs.5,932.23 crore',undefined],['Release of report on works at a cost of Rs.5 lakh',undefined],['Funds of Rs.45.50 Crore for enhancing infrastructure',undefined],['funds provided in Budget Estimates 2025-2026 to the tune of Rs.37 crore',undefined],
  ['projects at a cost of Rs.8 crore - By the Common Project Sanctioning and Monitoring Committee',undefined],['with one time lease amount of Rs.82,27,41,475',undefined]
])assert.equal(kind(title),k,title);
assert.equal(f.cleanGO({title:'Rs.5 crore and Rs.7 crore'}).amountKind,undefined);
const row=x=>({id:'a',grp:'o',kind:'go',ref:'G.O.(Ms) No.1',dept:'Finance',title:'Financial sanction for a sum of Rs.5 crore',date:'2026-01-01',amount:50000000,source:'s',archive:'a',origin:'portal',...x});
assert.equal(f.shape(row({})).amountKind,'sanction');assert.ok(!('amountKind' in f.shape(row({amount:5}))),'no label when the stored figure is not the one in the subject');assert.ok(!('amountKind' in f.shape(row({title:'Rules',amount:null}))));
assert.equal(f.shape(row({extra:'{"amount":109}'})).amount,50000000,'an old automatic reading does not replace the figure in the subject');
// A saved caption with letters of another script is shown without them.
{const r=row({}),rev=f.shape(r).rev,x=f.shape({...r,extra:JSON.stringify({story:{rev,of:'h',title:['A','அ'],numbers:[{l:['Sanction','2026-2027年度 நிதி அனுமதி'],p:1}]}})},true);assert.equal(x.story.numbers[0].l[1],'2026-2027 நிதி அனுமதி');assert.equal(x.story.of,undefined)}
// Order references.
for(const [ref,key] of [['G.O.(Ms).No.45','ms-45'],['G.O Ms. .No. 9','ms-9'],['G.0.(Ms).No.030','ms-30'],['GO(D) No 7','d-7'],['G.O.(4D) No. 45','4d-45'],['Go.2D.94','2d-94'],['G.O. (2-D) No. 9','2d-9'],['Go.Ms.No85','ms-85'],['G.O.(Ms) N0.12','ms-12'],['G.O. No.Ms. 102','ms-102'],['G. O. (Rt.) No.3','rt-3'],['G.O 238','x-238'],
  ['G.O.(Ms).No. 12/2026','ms-12'],['G.O.(Ms).No.33,Municipal Administration(ME.3)Department','ms-33'],['G.O.(D) No. 5 Dated: 1.2.2026','d-5'],['அரசாணை (நிலை) எண். 166','ms-166'],['அரசாணை(நிலை)எண். 109','ms-109'],['அரசாணை (நி) எண். 105','ms-105'],['அரசாணை (டி) எண்.72','d-72']])assert.equal(f.goKey(ref,'2026'),key+'-2026',ref);
for(const ref of ['Letter (Ms) No.9/FR-9','Police Note No.SC/1/2026','W.P. No.9 of 9','அரசாணை(3ப)எண். 03'])assert.equal(f.goKey(ref,'2026'),null,ref);
assert.ok(f.isOrder('அரசாணை (நிலை) எண். 1')&&f.isOrder('G.O 5')&&!f.isOrder('Letter No.5'));
for(const [text,year,key] of [
  ['Notification No. II(2)/FIN/(c)/2009.--G.O. Ms. No. 4, Finance (Salaries), 6th January 2009, Margazhi 22, Thiruvalluvar Aandu-2039.','2009','ms-4-2009'],['G.O. Ms. No. 140, Environment and Forests (FR4), 27th November 2008.','2009','ms-140-2008'],
  ['--G.O. 1(D) No. 217, Higher Education','2009','1d-217-2009'],['G.O.(M.s) No.279,Revenue, 9th June 2010.','2010','ms-279-2010'],['G.O. (1D), No. 28, 20th February 2012','2012','1d-28-2012'],['G.O, Ms. No. 63, 29th June 2017','2017','ms-63-2017'],['G.O.Ms. No.: 345, 12th July 2020','2020','ms-345-2020'],['--G.O. No.Ms. 102, 14th December 2022.','2023','ms-102-2022'],
  ['S.O. Ms. No. 1, Legislative Assembly','2009',null],['G.O. No. 9, Finance (Salaries)','2009',null],['G.O.No.SS.I/9-9/2009, Public','2009',null]])assert.equal(f.citedKey(text,year),key,text);
// Award dates: only the award field, a real day, not in the future, not before the closing time.
const date=x=>f.awardInfo(x).award_date;
assert.equal(date({awarded_at:'2026-02-28T10:00:00',closing_at:'2026-02-28T09:00:00'}),'2026-02-28T10:00:00');assert.equal(date({awarded_at:'2026-02-30'}),null,'30 February does not exist');
assert.equal(date({awarded_at:'2025-07-12T12:21:07',closing_at:'2026-09-07T16:59:00'}),null);assert.equal(date({awarded_at:'2026-02-28T10:00:00',closing_at:'2026-02-28T15:00:00'}),null,'earlier on the closing day');assert.equal(date({awarded_at:'2026-02-28',closing_at:'2026-02-28T15:00:00'}),'2026-02-28');
for(const awarded_at of ['','NA','28-02-2026','2026-13-01',20260228,{},null])assert.equal(date({awarded_at,published_at:'2026-01-01',updated_at:'2026-01-02',opening_at:'2026-01-03'}),null);
assert.equal(date({awarded_at:new Date(Date.now()+3*86400000).toISOString()}),null);assert.equal(date({awarded_at:f.todayIST()}),f.todayIST());assert.equal(date({awarded_at:'2026-01-02',closing_at:20260101}),'2026-01-02');
assert.equal(f.awardInfo({value_inr:9,bids:[{status:'Accepted-AOC',bidder:'A',awarded_value_inr:1},{status:'Accepted-AOC',bidder:'B',awarded_value_inr:2}]}).award_amount,null,'amounts of several winners are not added up');assert.equal(f.awardInfo({award_value_inr:'n/a',value_inr:5}).award_amount,null);
// Duplicates, with the real SQL.
const sql=new DatabaseSync(':memory:');for(const m of ['0000_cache','0002_records','0003_change_dates','0004_integrity'])sql.exec(fs.readFileSync('drizzle/'+m+'.sql','utf8'));
const stmt=(q,args=[])=>({bind:(...a)=>stmt(q,a),async all(){const n=()=>sql.prepare('SELECT total_changes() c').get().c,b=n(),results=/^\s*SELECT/i.test(q)?sql.prepare(q).all(...args):(sql.prepare(q).run(...args),[]);return {results,meta:{rows_written:n()-b}}}}),env={DB:{prepare:q=>stmt(q),batch:async l=>{const o=[];for(const s of l)o.push(await s.all());return o}}};
const one=(q,...a)=>sql.prepare(q).get(...a),order=(id,ref,title,date='2025-06-25',x={})=>{const {dept='Health and Family Welfare'}=x;return {id,alt:id+'x',grp:'o',kind:'go',ref,dept,title,date,amount:null,amb:null,source:'https://cms.tn.gov.in/'+id+'.pdf',archive:'list',origin:'portal',go_key:f.goKey(ref,date.slice(0,4)),...x}};
const posts='Establishment Revival for two temporary posts and Further Continuance for 57 temporary posts',list=()=>[order('d662','G.O.(D).No.662',posts),order('ms662','G.O.(Ms)No.662',posts+' - '),order('ms663','G.O.(Ms)No.663',posts),order('ms662b','G.O.(Ms)No.662',posts,'2025-06-26'),order('other','G.O.(Ms)No.662',posts,'2025-06-25',{dept:'Law'}),
  order('d15','G.O.(D) No.15','Lease deed'),order('d15b','G.O.(D) No.15','Pension'),order('y6','G.O 6','PMSS-Fee-Concession','2012'),order('f6','G.O 6','PMSS- Fee concession','2012-01-09'),order('y6b','G.O 6','PMSS-Fee-Concession','2013'),order('q25','G.O 25','Board of Examinations Fee revision','2018-07-19'),order('r25','Go.2D.25','Exam Remuneration Revised','2018-07-19')];
let s=await f.storeRecords(env,list());
assert.equal(s.duplicates,2);assert.equal(s.added,10);for(const [copy,main] of [['ms662','d662'],['f6','y6']]){assert.equal(one('SELECT id FROM aliases WHERE old_id=?',copy).id,main);assert.equal(one('SELECT count(*) c FROM record_sources WHERE record_id=?',main).c,1)}
for(const id of ['ms663','ms662b','other','d15','d15b','y6b','q25','r25'])assert.ok(one('SELECT 1 x FROM records WHERE id=?',id),id+' stays a record of its own');
s=await f.storeRecords(env,list());assert.equal(s.writes,0,'the same list again writes nothing');assert.equal(s.added,0);
// A second list read later finds the stored order as well.
s=await f.storeRecords(env,[order('late','G.O.(2D).No.663',posts)]);assert.equal(s.duplicates,1);
// A corrected subject without an amount does not keep the old figure.
await f.storeRecords(env,[order('m1','G.O.(Ms)No.900','Sanction of Rs.5 crore for roads','2025-07-01',{amount:50000000})]);await f.storeRecords(env,[order('m1','G.O.(Ms)No.900','Guidelines for roads','2025-07-01')]);assert.equal(one("SELECT amount a FROM records WHERE id='m1'").a,null);
// Repair of rows stored under older rules: derived fields only, copies are linked and not deleted, and a second run writes nothing.
const add=(id,x)=>{const r={...order(id,'G.O.(Ms)No.1','Old row','2024-01-01'),added_at:'x',ukey:null,go_ref:null,...x},c=['id','grp','kind','ref','dept','title','date','amount','amb','source','archive','origin','go_key','go_ref','ukey','added_at'];sql.prepare('INSERT INTO records('+c+') VALUES('+c.map(()=>'?')+')').run(...c.map(k=>r[k]??null))};
add('o1',{title:'Works at a cost of Rs.87.74 cre - Administrative Sanction',amount:87.74});add('o2',{ref:'அரசாணை (நிலை) எண். 166',kind:'letter',go_key:null,title:'சட்டத்துறை',dept:'Law'});
add('o3',{ref:'G.O.(Rt) No.15',go_key:'rt-15-2024',title:posts,ukey:'a'});add('o4',{ref:'G.O.(Ms) No.15',go_key:'ms-15-2024',title:posts,ukey:'b'});add('o5',{ref:'G.O 7',go_key:'x-7-2024',title:posts,date:'2024'});add('o6',{ref:'G.O 7',go_key:'x-7-2024',title:posts,date:'2024-03-01'});
add('g1',{grp:'g',kind:'extraordinary',go_ref:'G.O. Ms. No. 4, Finance, 6th January 2024, Thiruvalluvar Aandu-2055.',go_key:'ms-4-2055'});add('g2',{grp:'g',kind:'extraordinary',go_ref:'Notification '.repeat(24).slice(0,300).padEnd(300,'x'),go_key:'ms-74-2024'});
// #163: the list is unchanged, but the parser now understands the unit.
const reread=()=>order('reread','G.O.(Ms) No.910','Sanction of Rs.2.90/- lakh for settlement of bills','2015-03-02',{amount:290000});
add('reread',{...reread(),amount:2.9});
assert.equal((await f.storeRecords(env,[reread()])).updated,1);
assert.equal(one("SELECT amount FROM records WHERE id='reread'").amount,290000);
assert.deepEqual(JSON.parse(one("SELECT before FROM revisions WHERE record_id='reread'").before),{amount:2.9});
assert.equal((await f.storeRecords(env,[reread()])).writes,0);
const total=one('SELECT count(*) c FROM records').c,facts=()=>JSON.stringify(sql.prepare('SELECT id,ref,dept,title,date,source,archive,go_ref,added_at,changed_at FROM records ORDER BY n').all()),was=facts();
let at=0,done=false,writes=0;while(!done){const r=await f.recheckRecords(env,at,4);at=r.next;done=r.done;writes+=r.writes}
assert.ok(writes>0);assert.equal(facts(),was,'official facts are untouched');assert.equal(one('SELECT count(*) c FROM records').c,total);const get=(id,k)=>one('SELECT '+k+' v FROM records WHERE id=?',id).v;
assert.equal(get('o1','amount'),877400000);assert.equal(get('o2','kind'),'go');assert.equal(get('o2','ukey'),'law|ms-166-2024|2024-01-01');assert.equal(get('o4','same_as'),'o3');assert.equal(get('o3','same_as'),null);assert.equal(get('o5','same_as'),'o6','the full date stays');assert.equal(get('g1','go_key'),'ms-4-2024');assert.equal(get('g2','go_key'),'ms-74-2024','a shortened citation keeps its key');
at=0;done=false;writes=0;while(!done){const r=await f.recheckRecords(env,at,4);at=r.next;done=r.done;writes+=r.writes}assert.equal(writes,0,'repeating the repair writes nothing');
console.log('Accuracy checks passed');
// An old figure and its replacement: neither is the amount of the order. A following count of people is not a new figure.
for(const title of ['Monthly pension of Rs.500/- - enhanced to Rs.750/- per month - Orders issued.','Financial Assistance from Rs.15,000/- to 50,000/- and income limit from Rs.24,000/- to Rs.48,000/- - Orders issued.','Maximum subsidy Rs.75,000/- to 1,25,000/- under the programme','Ceiling limit from Rs.1.00 lakh to 2.00lakh – Orders'])assert.equal(read(title),'many',title);
assert.equal(read('Share Capital Assistance of Rs.2,500/- each to 1,000 women members'),2500);assert.equal(read('Grant of Rs.5,00,000/- to 12 schools'),500000);
assert.equal(read('Enhancement of allowance from Rs.1000/- to Rs.1500/- per month – sanction of funds Rs.1,29,78,000/- - Orders'),12978000);
