// Turns saved official Gazette pages (made on a GitHub runner) into records for the import inbox, with the site's own parsers, so that
// every address is the one the Worker would give: node scripts/gazette-pages.mjs <folder with the pages> <new folder for the result>
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {server,shared} from './assemble.mjs';
export function parsers(){const c=vm.createContext({URL,URLSearchParams,TextEncoder,btoa,atob,console});vm.runInContext('const PAGE="";'+shared()+server().replace(/export default/,'globalThis.w=')+';globalThis.t={parseRows,parseExtra,parseOrdinary,parseIssue,gazetteRow,yearUrl,GAZETTE,ORDINARY,inboxProblem,inboxRow}',c);return c.t}
// One year: the two lists and the parts of its ordinary issues. A page belongs to a listed issue only by number and date.
export function year(t,y,{ordinary,extra,pages}){
  const list=(html,parse,base)=>{const url=t.yearUrl(base,y),p=parse(t.parseRows(html,url),url,0);return {...p,records:p.records.map(t.gazetteRow)}};
  const o=list(ordinary,t.parseOrdinary,t.ORDINARY),e=list(extra,t.parseExtra,t.GAZETTE),count={issues:o.records.length,pages:0,noPage:[],conflict:[],empty:[],bad:[],listed:0,skipped:0},parts=[],byKey=new Map(pages.map(p=>[p.n+'|'+p.date,p]));
  for(const r of o.records){const page=byKey.get(r.issue+'|'+r.date);if(!page?.html){count.noPage.push(r.issue);continue}
    let p;try{p=t.parseIssue(page.html,r)}catch(x){count.bad.push(r.issue);continue}
    if(p.conflict){count.conflict.push(r.issue);continue}if(!p.listed)count.empty.push(r.issue);count.pages++;count.listed+=p.listed;count.skipped+=p.skipped;parts.push(...p.records)}
  const known=new Set(o.records.map(r=>r.issue+'|'+r.date));
  return {ordinary:o,extra:e,parts,count,unlisted:pages.filter(p=>!known.has(p.n+'|'+p.date)).map(p=>({n:p.n,date:p.date,head:(p.html||'').replace(/<[^>]*>/g,' ').match(/Issue No\s*:[\s\S]{0,60}/i)?.[0].replace(/\s+/g,' ')||null}))}}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
  const [from,to]=process.argv.slice(2);if(!from||!to)throw Error('Use: node scripts/gazette-pages.mjs <folder with the pages> <new folder>');
  const t=parsers(),read=f=>gunzipSync(fs.readFileSync(path.join(from,f))).toString();fs.mkdirSync(to,{recursive:true});
  for(const y of fs.readdirSync(from).map(f=>f.match(/^issues-(\d{4})\.jsonl\.gz$/)?.[1]).filter(Boolean).sort().reverse()){
    const r=year(t,+y,{ordinary:read('ordinary-'+y+'.html.gz'),extra:read('extra-'+y+'.html.gz'),pages:read('issues-'+y+'.jsonl.gz').split('\n').filter(Boolean).map(JSON.parse)});
    for(const k of ['parts','ordinary','extra'])fs.writeFileSync(path.join(to,k+'-'+y+'.json'),JSON.stringify(r[k].records||r[k]));
    console.log(JSON.stringify({year:+y,parts:r.parts.length,...r.count,extraListed:r.extra.observedRows,extra:r.extra.records.length,blank:r.extra.blank,ordinaryListed:r.ordinary.observedRows,unlisted:r.unlisted}))}}
