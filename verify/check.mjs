// Temporary second check: every figure on a restored reading stands in the official text.
import fs from 'node:fs';import vm from 'node:vm';
import {server,shared} from '../scripts/assemble.mjs';
const c=vm.createContext({URL,URLSearchParams,TextEncoder,TextDecoder,Blob,btoa,atob,Response,Request,Headers,crypto,console});
vm.runInContext('const PAGE="";'+shared()+server().replace(/export default/,'globalThis.w=')+';globalThis.f=figuresIn;globalThis.m=moneyIn',c);
const SITE='https://tamil-nadu-data-watch.tndatawatch.workers.dev';let n=0,shown=0;const bad=[];
for(const file of fs.readdirSync('verify/text')){const d=JSON.parse(fs.readFileSync('verify/text/'+file,'utf8')),text=d.pages.map(p=>p.text||'').join('\n');n++;
  const a=await fetch(SITE+'/api/record/'+encodeURIComponent(d.id)+'?v=check');if(!a.ok){bad.push(d.id+' HTTP '+a.status);continue}const s=(await a.json()).story;if(!s)continue;shown++;
  const figs=c.f(text),money=c.m(text),has=v=>figs.some(x=>Math.abs(x-v)<1e-6),sum=rs=>money.some(x=>Math.abs(x-rs)<Math.max(1,rs*1e-6))||[rs,rs/1e7,rs/1e5].some(has);
  const miss=[];s.numbers.forEach((x,i)=>{if(x.rs!=null?!sum(x.rs):!c.f(x.v).every(has))miss.push('numbers.'+i+'='+(x.rs??x.v))});
  s.tables.forEach((t,i)=>{if(!sum(t.total)||!t.rows.every(r=>sum(r.rs)))miss.push('tables.'+i)});
  s.points.forEach((p,i)=>{if(!c.f(p.x[0]).every(has))miss.push('points.'+i+' '+p.x[0])});
  if(miss.length)bad.push(d.id+' '+miss.join('; '))}
console.log('RESULT|texts '+n+', readings shown '+shown+', with a figure not found '+bad.length);for(const x of bad)console.log('RESULT|'+x);
