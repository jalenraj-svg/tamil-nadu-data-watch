import fs from 'node:fs';import {rows,file} from './awards-quality.mjs';
const [t,b,out]=process.argv.slice(2),N=v=>v!==''&&Number.isFinite(+v)?+v:null,o={};
const inc=(k,v,n=1)=>{const m=o[k]??={};m[v]=(m[v]||0)+n};
const bids=new Map();let nb=0;
for await(const r of rows(file(b))){nb++;inc('bid_status',r.status);inc('currency',r.currency);inc('rank',/^L?\d+$/i.test(r.rank)?(+r.rank.replace(/\D/g,'')>9?'10+':r.rank):r.rank.slice(0,20));
  const acc=/^accepted-aoc$/i.test(r.status),q=N(r.value_inr),a=N(r.awarded_value_inr);inc('bid_values',[acc?'acc':'other',q==null?'noQ':q===0?'Q0':'Q',a==null?'noA':a===0?'A0':'A'].join());
  if(a!=null&&a>0&&(o.rawsamples??=[]).length<25&&Math.random()<.0005)o.rawsamples.push([r.tender_id,acc,r.value_raw,q,r.awarded_value_raw,a,r.rank,r.currency]);
  const x=bids.get(r.tender_id)||[0,[]];x[0]++;if(acc)x[1].push([q,a,r.rank,r.status_updated_at]);bids.set(r.tender_id,x)}
o.bids=nb;o.bid_tenders=bids.size;let n=0;const seen=new Set();
const lg=x=>x>0?(Math.round(Math.log10(x)*2)/2).toFixed(1):'zero';
for await(const r of rows(file(t))){n++;if(seen.has(r.tender_id))inc('dup','t');seen.add(r.tender_id);
  const x=bids.get(r.tender_id),acc=x?.[1]||[],E=N(r.value_inr),T=N(r.award_value_inr);
  inc('stage',r.award_stage);inc('award_fields',[r.award_stage?'stage':'-',r.awarded_at?'at':'-',r.awarded_to?'to':'-',T==null?'-':T===0?'0':'val',x?(acc.length>1?'acc+':acc.length?'acc1':'bids'):'nobid',r.cancelled_at?'cancelled':'-'].join());
  inc('portal',r.portal);
  if(!r.awarded_at&&T==null&&!acc.length&&!r.awarded_to)continue;
  inc('date_len',r.awarded_at.length);inc('award_year',r.awarded_at.slice(0,4));inc('pub_year',r.published_at.slice(0,4));inc('tender_type',r.tender_type);inc('raws',r.award_value_raw.replace(/\d+/g,'9').slice(0,30));inc('est_raw',r.value_raw.replace(/\d+/g,'9').slice(0,30));
  if(r.awarded_at&&r.closing_at)inc('award_before_close',r.awarded_at.slice(0,10)<r.closing_at.slice(0,10));if(r.awarded_at&&r.published_at)inc('award_before_pub',r.awarded_at.slice(0,10)<r.published_at.slice(0,10));if(r.closing_at&&r.published_at)inc('close_before_pub',r.closing_at<r.published_at);
  const one=acc.length===1?acc[0]:null,B=one?.[1],Q=one?.[0],A=T??B;
  if(T!=null&&B!=null)inc('T_vs_B',T===B?'same':'log'+lg(T/B));
  if(A!=null&&Q>0)inc('A_vs_Q',A===Q?'same':Math.abs(A/Q-1)<.01?'1%':Math.abs(A/Q-1)<.25?'25%':'log'+lg(A/Q));
  if(A!=null&&E>0)inc('A_vs_E',lg(A/E));if(Q>0&&E>0)inc('Q_vs_E',lg(Q/E));
  if(A!=null)inc('A_size',lg(A));if(A!=null&&E>0&&Q>0)inc('A/E|A/Q',lg(A/E)+'|'+lg(A/Q));
  if(acc.length>1){const s=acc.reduce((s,a)=>s+(a[1]||0),0);if(T!=null)inc('multi_T',Math.abs(T/s-1)<.01?'sum':acc.some(a=>a[1]===T)?'one':'other')}
  const far=A!=null&&(E>0&&(A/E>30)||Q>0&&(A/Q>3||A/Q<.33));if(far)(o.far??=[]).push([r.tender_id,E,r.value_raw,Q,B,T,r.award_value_raw,r.tender_type,r.product_category,r.title.slice(0,70)])}
o.tenders=n;for(const k in o)if(o[k]&&typeof o[k]==='object'&&!Array.isArray(o[k]))o[k]=Object.fromEntries(Object.entries(o[k]).sort((a,b)=>b[1]-a[1]).slice(0,70));
o.farCount=o.far?.length;if(o.far){const s=o.far;o.far=s.filter((_,i)=>i%Math.ceil(s.length/150)===0)}
fs.writeFileSync(out,JSON.stringify(o,null,1).replace(/\n {3,}/g,' '));
