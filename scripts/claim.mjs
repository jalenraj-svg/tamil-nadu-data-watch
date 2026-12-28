// Claims a task for one worker at a time, across all accounts: npm run claim -- <task> [worker], npm run release -- <task>, npm run claims
// A claim is a branch "claim/<task>" on GitHub. The server accepts its creation only if it does not exist yet, so two workers can never
// both succeed. A claim older than six hours is treated as abandoned and may be taken over, again by one worker only.
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const HOURS=6,git=(...a)=>execFileSync('git',a,{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim(),name=t=>{if(!/^[a-z0-9][a-z0-9.-]{1,60}$/.test(t||''))throw Error('Task names use small letters, digits, dots and hyphens');return 'refs/heads/claim/'+t};
export function claim(task,who,now=Date.now()){
  const ref=name(task),old=git('ls-remote','origin',ref).split(/\s/)[0]||'';
  if(old){git('fetch','-q','origin',ref);const [at,...by]=git('log','-1','--format=%ct %s','FETCH_HEAD').split(' ');if(now-at*1000<HOURS*3600000)return {ok:false,by:by.join(' ')}}
  // An empty commit of its own, so that the claim says who holds it and since when.
  const made=git('-c','user.name=Data Watch claims','-c','user.email=noreply@anthropic.com','commit-tree',git('hash-object','-t','tree','-w','/dev/null'),'-m',task+' claimed by '+who+' '+Math.random().toString(36).slice(2,8));
  try{git('push','-q','--force-with-lease='+ref+':'+old,'origin',made+':'+ref);return {ok:true}}catch{return {ok:false,by:'another worker, just now'}}}
export const release=task=>{try{git('push','-q','origin','--delete',name(task));return true}catch{return false}};
export const claims=()=>git('ls-remote','origin','refs/heads/claim/*').split('\n').filter(Boolean).map(l=>l.split('refs/heads/claim/')[1]);
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){const [what,task,who='unnamed']=process.argv.slice(2);
  if(what==='list')console.log(claims().join('\n')||'No open claims');else if(what==='release')console.log(release(task)?'Released':claims().includes(task)?'Not released: GitHub refused to delete the claim. It lapses after six hours.':'There was no such claim');else{const r=claim(task,who);console.log(r.ok?'Claimed: '+task:'Taken: '+r.by);process.exitCode=r.ok?0:1}}
