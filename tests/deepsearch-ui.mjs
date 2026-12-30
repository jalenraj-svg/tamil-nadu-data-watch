// Deep searches retain explicit constraints when forwarding to the tender archive.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src=fs.readFileSync('src/ui/browse.js','utf8');
const code=src.slice(src.indexOf('async function deepRun(){'),src.indexOf('\nfunction nextSteps('));
const nodes={query:{value:'road 2026_WRD_728278_3'},gov:{value:''},records:{innerHTML:''},pagination:{innerHTML:''},resultCount:{textContent:'',focus(){}},resultState:{textContent:''}};
const calls=[];const context=vm.createContext({URL,URLSearchParams,location:{origin:'https://test.example'},currentPage:'all',sequence:0,shown:[],
 $:s=>nodes[s.slice(1)],dateRange:()=>['2026-01-01','2026-12-31'],inUse:()=>'',tenderView:v=>['tenders','awards','deadlines'].includes(v),
 loading:()=>'',request:()=>'/api/tenders?limit=5&published_from=2026-01-01&published_to=2026-12-31',
 api:async u=>{calls.push(u);return u.startsWith('/api/deep?')?{keywords:'road',results:[]}:{results:[]}},tr:(a)=>a,esc:x=>x,row:()=>'',warningText:x=>x});
vm.runInContext(code,context);await context.deepRun();
let deep=new URL(calls[0],'https://test.example'),tender=new URL(calls[1],'https://test.example');
assert.equal(deep.searchParams.get('from'),'2026-01-01');assert.equal(deep.searchParams.get('to'),'2026-12-31');
assert.equal(tender.searchParams.get('q'),'road 2026_WRD_728278_3');assert.equal(tender.searchParams.get('published_from'),'2026-01-01');
calls.length=0;nodes.query.value='728278';context.currentPage='tenders';context.api=async u=>{calls.push(u);return u.startsWith('/api/deep?')?{keywords:'',results:[]}:{results:[]}};await context.deepRun();
assert.equal(new URL(calls[1],'https://test.example').searchParams.get('q'),'728278','numeric-only references still reach the archive');
console.log('Deep search interface constraints passed');
