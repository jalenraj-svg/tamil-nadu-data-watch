import fs from 'node:fs';
const get=x=>fs.readFileSync(x,'utf8');
fs.writeFileSync('worker/index.js','const SEED='+get('src/seed.json')+';\nconst BACKFILL='+get('src/backfill.json')+';\nconst PAGE='+JSON.stringify(get('src/index.html'))+';\nconst STYLE='+JSON.stringify(get('src/style.css'))+';\nconst APP='+JSON.stringify(get('src/app.js'))+';\n'+get('src/server.js').replace(/^export default /m,()=>get('src/records.js')+'\nexport default '));
