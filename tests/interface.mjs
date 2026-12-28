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
const read=f=>fs.readFileSync('src/'+f,'utf8'),mine=['ui/base.js','ui/home.js','ui/record.js','ui/pictures.js'],html=read('index.html').split('\n').filter(l=>!/^<header|^<section id="browse"/.test(l)).join('\n');
const forbidden=/ஒப்பந்த எண்|ஒப்பந்தத் தளம்|ஒப்பந்தத் தரவு|வழங்கப்பட்ட தொகை|ஏலக்கடைசி|ஏலக் கடைசி (நாள்|நேரம்)|செயலில்|சேமிப்பக|சேமிப்புப் பதிவு|மூல ஆ|அறிவிக்கை|கொள்கைக் குறிப்பு|முயற்சிக்க|'தேடு'|பிஸி/;
for(const [f,x] of [...mine.map(f=>[f,read(f)]),['index.html',html]])assert.equal(x.match(new RegExp('.{0,20}('+forbidden.source+').{0,20}'))?.[0],undefined,f+' uses another Tamil word for a term in the table');

// The page stand-in: each selector gives one object that keeps what is written to it.
const els={},el=s=>els[s]??={dataset:{},style:{},hidden:false,innerHTML:'',textContent:'',remove(){},classList:{add(){},remove(){}},focus(){}};
const c=vm.createContext({console,setTimeout,clearTimeout,URL,encodeURIComponent,location:{origin:'https://site.test'},localStorage:{getItem:()=>null,setItem(){}},document:{querySelector:el,querySelectorAll:()=>[],documentElement:{}},fetch:async()=>({ok:true,json:async()=>({topics:{},records:{}})})});
vm.runInContext(shared()+mine.map(read).join('')+";const orgName=o=>o;let lastBrowse=null;const GROUP={};globalThis.ui={words,metaLine,amountLabel,AMOUNT_KINDS,priorityItem,card,caption,brief,WHY,explain,PRIORITY,set:(l,r)=>{lang=l;currentPage='detail';currentRecord=r},draw:renderDetail}",c);
const ui=c.ui,text=h=>h.replace(/<[^>]+>/g,' ').replace(/\s+/g,' '),draw=async(l,r)=>{ui.set(l,r);await ui.draw();return els['#detail'].innerHTML};
for(const [k,v] of Object.entries(ui.words))assert.ok(v.length===2&&v[0]&&v[1],k+' needs both languages');
const order={id:'go-1',ref:'G.O.(Ms) No.9',department:'Finance',title:'Purchase of books - Orders - Issued',date:'2026-11-11',amount:null,source:'https://cms.tn.gov.in/a.pdf',archive:'https://www.tn.gov.in/go.php',recordType:'go',origin:'portal'};
const act={id:'act-1',ref:'Act or notification, 2024',department:'Not stated',title:'Test Act, 2024',date:'2024',amount:null,source:'https://cms.tn.gov.in/act.pdf',recordType:'act',documentRecord:true};
const award={tender_id:'2026_X_1_1',title:'Road work',organisation:'Highways',status:'awarded',published_at:'2026-10-20T10:00:00',closing_at:'2026-11-05T15:00:00',value_inr:2500000,award_amount:2400000,award_winner:'Firm A',award_date:null,bids:[{bidder:'Firm A',status:'Accepted-AOC',rank:1,value_inr:2400000}]};

// Amount: the order's own subject, or else the document with its page; never a gap shown beside a known figure.
let h=await draw('en',order);assert.match(h,/Not stated in the subject/);
const facts=[{k:'objective',en:'Books',ta:'நூல்கள்',page:1},{k:'amount',en:'₹8 crore',ta:'₹8 கோடி',page:3}];
h=await draw('en',{...order,facts,document:{pages:4}});assert.ok(!h.includes('Not stated in the subject'));assert.match(h,/Amount in the document<\/dt><dd><strong>₹8 crore<\/strong> <a class="page"[^>]*a\.pdf#page=3"/);
h=await draw('ta',{...order,facts});assert.ok(!h.includes('தலைப்பில் குறிப்பிடப்படவில்லை'));assert.match(h,/₹8 கோடி/);
h=await draw('en',{...order,amount:5e7,facts});assert.match(h,/₹5 crore<\/strong> <small>₹5,00,00,000/,'the exact figure stays');assert.ok(!h.includes('Amount in the document'),'the subject and the document are not merged into one figure');
// The first panel answers what, how much, when, who and where, before anything else.
const first=h.slice(0,h.indexOf('id="art"'));for(const x of ['Purchase of books','₹5 crore','11 Nov 2026','Finance','G.O.(Ms) No.9','href="https://cms.tn.gov.in/a.pdf"','not proof that work was completed'])assert.ok(first.includes(x),x);
// Labels for each kind of amount, in both languages; an unknown or missing kind keeps the neutral label.
assert.deepEqual(Object.keys(ui.AMOUNT_KINDS),['sanction','release','revised','estimate','limit','mentioned']);
for(const l of ['en','ta']){ui.set(l);const labels=Object.keys(ui.AMOUNT_KINDS).map(k=>ui.amountLabel({amount:1,amountKind:k}));assert.equal(new Set(labels).size,6);for(const k of [undefined,'other'])assert.equal(ui.amountLabel({amount:1,amountKind:k}),l==='en'?'Amount in order':'ஆணையில் குறிப்பிடப்பட்ட தொகை')}
// Acts: no unknown department, the year once, no stages of work.
ui.set('en');assert.deepEqual([...ui.metaLine(act)],['2024']);assert.deepEqual([...ui.metaLine({...act,ref:'Policy note 2025–26',date:'2025',department:'Finance'})],['Finance','2025–26']);assert.deepEqual([...ui.metaLine(order)],['Finance','G.O.(Ms) No.9','11 Nov 2026']);
h=ui.card(act);assert.ok(!h.includes('Not stated')&&!h.includes('Not publicly'));assert.equal(text(h).replace('Test Act, 2024','').match(/2024/g).length,1);
h=await draw('en',act);assert.ok(!/Not stated|Not publicly|Not established|Work completed/.test(h));
// Awards: the missing date is said, the estimate stays separate, sources and stages remain.
h=await draw('en',award);for(const x of ['Firm A','₹24 lakh','₹25 lakh','Tender estimate','Not publicly available','awarded_at','Contract award','tntenders.gov.in','Rank 1','No verified date in this record for'])assert.ok(h.includes(x),x);
assert.ok(!/Award date<\/dt><dd>20/.test(h),'no other date stands in for the award date');
// Every part of a record page has Tamil wording: no English sentence is left in the Tamil page.
for(const r of [order,award,act]){h=text(await draw('ta',r));assert.ok(!/\b(the|not|and|from)\b/i.test(h.replace(r.title,'')),h.match(/.{30}\b(the|not|and|from)\b.{30}/i)?.[0])}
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
console.log('Interface checks passed');
