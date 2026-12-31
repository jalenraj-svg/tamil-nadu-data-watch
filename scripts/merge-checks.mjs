// Recover comparisons by record and revision. A conflict in an old PDF does not replace a newer PDF's result.
// node scripts/merge-checks.mjs <folder with the kept files>. Prints how many are not published yet.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
export const comparisonKey=r=>JSON.stringify([r.id,r.rev]);
export function readChecks(file,optional=false){
  try{
    const rows=JSON.parse(fs.readFileSync(file,'utf8'));
    if(!Array.isArray(rows)||rows.some(r=>!r?.id||!r.on))throw Error('Invalid comparison file '+file);
    return rows;
  }catch(e){
    if(optional||e.code==='ENOENT')return [];
    throw e;
  }
}
export function merge(published,kept){const all=new Map(published.map(r=>[comparisonKey(r),r]));let added=0;for(const r of kept){const key=comparisonKey(r),o=all.get(key);if(o&&(o.on>r.on||JSON.stringify(o)===JSON.stringify(r)||o.on===r.on&&o.s!=='unread'&&(o.s==='conflict'||r.s!=='conflict')))continue;all.delete(key);all.set(key,r);added++}return {rows:[...all.values()],added}}
export function main(from,to='public/checks'){let total=0;fs.mkdirSync(to,{recursive:true});
  for(const f of fs.existsSync(from)?fs.readdirSync(from).filter(f=>/^\d{4}-\d\d\.json$/.test(f)):[]){const {rows,added}=merge(readChecks(path.join(to,f)),readChecks(path.join(from,f),true));if(added)fs.writeFileSync(path.join(to,f),'[\n'+rows.map(x=>JSON.stringify(x)).join(',\n')+'\n]\n');total+=added}
  console.log('Comparisons kept from an earlier run: '+total);return total}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)main(process.argv[2]||'.checks-kept');
