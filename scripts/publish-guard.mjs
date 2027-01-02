// What the nightly publishing may change without a person. Anything else stays a pull request for the owner.
//   node scripts/publish-guard.mjs <name> <base commit> <new commit>
// Always run the copy that is on main, never the one on the branch being checked. It imports nothing from the project for that reason.
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
// name: folders and files it may write; "rolling": old entries leave by design, so a smaller file there is not a loss.
export const JOBS={
  documents:{may:[/^data\/documents\/[\w.() -]+\.json$/,/^public\/read\/[\w.()-]+\.json$/,/^public\/checks\/(?:20\d\d-\d\d\.json|[\w/-]+\.(?:json|txt))$/],rolling:/^public\/read\//,remove:/^public\/read\/[\w.()-]+\.json$/},
  notices:{may:[/^public\/data\/(?:notices|releases)\/[\w.-]+\.json$/,/^public\/import\/[\w./-]+\.json$/,/^data\/source-watch\.json$/],rolling:/^data\/source-watch\.json$|^public\/data\/notices\//},
  parliament:{may:[/^public\/data\/parliament\/[\w.-]+\.json$/,/^data\/parliament-checked\.json$/],rolling:/^data\/parliament-checked\.json$/},
  tenders:{may:[/^public\/data\/tenders\/[\w./-]+\.(?:json|txt)$/,/^public\/checks\/awards(?:-years)?\.json$/]},
  worldbank:{may:[/^public\/data\/worldbank\/[\w.-]+\.json$/]},
  images:{may:[/^public\/images\/(?:index\.json|(?:topics|records|scenes)\/[a-z0-9][a-z0-9._-]*\.(?:svg|webp|png|jpe?g))$/]},
};
const LIMIT={files:4000,file:30e6,total:80e6,loss:.02};
const SECRETS=/-----BEGIN [A-Z ]*PRIVATE KEY-----|\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{40,}|\bAKIA[0-9A-Z]{16}\b|\bAIza[0-9A-Za-z_-]{35}\b|\bsk-[A-Za-z0-9_-]{32,}/;
// The largest list in a file: its length, and how often an id occurs again in it.
export function measure(value){
  let size=0,again=0;const walk=(v,depth)=>{if(!v||typeof v!=='object'||depth>6)return;
    const list=Array.isArray(v)?v:Object.values(v);size=Math.max(size,list.length);
    if(Array.isArray(v)){const ids=v.filter(x=>x&&typeof x==='object'&&!Array.isArray(x)&&x.id!=null).map(x=>String(x.id));again+=ids.length-new Set(ids).size}
    for(const x of list)walk(x,depth+1)};walk(value,0);return {size,again};
}
const lines=s=>({size:s.split('\n').filter(Boolean).length,again:0});
// before and after: text, or null when the file is not there.
export function problemIn(job,file,before,after){
  if(!job.may.some(r=>r.test(file))||file.includes('..'))return 'is not a file this job may write';
  if(after===null)return job.remove?.test(file)?'':'would be deleted';
  // A new picture may come in by itself. One that is already there was approved, so another in its place is for a person.
  if(job===JOBS.images&&!file.endsWith('.json')&&before!==null)return 'would replace an approved picture';
  if(/\.(?:webp|png|jpe?g)$/.test(file))return '';
  if(SECRETS.test(after))return 'holds something that looks like a key or a token';
  const json=file.endsWith('.json');let now,was=null;
  try{now=json?measure(JSON.parse(after)):lines(after)}catch{return 'is not valid JSON'}
  if(before!==null)try{was=json?measure(JSON.parse(before)):lines(before)}catch{}
  if(now.again>(was?.again||0))return 'lists '+(now.again-(was?.again||0))+' id(s) twice';
  if(was&&!job.rolling?.test(file)&&was.size-now.size>Math.max(3,was.size*LIMIT.loss))return 'would lose entries: '+was.size+' before, '+now.size+' after';
  return '';
}
function main([name,base,head]){
  const git=(...a)=>execFileSync('git',a,{maxBuffer:400e6}),job=Object.hasOwn(JOBS,name||'')&&JOBS[name],bad=[];
  if(!job){console.error('::error::Unknown job: '+name);process.exit(1)}
  // Raw entries carry the file mode: links, programs and submodules are refused, whatever they are called.
  const rows=git('diff','--raw','-z','--no-renames','--abbrev=40',base,head).toString().split('\0').filter(Boolean),list=[];
  for(let i=0;i<rows.length;i+=2){const [,to,from1,to1]=rows[i].slice(1).split(' ');list.push({mode:to,old:from1,now:to1,file:rows[i+1]})}
  if(!list.length){console.log('Nothing to publish');return}
  if(list.length>LIMIT.files)bad.push(list.length+' files at once');let total=0;const none=/^0+$/;
  for(const x of list){
    if(!none.test(x.now)&&x.mode!=='100644'){bad.push(x.file+' is not an ordinary file ('+x.mode+')');continue}
    const after=none.test(x.now)?null:git('cat-file','blob',x.now);if(after){total+=after.length;if(after.length>LIMIT.file)bad.push(x.file+' is too large')}
    const p=problemIn(job,x.file,none.test(x.old)?null:git('cat-file','blob',x.old).toString(),after&&after.toString());if(p)bad.push(x.file+' '+p)}
  if(total>LIMIT.total)bad.push('too much at once: '+Math.round(total/1e6)+' MB');
  if(bad.length){for(const b of bad.slice(0,20))console.error('::error::'+b.replace(/[\r\n%]/g,' '));console.error(bad.length+' problem(s): this change needs a person.');process.exit(1)}
  console.log('Allowed: '+list.length+' file(s) of '+name);
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)main(process.argv.slice(2));
