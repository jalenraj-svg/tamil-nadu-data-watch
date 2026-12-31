// Brings the latest main into a picture branch and keeps the picture lists of both: node scripts/join-images.mjs [other picture branch …]
// Batches drawn side by side all add to the end of public/images/index.json, which git reports as a conflict. Entries are joined by name:
// what a branch added or changed since it left main wins; nothing is dropped. Any other conflict stops the merge and leaves the branch as it was.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const FILE='public/images/index.json',git=(...a)=>execFileSync('git',a,{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
export function joinIndex(base,ours,theirs){const out=structuredClone(theirs),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  for(const [group,list] of Object.entries(ours)){if(!list||typeof list!=='object')continue;for(const [id,entry] of Object.entries(list)){if(same(entry,base[group]?.[id]))continue;
    const other=out[group]?.[id];if(other&&!same(other,entry)&&!same(other,base[group]?.[id]))throw Error('Both sides changed '+group+'/'+id+'; choose one by hand');(out[group]||={})[id]=entry}}
  return out}
function bring(ref){const at=r=>JSON.parse(git('show',r+':'+FILE)),base=git('merge-base','HEAD',ref);
  try{git('merge-base','--is-ancestor',ref,'HEAD');return}catch{}
  const joined=joinIndex(at(base),at('HEAD'),at(ref));
  try{git('merge','--no-commit','--no-ff',ref)}catch{const open=git('diff','--name-only','--diff-filter=U').split('\n').filter(Boolean);if(open.some(f=>f!==FILE)||!open.length){git('merge','--abort');throw Error('Other files differ too: '+open.join(', '))}}
  fs.writeFileSync(FILE,JSON.stringify(joined,null,2)+'\n');git('add',FILE);git('commit','-q','--no-edit');console.log('Joined '+ref)}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){if(git('status','--porcelain'))throw Error('Commit your own changes first');git('fetch','-q','origin');for(const ref of ['origin/main',...process.argv.slice(2)])bring(ref)}
