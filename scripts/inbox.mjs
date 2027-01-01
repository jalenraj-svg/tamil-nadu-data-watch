// Puts collected records into the import inbox: node scripts/inbox.mjs <source id> <file.json> [name]
// Checks every record, drops repeats and rows that are already in another file, writes public/import/<source>/<name>.json and lists it.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {server,shared} from './assemble.mjs';
export const DIR='public/import',INDEX=DIR+'/index.json',MOST=500;
export function tools(){const c=vm.createContext({URL,URLSearchParams,TextEncoder,btoa,atob,console});vm.runInContext('const PAGE="";'+shared()+server().replace(/export default/,'globalThis.w=')+';globalThis.t={inboxProblem,inboxRow,SOURCES,slug,docName,plain,unentity,parseRows,allowedLink,isoDMY,goKey,linkKey,cleanGO}',c);return c.t}
export const hashOf=text=>createHash('sha256').update(text).digest('hex').slice(0,12);
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
export function files(){return fs.existsSync(DIR)?fs.readdirSync(DIR,{recursive:true}).map(String).filter(f=>f.endsWith('.json')&&f!=='index.json').sort():[]}
export function reindex(){const old=new Map((fs.existsSync(INDEX)?read(INDEX):[]).map(x=>[x.file,x])),list=files().map(f=>{const text=fs.readFileSync(path.join(DIR,f),'utf8'),rows=JSON.parse(text);return {file:f.split(path.sep).join('/'),hash:hashOf(text),rows:rows.length,source:f.split(path.sep)[0],prio:old.get(f)?.prio??2}});fs.writeFileSync(INDEX,'['+list.map(x=>'\n'+JSON.stringify(x)).join(',')+'\n]\n');return list}
export function add(source,rows,name=new Date().toISOString().slice(0,10)){
  if(!/^[a-z0-9_-]+$/i.test(source)||!/^[a-z0-9_-][a-z0-9_.-]*$/i.test(name))throw Error('Invalid batch name');
  const t=tools(),known=new Set(files().flatMap(f=>read(path.join(DIR,f)).map(r=>r.id+'|'+r.source))),seen=new Set(),good=[],refused={};let repeated=0;
  for(const r of rows){const p=r.origin!==source?'origin':t.inboxProblem(r),k=r.id+'|'+r.source;if(p){refused[p]=(refused[p]||0)+1;continue}if(known.has(k)||seen.has(k)){repeated++;continue}seen.add(k);good.push(r)}
  fs.mkdirSync(path.join(DIR,source),{recursive:true});let suffix=good.length>MOST?1:0;
  for(let i=0;i<good.length;i+=MOST){
    const text='['+good.slice(i,i+MOST).map(r=>'\n'+JSON.stringify(r)).join(',')+'\n]\n';
    for(;;){
      const file=path.join(DIR,source,name+(suffix?'-'+suffix:'')+'.json');suffix++;
      try{fs.writeFileSync(file,text,{flag:'wx'});break}catch(e){if(e.code!=='EEXIST')throw e}
    }
  }
  reindex();return {given:rows.length,stored:good.length,repeated,refused}}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){const [source,file,name]=process.argv.slice(2);if(!source||!file)throw Error('Use: node scripts/inbox.mjs <source id> <file.json> [name]');console.log(JSON.stringify(add(source,read(file),name)))}
