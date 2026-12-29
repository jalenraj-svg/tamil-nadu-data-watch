// Concurrent visitors should not each start a background refresh for the same saved search.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {shared,server} from '../scripts/assemble.mjs';
const clock=Date.now(),c=vm.createContext({URL,URLSearchParams,Response,Request,TextEncoder,crypto,console:{...console,error(){}},setTimeout,clearTimeout,AbortSignal,atob,btoa});
vm.runInContext('const PAGE="";'+shared()+server().replace(/export default/,'globalThis.worker=')+';globalThis.t={searchTenders,safeTenderParams,searchKey,admitTenderRefresh,reset:()=>tenderRefreshUntil.clear(),size:()=>tenderRefreshUntil.size}',c);
const t=c.t,p=q=>t.safeTenderParams(new URL('https://site.test/?q='+q+'&limit=5&offset=0')),road=p('road'),water=p('water'),fresh=p('fresh'),cold=p('cold');
const saved={count:5,results:[{tender_id:'2025_A_1_1',title:'Saved',status:'closed',published_at:'2025-01-01'}]},date=age=>new Date(clock-age).toISOString(),db=new Map(),put=(params,age)=>db.set(t.searchKey(params),{body:JSON.stringify(saved),updated_at:date(age)});put(road,7200000);put(water,7200000);put(fresh,1000);
let writes=0,prunes=0,requests=0,fail=false,release;const waits=[],ctx={waitUntil:p=>waits.push(p)};
const env={DB:{prepare:sql=>({bind(...a){this.a=a;return this},async first(){return db.get(this.a[0])||null},async run(){if(sql.startsWith('INSERT')){writes++;db.set(this.a[0],{body:this.a[1],updated_at:this.a[2]})}else if(sql.startsWith('DELETE'))prunes++}})}};
c.fetch=async()=>{requests++;if(fail)throw Error('Archive unavailable');if(release!==null)await new Promise(ok=>{const previous=release;release=()=>{previous?.();ok()}});return Response.json({count:5,results:[{tender_id:'2025_A_2_1',title:'Renewed',status:'closed',published_at:'2025-01-01'}]})};
const query=params=>t.searchTenders(env,params,ctx);
const burst=await Promise.all(Array.from({length:20},()=>query(road)));assert.ok(burst.every(d=>d.mode==='saved copy'&&d.results[0].title==='Saved'));assert.equal(requests,1);assert.equal(waits.length,1);assert.equal(writes,0,'visitors do not wait for the archive');
await query(water);assert.equal(requests,2,'a separate search can refresh');assert.equal(waits.length,2);await query(fresh);assert.equal(requests,2,'fresh cache requires no archive call');
release();release=null;await Promise.all(waits);assert.equal(writes,2);assert.equal(prunes,2);assert.equal((await query(road)).results[0].title,'Renewed');assert.equal(requests,2);
// Failure leaves saved data intact; repeated visitors do not hammer the failing source. Retry after the cooldown.
t.reset();put(road,7200000);fail=true;const before=requests,n=waits.length;await Promise.all(Array.from({length:10},()=>query(road)));await Promise.all(waits.slice(n));assert.equal(requests,before+1);assert.equal(writes,2);assert.equal((await query(road)).results[0].title,'Saved');assert.equal(requests,before+1);
assert.equal(t.admitTenderRefresh('retry',100000),true);assert.equal(t.admitTenderRefresh('retry',159999),false);assert.equal(t.admitTenderRefresh('retry',160000),true);
for(let i=0;i<1000;i++)t.admitTenderRefresh('key-'+i,200000);assert.ok(t.size()<=450,'bounded memory per instance');
// A cold page still looks up the archive even when a refresh marker exists; never report a false cached result.
fail=false;t.admitTenderRefresh(t.searchKey(cold));const d=await t.searchTenders(env,cold);assert.equal(d.mode,'live archive');assert.equal(d.results[0].title,'Renewed');
console.log('PASS stale tender cache: 20 concurrent visitors use one archive request and one cache write; distinct searches, expiry and failure handled');
