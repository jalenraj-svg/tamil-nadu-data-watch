// The words and the record page, drawn by the real interface code with a small stand-in for the browser page.
//
// One Tamil term for one idea. Use the left word; the words on the right must not appear in the interface files listed below.
//   idea                 term                          not
//   government order     அரசாணை                        -
//   tender               ஒப்பந்தப்புள்ளி                  ஒப்பந்த எண், ஒப்பந்தத் தளம், ஒப்பந்தத் தரவு (ஒப்பந்தம் alone is a contract)
//   award                ஒப்பந்த முடிவு                  -
//   awarded value        ஒப்பந்தத் தொகை                 வழங்கப்பட்ட தொகை
//   tender estimate      ஒப்பந்த மதிப்பீடு               -
//   bid, bidder          ஏலம், ஏலதாரர்                  -
//   bid deadline         ஏலக் கடைசித் தேதி              ஏலக்கடைசி தேதி, ஏலக் கடைசி நாள், ஏலக் கடைசி நேரம்
//   open (a tender)      திறந்துள்ளது                   செயலில்
//   archive              காப்பகம்                       சேமிப்பகம், சேமிப்புப் பதிவு
//   source, original     ஆதாரம், அசல்                  மூல ஆதாரம், மூல ஆவணம்
//   notification         அறிவிப்பு                       அறிவிக்கை
//   policy note          கொள்கை விளக்கக் குறிப்பு         கொள்கைக் குறிப்பு
//   government in office ஆட்சி                          -
//   try again            மீண்டும் முயலவும்               முயற்சிக்கவும்
//   search (button)      தேடுக                          தேடு
//   site is busy         நெரிசல்                        பிஸி
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {shared} from '../scripts/assemble.mjs';
const read=f=>fs.readFileSync('src/'+f,'utf8'),mine=['ui/base.js','ui/home.js','ui/record.js','ui/pictures.js','ui/coverage.js'],html=read('index.html').split('\n').filter(l=>!/^<header|^<section id="browse"/.test(l)).join('\n');
const forbidden=/ஒப்பந்த எண்|ஒப்பந்தத் தளம்|ஒப்பந்தத் தரவு|வழங்கப்பட்ட தொகை|ஏலக்கடைசி|ஏலக் கடைசி (நாள்|நேரம்)|செயலில்|சேமிப்பக|சேமிப்புப் பதிவு|மூல ஆ|அறிவிக்கை|கொள்கைக் குறிப்பு|முயற்சிக்க|'தேடு'|பிஸி/;
for(const [f,x] of [...mine.map(f=>[f,read(f)]),['index.html',html]])assert.equal(x.match(new RegExp('.{0,20}('+forbidden.source+').{0,20}'))?.[0],undefined,f+' uses another Tamil word for a term in the table');

// The page stand-in: each selector gives one object that keeps what is written to it.
const els={},el=s=>els[s]??={dataset:{},style:{},hidden:false,innerHTML:'',textContent:'',remove(){},classList:{add(){},remove(){}},focus(){}};
const c=vm.createContext({console,setTimeout,clearTimeout,URL,encodeURIComponent,location:{origin:'https://site.test'},localStorage:{getItem:()=>null,setItem(){}},document:{querySelector:el,querySelectorAll:()=>[],documentElement:{}},fetch:async u=>({ok:true,json:async()=>u==='/dead-links.json'?JSON.parse(fs.readFileSync('public/dead-links.json','utf8')):{topics:{},records:{}}})});
vm.runInContext(shared()+mine.map(read).join('')+";const orgName=o=>o;const amendmentHtml=()=>'',recordTools=()=>'',wireRecord=()=>{},remembered=()=>'',marked=esc,mine={districts:[]},followLabel=()=>'';let entry={},lastBrowse=null;const GROUP={};globalThis.ui={words,metaLine,amountLabel,AMOUNT_KINDS,priorityItem,card,caption,brief,WHY,explain,PRIORITY,VERIFIED,verifiedLabel,loadSources,downloadRecords,set:(l,r)=>{lang=l;currentPage='detail';currentRecord=r},draw:renderDetail}",c);
const ui=c.ui,text=h=>h.replace(/<[^>]+>/g,' ').replace(/\s+/g,' '),draw=async(l,r)=>{ui.set(l,r);await ui.draw();return els['#detail'].innerHTML};
{
  const board=vm.runInContext("boardImg",c);
  const labels={Villupuram:'விழுப்புரம்',Sivagangai:'சிவகங்கை'};
  c.placeLabel=n=>n;
  for(const n of ['Villupuram','Sivagangai']){
    const markup=board(n);
    assert.ok(markup.includes('/district-boards/'+n.toLowerCase()+'.webp'));
    assert.ok(markup.includes('>'+n.toUpperCase()+'</textPath>'));
    assert.ok(markup.includes('aria-label="District name board (AI-made drawing): '+n+'"'));
  }
  assert.match(board('Chennai'),/^<img /);
  ui.set('ta');
  c.placeLabel=n=>labels[n];
  for(const [n,label] of Object.entries(labels))assert.ok(board(n).includes('மாவட்டப் பெயர்ப் பலகை (AI வரைபடம்): '+label));
  ui.set('en');
  delete c.placeLabel;
}
for(const [k,v] of Object.entries(ui.words))assert.ok(v.length===2&&v[0]&&v[1],k+' needs both languages');
const order={id:'go-1',ref:'G.O.(Ms) No.9',department:'Finance',title:'Purchase of books - Orders - Issued',date:'2026-11-11',amount:null,source:'https://cms.tn.gov.in/a.pdf',archive:'https://www.tn.gov.in/go.php',recordType:'go',origin:'portal'};
const act={id:'act-1',ref:'Act or notification, 2024',department:'Not stated',title:'Test Act, 2024',date:'2024',amount:null,source:'https://cms.tn.gov.in/act.pdf',recordType:'act',documentRecord:true};
const award={tender_id:'2026_X_1_1',title:'Road work',organisation:'Highways',status:'awarded',published_at:'2026-10-20T10:00:00',closing_at:'2026-11-05T15:00:00',value_inr:2500000,award_amount:2400000,award_winner:'Firm A',award_date:null,bids:[{bidder:'Firm A',status:'Accepted-AOC',rank:1,value_inr:2400000}]};

// A parser correction does not imply that the official list was changed.
const corrected={...order,amount:9050000,revisions:[{at:'2026-12-30',before:{amount:90.5}}]};
assert.match(await draw('en',corrected),/Previous values in this record.*amount was “₹90.5”/);
assert.match(await draw('ta',corrected),/இந்தப் பதிவின் முந்தைய விவரங்கள்.*தொகை முன்பு “₹90.5”/);
// Amount: the order's own subject, or else the document with its page; never a gap shown beside a known figure.
let h=await draw('en',order);assert.match(h,/Not stated in the subject/);
const gazetteBase='https://stationeryprinting.tn.gov.in/extraordinary/2015/';
for(const file of ['90-Ex-IV-4.pdf','74-EX-II-2.pdf']){
  const record={...order,gazette:true,source:gazetteBase+file,archive:'https://stationeryprinting.tn.gov.in/extra_ordinary_lists.php?id=MjAxNQ%3D%3D'};
  for(const lang of ['en','ta']){
    const page=await draw(lang,record);
    assert.ok(page.includes(record.source)&&page.includes('extra_ordinary_lists.php?id=MjAxNQ'));
    assert.ok(page.includes(lang==='en'?'Page not found':'பக்கம் கிடைக்கவில்லை'));
  }
}
assert.doesNotMatch(await draw('en',{...order,gazette:true,source:gazetteBase+'other.pdf'}),/Page not found/);
const listOnly={...order,gazette:true,noFile:true,source:'https://stationeryprinting.tn.gov.in/extra_ordinary_lists.php?id=MjAyMw%3D%3D'};
h=await draw('en',listOnly);assert.match(h,/gives no file for this entry/);assert.match(h,/Open the official list/);assert.doesNotMatch(h,/Open the official document/);
assert.match(await draw('ta',listOnly),/கோப்பு இல்லை/);
const facts=[{k:'objective',en:'Books',ta:'நூல்கள்',page:1},{k:'amount',en:'₹8 crore',ta:'₹8 கோடி',page:3}];
h=await draw('en',{...order,facts,document:{pages:4}});assert.ok(!h.includes('Not stated in the subject'));assert.match(h,/Amount in the document<\/dt><dd><strong>₹8 crore<\/strong> <a class="page"[^>]*a\.pdf#page=3"/);
h=await draw('ta',{...order,facts});assert.ok(!h.includes('தலைப்பில் குறிப்பிடப்படவில்லை'));assert.match(h,/₹8 கோடி/);
h=await draw('en',{...order,amount:5e7,facts});assert.match(h,/₹5 crore<\/strong> <small>₹5,00,00,000/,'the exact figure stays');assert.ok(!h.includes('Amount in the document'),'the subject and the document are not merged into one figure');
// The source of an extracted sanction is visible in both languages, and a pending or partial
// document never makes the amount look like a confirmed zero.
h=await draw('en',{...order,amount:5e7,amountKind:'sanction',documentAmount:{status:'found',page:2,method:'text'}});
assert.match(h,/Amount sanctioned/);assert.match(h,/a\.pdf#page=2/);assert.match(h,/Read from the official PDF, not the subject/);
h=await draw('ta',{...order,amount:5e7,amountKind:'sanction',documentAmount:{status:'found',page:2,method:'ocr'}});assert.match(h,/₹5 கோடி/);assert.match(h,/பக்கம் 2/);
h=await draw('en',{...order,documentAmount:{status:'pending'}});assert.match(h,/PDF verification pending/);
h=await draw('en',{...order,documentAmount:{status:'partial',pagesChecked:2,pagesTotal:10}});assert.match(h,/2 of 10 PDF pages read/);
const multiOrder={...order,amount:7014925000,amountKind:'financial-sanction',amountBreakdown:{source:'source_subject',items:[{kind:'financial-sanction',value:7014925000},{kind:'administrative-sanction',value:10502583000}]}};
h=await draw('en',multiOrder);for(const phrase of ['Financial sanction','₹701.4925 crore','Administrative sanction','₹1,050.2583 crore','not yet verified in the PDF','not amounts to add together'])assert.ok(h.includes(phrase),phrase);
h=await draw('ta',multiOrder);assert.match(h,/நிதி ஒப்பளிப்பு/);assert.match(h,/₹701.4925 கோடி/);assert.match(h,/நிர்வாக அனுமதி/);
h=await draw('en',{...order,amount:5e7,facts}); // restore the first-panel fixture below
// The first panel answers what, how much, when, who and where, before anything else.
const first=h.slice(0,h.indexOf('id="art"'));for(const x of ['Purchase of books','₹5 crore','11 Nov 2026','Finance','G.O.(Ms) No.9','href="https://cms.tn.gov.in/a.pdf"','not proof that work was completed'])assert.ok(first.includes(x),x);
// Labels for each kind of amount, in both languages; an unknown or missing kind keeps the neutral label.
assert.deepEqual(Object.keys(ui.AMOUNT_KINDS),['financial-sanction','administrative-sanction','sanction','release','revised','estimate','limit','mentioned']);
for(const l of ['en','ta']){ui.set(l);const labels=Object.keys(ui.AMOUNT_KINDS).map(k=>ui.amountLabel({amount:1,amountKind:k}));assert.equal(new Set(labels).size,8);for(const k of [undefined,'other'])assert.equal(ui.amountLabel({amount:1,amountKind:k}),l==='en'?'Amount in order':'ஆணையில் குறிப்பிடப்பட்ட தொகை')}
// Acts: no unknown department, the year once, no stages of work.
ui.set('en');assert.deepEqual([...ui.metaLine(act)],['2024']);assert.deepEqual([...ui.metaLine({...act,ref:'Policy note 2025–26',date:'2025',department:'Finance'})],['Finance','2025–26']);assert.deepEqual([...ui.metaLine(order)],['Finance','G.O.(Ms) No.9','11 Nov 2026']);
h=ui.card(act);assert.ok(!h.includes('Not stated')&&!h.includes('Not publicly'));assert.equal(text(h).replace('Test Act, 2024','').match(/2024/g).length,1);
h=await draw('en',act);assert.ok(!/Not stated|Not publicly|Not established|Work completed/.test(h));
// Awards: the missing date is said, the estimate stays separate, sources and stages remain.
h=await draw('en',award);for(const x of ['Firm A','₹24 lakh','₹25 lakh','Tender estimate','Not publicly available','awarded_at','Contract award','tntenders.gov.in','Rank 1','No verified date in this record for'])assert.ok(h.includes(x),x);
assert.ok(!/Award date<\/dt><dd>20/.test(h),'no other date stands in for the award date');
// Every part of a record page has Tamil wording: no English sentence is left in the Tamil page.
for(const r of [order,award,act]){h=text(await draw('ta',r));assert.ok(!/\b(the|not|and|from)\b/i.test(h.replace(r.title,'')),h.match(/.{30}\b(the|not|and|from)\b.{30}/i)?.[0])}
// How far a record is checked: nothing without the field or with an unknown word; one sentence on the page; the caption says it in both languages.
const seen=(s,x={})=>({...order,verification:{status:s,...x}});
assert.deepEqual(Object.keys(ui.VERIFIED),['listed','official','pending','partial','conflict','unavailable']);
for(const r of [order,seen('constructor'),seen(undefined),{...order,verification:null}]){assert.ok(!(await draw('en',r)).includes('tag checked'));assert.ok(!ui.card(r).includes('tag checked'));assert.ok(!ui.caption(r).includes('Verification'))}
for(const s of Object.keys(ui.VERIFIED))for(const l of ['en','ta']){h=await draw(l,seen(s));const [en,ta,enLine,taLine]=ui.VERIFIED[s];assert.equal(h.split('class="tag checked"').length,2,'one label, one style');assert.ok(h.includes(l==='en'?en:ta)&&h.includes(l==='en'?enLine:taLine));
  assert.equal(ui.card(seen(s)).includes('tag checked'),s!=='listed','lists are quiet about the usual case');const c2=ui.caption(seen(s));assert.ok(c2.includes(en)&&c2.includes(ta))}
assert.equal(ui.VERIFIED.official[0],'Verified in the document');assert.match(ui.VERIFIED.listed[2],/not yet been compared/);
h=await draw('en',seen('official',{facts:{ref:'ok',date:'ok',amount:'none',subject:'ok'},listRef:'G.O.(Ms) No.9',method:'ocr',checkedAt:'2026-12-20'}));for(const x of ['Same in the document: number, date, subject','official list shows G.O.(Ms) No.9','scanned page','Checked on 20 Dec 2026'])assert.ok(h.includes(x),x);
assert.match(ui.VERIFIED.official[2],/not proof/);
h=await draw('en',seen('conflict',{fields:['amount','<b>'],checkedAt:'2026-12-20T01:00:00Z'}));assert.match(h,/Differs: amount\. Checked on 20 Dec 2026/);
// A page that is not on a government address is never called an official document.
h=await draw('en',{...seen('pending'),origin:'other',source:'https://example.org/x.pdf',archive:null});assert.ok(!/official document<\/a>|Original government source|Official Government|Credited G\.O\./.test(h));assert.match(h,/Open the source page/);
// A long subject is only cut on screen: the page still holds every word, with a button to open it.
const longTitle='Water supply scheme for villages - Administrative sanction - Orders issued. '.repeat(5).trim();els['#wholeTitle']={setAttribute(){},getAttribute:()=>'false'};els['#recordTitle']={classList:{toggle(){}}};
h=await draw('en',{...order,title:longTitle});assert.ok(h.includes('>'+longTitle+'</h1>')&&h.includes('id="wholeTitle"'));assert.ok(!(await draw('en',order)).includes('wholeTitle'));
// Register of sources: official first, unsafe links dropped, hidden when it cannot be read.
const list=[{id:'x',name:'Archive <b>',url:'javascript:1',type:'third',status:'planned'},{id:'p',name:'Portal',nameTa:'அரசுத் தளம்',url:'https://www.tn.gov.in/',type:'official',status:'active',licence:'Public record',access:'Read nightly',note:''}],box=el('#sourceRegister');
c.fetch=async()=>({ok:true,text:async()=>JSON.stringify(list)});ui.set('ta');await ui.loadSources();assert.equal(box.hidden,false);assert.ok(box.innerHTML.includes('அரசுத் தளம்')&&!/javascript:|Archive <b>/.test(box.innerHTML));assert.ok(box.innerHTML.indexOf('அரசுத் தளம்')<box.innerHTML.indexOf('Archive'));
for(const bad of ['{"error":"x"}','[]']){c.fetch=async()=>({ok:true,text:async()=>bad});await ui.loadSources();assert.equal(box.hidden,true)}
// The glossary covers every name the interface translates, says "confirmed" only with a page, and agrees with the interface.
const glossary=fs.readFileSync('data/tamil-glossary.md','utf8').split('\n').filter(l=>l.startsWith('| ')).map(l=>l.split('|').slice(1,-1).map(x=>x.trim())),rows=new Map(glossary.map(x=>[x[0],x])),names=vm.runInNewContext(read('ui/base.js').match(/const DEPT_TA=\{[^}]*\}/)[0]+';'+read('ui/filters.js').match(/const ORG_NAMES=\{.*?\};/)[0]+'({DEPT_TA,ORG_NAMES})');
for(const [k,v] of [...Object.entries(names.DEPT_TA),...Object.entries(names.ORG_NAMES).map(([k,v])=>[k,v[1]])])assert.equal(rows.get(k)?.[1],v,k+' in data/tamil-glossary.md');
// Two names corrected on 29 December 2026 after the official department list.
assert.equal(names.DEPT_TA['Planning and Development'],'திட்டம் மற்றும் வளர்ச்சித் துறை');assert.match(names.DEPT_TA['Artificial Intelligence, Information Technology and Digital Services'],/^செயற்கை நுண்ணறிவு, தகவல் தொழில்நுட்பவியல் மற்றும் டிஜிட்டல் சேவைகள்/);
for(const x of glossary)if(x[3]==='confirmed')assert.match(x[2],/^https:\/\/[^ ]+$/,x[0]+' needs the page that confirms it');
// Official bilingual organisation labels, without changing the archive's filter keys.
const orgExpected={
 'PWD':['Public Works Department (PWD)','பொதுப்பணித் துறை (PWD)'],
 'TAMPCOL':['Tamil Nadu Medicinal Plant Farms and Herbal Medicine Corporation Limited (TAMPCOL)','தமிழ்நாடு மூலிகை பண்ணைகள் மற்றும் மூலிகை மருந்துக் கழகம் (TAMPCOL)'],
 'Project Director - TNRSP':['Project Director – Tamil Nadu Road Sector Project (TNRSP)','திட்ட இயக்குநர் – தமிழ்நாடு சாலை மேம்பாட்டுத் திட்டம் (TNRSP)'],
 'DGP OFFICE':['Office of the Director General of Police (DGP OFFICE)','காவல்துறை தலைமை இயக்குநர் அலுவலகம் (DGP OFFICE)'],
 'NIC TNSU':['National Informatics Centre, Tamil Nadu State Centre (NIC TNSU)','மாநில தேசிய தகவலியல் மையம், சென்னை (NIC TNSU)'],
 'NCC Directorate':['Directorate of National Cadet Corps (NCC Directorate)','தேசிய மாணவர் படை இயக்ககம் (NCC Directorate)']
};
for(const [alias,expected] of Object.entries(orgExpected)){assert.deepEqual(Array.from(names.ORG_NAMES[alias]),expected);assert.equal(rows.get(alias)[3],'confirmed')}
assert.equal(Object.keys(names.ORG_NAMES).length,17);
assert.equal(Object.keys(names.ORG_NAMES).filter(alias=>rows.get(alias)?.[3]==='confirmed').length,17);
// Official text is escaped.
h=await draw('en',{...order,title:'<img src=x onerror=1>',goReference:'<b>x</b>'});assert.ok(!/<img src=x|<b>x/.test(h));
// Priority cards: the same parts for every government, and words for every point the rules can give.
const p={...order,date:'2026-12-22',amount:1e10,score:6,points:{money:3,reach:1,urgency:2}};for(const l of ['en','ta']){ui.set(l);const shape=d=>ui.priorityItem({...p,date:d}).replace(/<span>[^<]*<\/span>/,'');assert.equal(shape('2015-01-02'),shape('2023-01-02'))}
ui.set('en');h=ui.priorityItem(p);for(const x of ['₹1,000 crore','Finance','6 points','time-critical +2'])assert.ok(h.includes(x),x);
for(const [k,,rule] of ui.PRIORITY)for(const n of rule.replace(/₹[\d,]+/g,'').matchAll(/: ([−\d]+)/g))assert.ok(ui.WHY[k][n[1].replace('−','-')],k+' '+n[1]);
// Shared text keeps the full facts in both languages.
const cap=ui.caption({...order,amount:5e7});assert.match(cap,/₹5 கோடி/);assert.match(cap,/₹5 crore/);assert.match(cap,/G\.O\.\(Ms\) No\.9/);assert.ok(ui.brief(act).endsWith('2024'));
// Thumb-sized controls and visible focus stay in the style sheet, and nothing drawn is missing its style.
const css=read('style.css');assert.match(css,/focus-visible/);assert.match(css,/min-height:40px/);assert.ok(!/outline:0/.test(css));
{ // During a release the new page can arrive with the old program file. A browser must not keep that pair: it asks again after a few minutes.
  const {readFileSync}=await import('node:fs'),h=readFileSync('public/_headers','utf8');for(const f of ['app.js','style.css']){const rule=new RegExp('^/'+f.replace('.','\\.')+'\\n\\s+Cache-Control: (.*)$','m').exec(h);assert.ok(rule&&!/immutable/.test(rule[1])&&+/max-age=(\d+)/.exec(rule[1])[1]<=300,f)}
}
console.log('Interface checks passed');
// Downloaded spreadsheets: every page of the export is gathered, and no cell can run as a formula.
{const said=el('#downloadState'),saved=[],asked=[];c.Blob=class{constructor(p){this.text=p.join('')}};c.URL=class extends URL{static createObjectURL(b){saved.push(b.text);return 'blob:x'}static revokeObjectURL(){}};
  c.document.createElement=()=>({click(){},remove(){}});c.document.body={appendChild(){}};
  const pages={0:{after:7,results:[{id:'a',ref:'=1+1',department:'Home',title:'Say "yes", then\nstop',date:'2026-01-02',amount:5,source:'https://www.tn.gov.in/a.pdf'}]},7:{after:7,results:[]}};
  c.fetch=async u=>{asked.push(u);return {ok:true,text:async()=>JSON.stringify(pages[u.match(/after=(\d+)/)[1]])}};ui.set('en');await ui.downloadRecords('orders');
  assert.equal(asked.length,2);assert.ok(asked[0].includes('group=orders'));assert.equal(said.textContent,'Saved 1 records.');
  assert.ok(saved[0].startsWith('\ufeffid,number,')&&saved[0].includes('a,\'=1+1,Home,"Say ""yes"", then\nstop",2026-01-02,5,as stated in the subject'));
  c.fetch=async()=>({ok:false,status:500,text:async()=>'x'});await ui.downloadRecords('gazette');assert.equal(saved.length,1);assert.match(said.textContent,/stopped/)}
