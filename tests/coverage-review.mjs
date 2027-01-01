// Each public review source is independently useful. Partial failures must never masquerade as zero outstanding records.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const s=fs.readFileSync('src/ui/coverage.js','utf8');
let lang='en',orderFailure=false,indexFailure=false,badYears=[],orders=[{id:'go-one',ref:'GO 1',date:'2026-01-01',s:'conflict',f:{amount:'differs'},title:'A <test> order'}];
const conflict='gazette-extra-2026-01-02-1-PartII-1|key|2026-12-29|t|odoo|2026-01-03';
const unread='gazette-extra-2025-01-02-3-PartII-1|key|2026-12-30|-|HTTP 404';
const ctx=vm.createContext({tr:(en,ta)=>lang==='en'?en:ta,esc:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),niceDate:x=>x,loading:()=>'',api:async path=>{
 if(path==='/api/review'){if(orderFailure)throw Error('orders');return {orders}}
 if(indexFailure)throw Error('index');
 return {years:{2026:{conflict:1,unread:0},2025:{conflict:0,unread:1}}};
},fetch:async path=>{const year=path.match(/\d{4}/)[0];return {ok:!badYears.includes(year),text:async()=>year==='2026'?conflict:unread}}});
vm.runInContext(s+';globalThis.run=loadReview;globalThis.parse=gazetteReview',ctx);
const part=()=>{const box={innerHTML:''};return {open:true,dataset:{},querySelector:()=>box,box}};
for(lang of ['en','ta']){
 orderFailure=false;indexFailure=false;badYears=['2025'];
 const p=part();await ctx.run(p);let h=p.box.innerHTML;
 assert.match(h,/go-one/);assert.match(h,/A &lt;test&gt; order/);assert.match(h,/gazette-extra-2026/);assert.match(h,/2025/);assert.doesNotMatch(h,/gazette-extra-2025/);
 assert.equal(p.dataset.ready,undefined);assert.ok(h.includes(lang==='en'?'Gazette comparison files unavailable':'அரசிதழ் ஒப்பீட்டுக் கோப்புகள் கிடைக்காத ஆண்டுகள்'));
 badYears=[];await ctx.run(p);h=p.box.innerHTML;assert.match(h,/gazette-extra-2025/);assert.match(h,/HTTP 404/);assert.match(h,/2026-12-30/);assert.equal(p.dataset.ready,1);
 orderFailure=true;const q=part();await ctx.run(q);assert.match(q.box.innerHTML,/gazette-extra-2025/);assert.ok(q.box.innerHTML.includes(lang==='en'?'order review list could not be loaded':'ஆணை ஆய்வுப் பட்டியலைப் பெற முடியவில்லை'));assert.equal(q.dataset.ready,undefined);
 orderFailure=false;indexFailure=true;const r=part();await ctx.run(r);assert.match(r.box.innerHTML,/go-one/);assert.doesNotMatch(r.box.innerHTML,/gazette-extra/);assert.equal(r.dataset.ready,undefined);
}
lang='en';indexFailure=false;orders=Array.from({length:300},(_,i)=>({...orders[0],id:'go-'+i}));const p=part();await ctx.run(p);assert.match(p.box.innerHTML,/Up to 300 order records/);
const index=JSON.parse(fs.readFileSync('public/checks/gazette/index.json','utf8'));
for(const [year,counts] of Object.entries(index.years)){
 const rows=ctx.parse(fs.readFileSync('public/checks/gazette/'+year+'.txt','utf8'));
 for(const status of ['conflict','unread'])assert.equal(rows.filter(x=>x.s===status).length,counts[status],year+' '+status);
}
console.log('Coverage repair view: independent failure, retry, bilingual text, truncation and all Gazette file counts passed');
