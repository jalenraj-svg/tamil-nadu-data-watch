// Puts comparisons that an earlier run made but could not publish yet back beside the published ones. For each record the later one stays.
// node scripts/merge-checks.mjs <folder with the kept files>. Prints how many are not published yet.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const read=f=>{try{const x=JSON.parse(fs.readFileSync(f,'utf8'));return Array.isArray(x)?x.filter(r=>r?.id&&r.on):[]}catch{return []}};
export function merge(published,kept){const all=new Map(published.map(r=>[r.id,r]));let added=0;for(const r of kept){const o=all.get(r.id);if(o&&(o.on>r.on||JSON.stringify(o)===JSON.stringify(r)||o.on===r.on&&o.s!=='unread'&&(o.s==='conflict'||r.s!=='conflict')))continue;all.delete(r.id);all.set(r.id,r);added++}return {rows:[...all.values()],added}}
export function main(from,to='public/checks'){let total=0;fs.mkdirSync(to,{recursive:true});
  for(const f of fs.existsSync(from)?fs.readdirSync(from).filter(f=>/^\d{4}-\d\d\.json$/.test(f)):[]){const {rows,added}=merge(read(path.join(to,f)),read(path.join(from,f)));if(added)fs.writeFileSync(path.join(to,f),'[\n'+rows.map(x=>JSON.stringify(x)).join(',\n')+'\n]\n');total+=added}
  console.log('Comparisons kept from an earlier run: '+total);return total}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)main(process.argv[2]||'.checks-kept');
