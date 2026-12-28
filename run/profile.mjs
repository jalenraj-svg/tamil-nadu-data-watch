// First look at the file: how often each column is filled and which words the short ones use. No names of bidders are written.
import fs from 'node:fs';import {csv} from './csv.mjs';
const n={},vals={},cols=['category','tender_type','product_category','portal','award_stage','value_estimated_source','corrigendum_count','cancellation_note','organisation'],by={},ids=new Set(),add=(o,k)=>o[k]=(o[k]||0)+1,samples=[],shape={};let rows=0,bad=0,dup=0;const pat=v=>v.replace(/\d/g,'9').slice(0,40);
for await(const r of csv(process.argv[2])){rows++;if(r.bad){bad++;continue}
  if(ids.has(r.tender_id))dup++;ids.add(r.tender_id);
  for(const k in r)if(r[k]!=='')add(n,k);for(const c of cols)add(vals[c]??={},(r[c]||'').slice(0,80));
  for(const c of ['published_at','opening_at','closing_at','cancelled_at','awarded_at','first_seen_at','value_inr','value_raw','award_value_inr','award_value_raw'])add(shape[c]??={},pat(r[c]));
  const y=by[r.published_at.slice(0,4)||'none']??={};add(y,'rows');if(r.cancelled_at)add(y,'cancelled_at');if(r.cancellation_note)add(y,'cancel_note');if(r.award_stage)add(y,'stage:'+r.award_stage.slice(0,40));if(r.awarded_at)add(y,'awarded_at');if(r.awarded_to)add(y,'awarded_to');if(r.award_value_inr)add(y,'award_value');if(r.awarded_to||r.awarded_at)add(y,'to_or_at');if((r.awarded_to||r.awarded_at)&&r.cancelled_at)add(y,'award_and_cancel');if(r.value_inr)add(y,'value');if(+r.corrigendum_count)add(y,'corr');add(y,'idyear'+(r.tender_id.slice(0,4)===r.published_at.slice(0,4)?'=':'≠'));
  if(rows%40000===1){const s={...r};for(const k of ['awarded_to','title','short_name','work_description'])s[k]=s[k]?'(filled)':'';samples.push(s)}}
const top=(o,k=60)=>Object.fromEntries(Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,k));
for(const o of [vals,shape])for(const k in o)o[k]={distinct:Object.keys(o[k]).length,top:top(o[k],k==='organisation'?400:o===shape?12:40)};
fs.writeFileSync('run/profile.json',JSON.stringify({rows,bad,dup,filled:n,by,shape,vals,samples},null,1));
