import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
// The source is kept in small files by subject and joined in this order. A name declared in one file is visible in all of them.
const SERVER=['core','usage','amounts','gazette','tenders','identity','store','registry','verify','gazette-checks','external','sources','inbox','jobs','reader','queue','coverage','search','views','pages','health','editorial','partner','routes','main'],UI=['base','home','filters','kept','position','navigation','browse','record','pictures','coverage','district','insights','numbers','wanted','rules','parliament','worldbank','policies','mine','events'],STYLES=['style.css','style-search.css'];
// Every src/server/site-*.js adds one official or open source by itself, so that new sources never touch the same lines.
const sites=()=>fs.readdirSync(new URL('../src/server/',import.meta.url)).filter(f=>/^site-[a-z0-9-]+\.js$/.test(f)).sort().map(f=>f.slice(0,-3)),order=()=>SERVER.flatMap(f=>f==='sources'?[f,...sites()]:[f]);
const get=x=>fs.readFileSync(new URL('../src/'+x,import.meta.url),'utf8');
// What the picture queue may ask for (src/server/editorial.js): the proposals marked "generate", without their reasons.
const toDraw=()=>'const SCENES_TO_DRAW='+JSON.stringify(JSON.parse(get('../automation/scene-proposals.json')).scenes.filter(s=>s.generate).map(s=>({id:s.id,subject:s.subject,draw:s.prompt,alt_en:s.alt_en,alt_ta:s.alt_ta})))+';\n';
export const shared=()=>get('shared.js'),server=()=>toDraw()+order().map(f=>get('server/'+f+'.js')).join(''),ui=()=>UI.map(f=>get('ui/'+f+'.js')).join(''),styles=()=>STYLES.map(get).join('');
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
  // Script and styles are static files with a versioned address, so browsers keep them and visits cost no Worker time.
  let page=get('index.html');
  // The five portraits and the card logo are only drawn on a record's info card, so the browser fetches them then, not on every visit.
  const art=shared().split('\n').filter(l=>/^const (CM_PORTRAITS|CARD_LOGO)=/.test(l));
  if(art.length!==2)throw Error('Card art not found in shared.js');
  const cards=art.map(l=>l.slice(6)).join('\n')+'\n';fs.writeFileSync('public/card-art.js',cards);
  const light=art.reduce((s,l)=>s.replace(l,()=>l.startsWith('const CARD_LOGO')?"let CARD_LOGO='';":'let CM_PORTRAITS={};'),shared());
  const script=(light+ui()).replace("'/card-art.js'","'/card-art.js?v="+createHash('sha256').update(cards).digest('hex').slice(0,10)+"'");
  for(const [f,body] of [['app.js',script],['style.css',styles()]]){fs.writeFileSync('public/'+f,body);page=page.replace('"/'+f+'"','"/'+f+'?v='+createHash('sha256').update(body).digest('hex').slice(0,10)+'"')}
  fs.writeFileSync('worker/index.js','const PAGE='+JSON.stringify(page)+';\n'+shared()+server());
}
