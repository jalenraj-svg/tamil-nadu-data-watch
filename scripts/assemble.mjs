import fs from 'node:fs';
import {createHash} from 'node:crypto';
const get=x=>fs.readFileSync(x,'utf8');
// Script and styles are static files with a versioned address, so browsers keep them and visits cost no Worker time.
let page=get('src/index.html');
for(const f of ['app.js','style.css']){const body=f==='app.js'?get('src/shared.js')+get('src/app.js'):get('src/'+f);fs.writeFileSync('public/'+f,body);page=page.replace('"/'+f+'"','"/'+f+'?v='+createHash('sha256').update(body).digest('hex').slice(0,10)+'"')}
fs.writeFileSync('worker/index.js','const SEED='+get('src/seed.json')+';\nconst BACKFILL='+get('src/backfill.json')+';\nconst PAGE='+JSON.stringify(page)+';\n'+'const SUMMARIES='+get('src/summaries.json').trim()+';\n'+get('src/shared.js')+get('src/server.js').replace(/^export default /m,()=>get('src/records.js')+'\nexport default '));
