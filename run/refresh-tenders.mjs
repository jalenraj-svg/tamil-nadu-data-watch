// Weekly renewal of the yearly tender counts: node scripts/refresh-tenders.mjs
// Asks the archive for its list of bulk files first (one small request). The file itself, about 58 MB, is fetched only when its hash is new.
// The archive is never copied: the download stays in a temporary folder and only the counts are kept.
import fs from 'node:fs';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {csv,summarise,indian,save} from './tender-summary.mjs';
const MANIFEST='https://api.reclaim.city/tenders/v1/bulk',HOST='tenders.reclaimchennai.city',UA={'user-agent':'TamilNaduDataWatch/1.0 (public-interest records explorer)'},MAX=250e6;
// The entry of the tender table, or an error when the manifest no longer looks as expected.
export function entry(manifest){const f=manifest?.tables?.find(t=>t.table==='tenders')?.files?.find(x=>x.format==='csv.gz'),u=f&&new URL(f.url);
  if(!f||u.protocol!=='https:'||u.hostname!==HOST||!/^[0-9a-f]{64}$/.test(f.sha256)||!(f.rows>0)||!(f.bytes>0&&f.bytes<MAX)||!Number.isFinite(Date.parse(f.generated_at)))throw Error('The list of bulk files has changed its form');return f}
// New counts replace the old ones only when they are complete and plausible. An archive of public tenders grows; a shrinking one needs a person.
export function acceptable(s,old,f){const no=[];if(s.totals.all+s.unreadable!==f.rows)no.push('the file has '+f.rows+' rows, '+s.totals.all+' were counted');if(s.unreadable)no.push(s.unreadable+' unreadable rows');if(s.repeated)no.push(s.repeated+' repeated numbers');
  if(old&&s.made<=old.made)no.push('the file is not newer');for(const k of ['all','awarded','cancelled'])if(old&&s.totals[k]<.98*old.totals[k])no.push(k+' fell from '+old.totals[k]+' to '+s.totals[k]);return no}
export async function refresh(out,ask=fetch){
  const read=f=>{try{return JSON.parse(fs.readFileSync(out+'/'+f,'utf8'))}catch(e){if(e.code==='ENOENT')return null;throw e}},old=read('summary.json');
  const got=async(u,ms)=>{const r=await ask(u,{headers:UA,signal:AbortSignal.timeout(ms)});if(!r.ok)throw Error('The archive answered '+r.status);return r},f=entry(await (await got(MANIFEST,60000)).json());
  if(old?.sha256===f.sha256)return 'unchanged';
  const dir=fs.mkdtempSync(os.tmpdir()+'/tenders-');
  try{const file=dir+'/tenders.csv.gz',hash=createHash('sha256'),to=fs.openSync(file,'w');let size=0;
    try{for await(const part of (await got(f.url,900000)).body){size+=part.length;if(size>MAX)throw Error('The file is too large');hash.update(part);fs.writeSync(to,part)}}finally{fs.closeSync(to)}
    if(size!==f.bytes||hash.digest('hex')!==f.sha256)throw Error('The download does not match the published hash');
    const r=await summarise(csv(file),indian(f.generated_at)),no=acceptable(r.summary,old,f);if(no.length)throw Error('Counts not replaced: '+no.join('; '));
    save(out,f.sha256,r);return 'renewed: '+r.summary.totals.all+' tenders'}
  finally{fs.rmSync(dir,{recursive:true,force:true})}}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)console.log('Tender counts '+await refresh('public/data/tenders'));
