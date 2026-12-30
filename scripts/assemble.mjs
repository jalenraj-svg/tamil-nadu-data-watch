import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
// The source is kept in small files by subject and joined in this order. A name declared in one file is visible in all of them.
const SERVER=['core','amounts','gazette','tenders','identity','store','registry','verify','gazette-checks','external','sources','inbox','jobs','reader','queue','coverage','search','pages','health','partner','routes','main'],UI=['base','home','filters','navigation','browse','record','pictures','coverage','district','insights','numbers','wanted','parliament','policies','events'],STYLES=['style.css','style-search.css'];
// Every src/server/site-*.js adds one official or open source by itself, so that new sources never touch the same lines.
const sites=()=>fs.readdirSync(new URL('../src/server/',import.meta.url)).filter(f=>/^site-[a-z0-9-]+\.js$/.test(f)).sort().map(f=>f.slice(0,-3)),order=()=>SERVER.flatMap(f=>f==='sources'?[f,...sites()]:[f]);
const get=x=>fs.readFileSync(new URL('../src/'+x,import.meta.url),'utf8');
export const shared=()=>get('shared.js'),server=()=>order().map(f=>get('server/'+f+'.js')).join(''),ui=()=>UI.map(f=>get('ui/'+f+'.js')).join(''),styles=()=>STYLES.map(get).join('');
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
  // Script and styles are static files with a versioned address, so browsers keep them and visits cost no Worker time.
  let page=get('index.html');
  for(const [f,body] of [['app.js',shared()+ui()],['style.css',styles()]]){fs.writeFileSync('public/'+f,body);page=page.replace('"/'+f+'"','"/'+f+'?v='+createHash('sha256').update(body).digest('hex').slice(0,10)+'"')}
  fs.writeFileSync('worker/index.js','const PAGE='+JSON.stringify(page)+';\n'+shared()+server());
}
