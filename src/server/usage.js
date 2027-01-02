// How much of the Cloudflare plan this site uses, counted here because a Worker cannot ask for its own bill. One row called "usage" holds the month.
// The plan's monthly amounts are included in its fixed price. The site's own budget is half of each, so that nothing is ever charged beyond it.
const INCLUDED={requests:1e7,cpu:3e7,read:25e9,written:5e7,storage:5e9},BUDGET=Object.fromEntries(Object.entries(INCLUDED).map(([k,v])=>[k,v/2]));
// Processor time cannot be measured from inside. Cloudflare's own figures for 2 January 2027, with this schedule, came to 4.8 ms for each request.
const CPU_EACH=15,LEVELS=[.5,.75,.9],usageTally={requests:0,read:0,written:0,flushing:0};
const monthIST=()=>todayIST().slice(0,7);
function counted(r){for(const x of Array.isArray(r)?r:[r]){usageTally.read+=x?.meta?.rows_read||0;usageTally.written+=x?.meta?.rows_written||0}return r}
// The same database, with every answer's row counts added to the tally.
function meteredDb(db){
  if(!db?.prepare||db.metered)return db;const real=new WeakMap();
  const wrap=s=>{const o={bind:(...v)=>wrap(s.bind(...v)),all:async()=>counted(await s.all()),run:async()=>counted(await s.run()),raw:(...v)=>s.raw(...v),
    first:async col=>{const row=counted(await s.all()).results?.[0]??null;return row&&col!=null?row[col]:row}};real.set(o,s);return o};
  return {metered:true,prepare:q=>wrap(db.prepare(q)),batch:async list=>counted(await db.batch(list.map(s=>real.get(s)||s)))}}
// One counted copy for each environment, because saved answers belong to it.
const meteredEnvs=new WeakMap();
function metered(env){if(!env?.DB||env.DB.metered)return env;let m=meteredEnvs.get(env);if(!m||m.DB.real!==env.DB){m={...env,DB:meteredDb(env.DB)};m.DB.real=env.DB;meteredEnvs.set(env,m)}return m}
// Saves the tally, at most once every few seconds for all the visits of that time together. A failure keeps the numbers for the next time.
async function saveUsage(env,wait=4000){
  if(Date.now()-usageTally.flushing<30000)return;usageTally.flushing=Date.now();
  if(wait)await new Promise(r=>setTimeout(r,wait));
  const {requests,read,written}=usageTally;usageTally.requests=usageTally.read=usageTally.written=0;
  try{if(requests||read||written)await env.DB.prepare("INSERT INTO source_cache(name,body,updated_at) VALUES('usage',json_object('month',?1,'from',?5,'requests',?2,'read',?3,'written',?4),?5) ON CONFLICT(name) DO UPDATE SET updated_at=?5,body=CASE WHEN json_extract(body,'$.month')=?1 THEN json_set(body,'$.requests',json_extract(body,'$.requests')+?2,'$.read',json_extract(body,'$.read')+?3,'$.written',json_extract(body,'$.written')+?4) ELSE excluded.body END").bind(monthIST(),requests,read,written,new Date().toISOString()).run()}
  catch(e){usageTally.requests+=requests;usageTally.read+=read;usageTally.written+=written;console.error('Usage',str(e.message).slice(0,100))}
  finally{usageTally.flushing=0}}
// Share of the budget, now and at the month's end if it goes on like this. The forecast counts only after three days: one busy morning says little.
function budgetState(u,size=0,now=Date.now()){
  const ist=new Date(now+19800000),start=Date.UTC(ist.getUTCFullYear(),ist.getUTCMonth(),1)-19800000,end=Date.UTC(ist.getUTCFullYear(),ist.getUTCMonth()+1,1)-19800000,
    same=u?.month===ist.toISOString().slice(0,7),used={requests:same?u.requests:0,read:same?u.read:0,written:same?u.written:0},since=Math.max(start,Date.parse(same&&u.from)||start),age=now-since;
  used.cpu=used.requests*CPU_EACH;
  const rows={};let share=0,ahead=0;
  for(const k of ['requests','cpu','read','written']){const month=age>=DAY/4?used[k]+used[k]/age*(end-now):null;rows[k]={used:Math.round(used[k]),month:month==null?null:Math.round(month),budget:BUDGET[k],included:INCLUDED[k]};
    share=Math.max(share,used[k]/BUDGET[k]);if(age>=3*DAY)ahead=Math.max(ahead,month/BUDGET[k])}
  rows.storage={used:size,month:null,budget:BUDGET.storage,included:INCLUDED.storage};share=Math.max(share,size/BUDGET.storage);
  const worst=Math.max(share,ahead);return {level:LEVELS.filter(l=>worst>=l).length,percent:Math.round(share*100),expected:Math.round(Math.max(share,ahead)*100),rows}}
