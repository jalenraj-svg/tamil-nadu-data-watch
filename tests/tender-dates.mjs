// The portal overwrites the publication date of an old tender that is edited. Such a date must never name a government, a "new" or a "recent" tender.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {shared,server} from '../scripts/assemble.mjs';
const c=vm.createContext({URL,URLSearchParams,TextEncoder,btoa,atob,console:{...console,error(){}},Response,Request,crypto,AbortSignal,setTimeout,clearTimeout});vm.runInContext('const PAGE="";'+shared()+server().replace(/export default/,'globalThis.w=')+';globalThis.t={publishedWrong,deadlineWrong,invitedDay,infographicOfficeDay,tenderList,safeTenderParams,placeQuery}',c);const t=c.t;
// Real rows of 29 December 2026: number, published, deadline, opening, award stage.
const row=(tender_id,p,cl,o,a)=>({tender_id,published_at:p+'T16:09:00',closing_at:cl+'T16:09:00',opening_at:o&&o+'T16:00:00',awarded_at:a&&a+'T17:27:39',status:'awarded'});
const bad=[row('2024_RDTN_483209_1','2026-09-07','2026-09-07','2024-09-20','2025-04-11'),row('2025_RDTN_630511_1','2026-08-09','2025-12-15','2025-12-15','2025-12-24'),row('2023_RDTN_327811_26','2026-07-03','2026-07-11','2023-07-11','2023-07-31'),row('2019_EB_133358_1','2026-09-09','2026-09-20')];
for(const r of bad){assert.ok(t.publishedWrong(r),r.tender_id);assert.equal(t.invitedDay(r),null);assert.equal(t.infographicOfficeDay({...r,status:'closed'}),null)}
const good=[row('2026_DTP_695083_1','2026-07-20','2026-08-05','2026-08-06','2026-08-27'),row('2025_EB_1_1','2026-01-05','2026-01-20','2026-01-20'),{tender_id:'2026_X_1_1',published_at:'2026-12-28T10:00:00',closing_at:'2026-12-28T17:00:00',status:'live'}];
for(const r of good){assert.ok(!t.publishedWrong(r),r.tender_id);assert.ok(!t.deadlineWrong(r));assert.equal(t.invitedDay(r),r.published_at.slice(0,10))}
assert.ok(t.deadlineWrong(bad[0]));assert.ok(!t.deadlineWrong(bad[1]),'only its publication date was changed');assert.ok(!t.publishedWrong({published_at:null}));
let asked;c.fetch=async u=>{u=String(u);if(u.includes('/tenders?')){asked=new URL(u).searchParams;return new Response(JSON.stringify({count:7,results:[...bad,...good].map(r=>({...r,award_detail:1}))}),{headers:{'content-type':'application/json'}})}return new Response('{}',{headers:{'content-type':'application/json'}})};
const ask=q=>t.tenderList(t.safeTenderParams(new URL('https://x/?'+q))).then(d=>d.results.map(r=>r.tender_id));
assert.deepEqual([...await ask(t.placeQuery('awards','Salem'))],good.filter(r=>r.published_at.slice(0,10)>=asked.get('published_from')).map(r=>r.tender_id),'recent awards of a district');assert.equal(asked.get('limit'),'50');
assert.deepEqual([...await ask('status=awarded&q=road&gov=tvk')],good.filter(r=>r.published_at.slice(0,10)>=asked.get('published_from')).map(r=>r.tender_id),'the government filter leaves edited dates out');
assert.equal((await ask('status=awarded&q=road')).length,7,'a plain search still finds every tender');
const ui=['browse','record','base'].map(f=>fs.readFileSync('src/ui/'+f+'.js','utf8')).join('');assert.ok(/const dateConflict=r=>isTender\(r\)&&publishedWrong\(r\)/.test(ui));
console.log('Tender date checks passed: '+bad.length+' edited, '+good.length+' correct');
