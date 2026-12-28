// Publishes the text of orders for the website's reader (src/server/reader.js) in public/read: one small file for each document and one list.
// Machine-read text of official orders only, without phone numbers and addresses (read-documents.mjs removes them). Files are removed after ten days;
// what was read from them stays with the record. node scripts/read-texts.mjs takes over the documents already saved in data/documents.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
export const MOST_A_DAY=100,MOST_TEXT=14000,KEEP_DAYS=10;
const dayOf=()=>new Date(Date.now()+19800000).toISOString().slice(0,10),name=id=>id.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,100)+'.json';
const list=dir=>{try{return JSON.parse(fs.readFileSync(path.join(dir,'index.json'),'utf8'))}catch{return []}};
// Returns true when a new or changed text was added. The newest come first in the list, so they are read first.
export function publishText(r,pages,{dir='public/read',today=dayOf(),most=MOST_A_DAY}={}){
  let left=MOST_TEXT;const kept=[];for(const p of pages){if(p.method==='failed'||!p.text||left<200)continue;const text=p.text.slice(0,left);left-=text.length;kept.push({page:p.page,method:p.method,text})}
  if(!r.source||kept.reduce((n,p)=>n+p.text.length,0)<300)return false;
  const body=JSON.stringify({id:r.id,source:r.source,pages:kept})+'\n',hash=createHash('sha256').update(body).digest('hex').slice(0,12),old=list(dir);
  if(old.some(x=>x.id===r.id&&x.hash===hash)||old.filter(x=>x.on===today&&x.id!==r.id).length>=most)return false;
  fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,name(r.id)),body);save(dir,[{id:r.id,file:name(r.id),hash,on:today},...old.filter(x=>x.id!==r.id)]);return true}
const save=(dir,rows)=>fs.writeFileSync(path.join(dir,'index.json'),'['+rows.map(x=>'\n'+JSON.stringify(x)).join(',')+'\n]\n');
export function clearOld({dir='public/read',today=dayOf(),days=KEEP_DAYS}={}){const all=list(dir),since=new Date(Date.parse(today)-days*86400000).toISOString().slice(0,10),stay=all.filter(x=>x.on>=since);
  if(stay.length<all.length){for(const x of all)if(x.on<since)fs.rmSync(path.join(dir,x.file),{force:true});save(dir,stay)}return all.length-stay.length}
export function fromSaved(from='data/documents',options={}){let n=0;for(const f of fs.existsSync(from)?fs.readdirSync(from).filter(f=>f.endsWith('.json')):[]){const d=JSON.parse(fs.readFileSync(path.join(from,f),'utf8'));if(d.id&&d.source&&d.text&&publishText(d,d.text,options))n++}return n}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)console.log('Texts for the reader: '+fromSaved()+' added, '+clearOld()+' old ones removed');
