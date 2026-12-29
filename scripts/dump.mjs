import {parse,record,LIST} from './cag-reports.mjs';import fs from 'node:fs';const all=[];
for(let p=1;p<=12;p++){const r=await fetch(LIST+'&page='+p,{headers:{'user-agent':'TamilNaduDataWatch/1.0 (public-interest records; +https://tamil-nadu-data-watch.tndatawatch.workers.dev)'}}),h=await r.text(),d=parse(h);console.log(p,r.status,h.length,d?.total,d?.rows.length);if(d)all.push(...d.rows);if(p===1&&!d?.rows.length)fs.writeFileSync('cag-page.html',h);await new Promise(f=>setTimeout(f,2000))}
fs.writeFileSync('cag-list.json',JSON.stringify(all.map(r=>({raw:r,rec:record(r)})),null,0));
// 1798529580
