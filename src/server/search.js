// Official subjects are mostly in English, so common Tamil search words also look for the English one. Matched by word stem.
const TAMIL_WORDS=Object.entries({'குடிநீர்':'water','நீர்':'water','தண்ணீர்':'water','பள்ளி':'school','கல்வி':'education','கல்லூரி':'college','மாணவ':'student','மருத்துவமனை':'hospital','மருத்துவ':'medical','சுகாதார':'health','சாலை':'road','நெடுஞ்சாலை':'highway','பால':'bridge','பேருந்து':'bus','போக்குவரத்து':'transport','விவசாய':'farmer','உழவர்':'farmer','வேளாண்':'agriculture','மீனவ':'fishermen','மீன்':'fisheries','வீட்டு':'housing','வீடு':'house','நில':'land','மின்':'electric','மின்சார':'electric','எரிசக்தி':'energy','வன':'forest','சுற்றுச்சூழல்':'environment','மகளிர்':'women','பெண்':'women','குழந்தை':'child','ஓய்வூதிய':'pension','நல':'welfare','நிதி':'fund','வரி':'tax','வெள்ள':'flood','வறட்சி':'drought','புயல்':'cyclone','தேர்தல்':'election','ஊராட்சி':'panchayat','நகராட்சி':'municipal','மாநகராட்சி':'corporation','கோயில்':'temple','கோவில்':'temple','சென்னை':'chennai','மதுரை':'madurai','கோயம்புத்தூர்':'coimbatore','கோவை':'coimbatore','திருச்சி':'tiruchirappalli','சேலம்':'salem','திட்ட':'scheme','விதி':'rules','சட்ட':'act','ஆணை':'order','கட்டட':'building','கட்டிட':'building'}).sort((a,b)=>b[0].length-a[0].length);
const inEnglish=w=>/[\u0b80-\u0bff]/.test(w)?TAMIL_WORDS.find(([k])=>w===k||(k.length>=3&&w.startsWith(k.replace(/்$/,''))))?.[1]:null;
const englishQuery=q=>/[\u0b80-\u0bff]/.test(q)?str(q).split(/\s+/).map(w=>inEnglish(w)||w).join(' '):q;
// Every word must match; words match from their beginning and numbers exactly. "G.O.", "No." and similar are ignored.
function ftsQuery(q){const words=str(q).toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(w=>w&&!['g','o','go','no','nos','dt','dated','the','of','and'].includes(w)).slice(0,8);return {match:words.map(w=>{const en=inEnglish(w);return /^\d+$/.test(w)?'"'+w+'"':en?'("'+w+'"* OR "'+en+'"*)':'"'+w+'"*'}).join(' AND '),numbers:words.filter(w=>/^\d+$/.test(w))}}
const isDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'');
// Exact totals above this would mean reading every match; the site then shows "50,000+".
const COUNT_CAP=50000;
const GROUPS={o:['go','letter','cited'],g:['extraordinary','ordinary'],d:['act','policy','budget','charter','document']};
async function searchRecords(env,p){
  const where=[],args=[],bind=v=>{args.push(v);return '?'+args.length};let from='records r';
  const q=str(p.get('q')).slice(0,150),grp={orders:'o',gazette:'g',documents:'d'}[p.get('group')],kind=p.get('kind'),f=ftsQuery(q);
  if(q&&!f.match)return {count:0,results:[],groups:{}};
  if(f.match){from='records_fts f JOIN records r ON r.n=f.rowid';where.push('records_fts MATCH '+bind(f.match))}
  where.push('r.same_as IS NULL');
  const scope=where.slice(),scopeArgs=args.slice();
  if(grp)where.push('r.grp='+bind(grp));if(/^[a-z]{2,15}$/.test(kind||''))where.push('r.kind='+bind(kind));
  if(p.get('dept')){const name=p.get('dept').slice(0,150),m=(await readCache(env,'deptmap'))?.data||{},all=[...new Set([name,...(!grp||grp==='o'?m.o?.[name]||[]:[]),...(!grp||grp==='g'?m.g?.[name]||[]:[]),...(!grp||grp==='d'?m.d?.[name]||[]:[])])].slice(0,60);where.push('r.dept IN ('+all.map(bind).join(',')+')')}
  if(isDate(p.get('from')))where.push('r.date>='+bind(p.get('from').replace(/-01-01$/,'')));if(isDate(p.get('to')))where.push('r.date<='+bind(p.get('to')));
  const gov=govRanges(p.get('gov'));if(p.get('gov')){if(!gov.length)return {count:0,results:[]};where.push('('+gov.map(([a,b])=>'(r.date>='+bind(a)+(b?' AND r.date<='+bind(b):'')+')').join(' OR ')+')')}
  const exporting=p.get('export')==='1',after=Math.max(0,Math.floor(Number(p.get('after'))||0)),countWhere=where.slice(),countArgs=args.slice();
  // Downloads continue from the last record's number, which avoids rereading earlier pages.
  if(exporting)where.push('r.n>'+bind(after));
  // Pages after the first continue from the last record shown, so deep pages cost the same as the first one.
  const cursor=str(p.get('cursor')).match(/^(\d{4}(?:-\d{2}-\d{2})?)\.(\d+)$/),useCursor=cursor&&!exporting&&!f.numbers.length;
  if(useCursor){const d=bind(cursor[1]),n=bind(Number(cursor[2]));where.push('(r.date<'+d+' OR (r.date='+d+' AND r.n>'+n+'))')}
  const filtered=where.length?' WHERE '+where.join(' AND '):'',simple=grp&&countWhere.length===2;
  const limit=Math.max(1,Math.min(exporting?500:50,Number(p.get('limit'))||20)),offset=Math.max(0,Math.min(100000,Math.floor(Number(p.get('offset'))||0)));
  const best=f.numbers.length&&!exporting?"(' '||replace(replace(replace(r.ref,'.',' '),')',' '),'/',' ')||' ' LIKE "+bind('% '+f.numbers[0]+' %')+') DESC,':'';
  const list=env.DB.prepare('SELECT r.* FROM '+from+filtered+(exporting?' ORDER BY r.n LIMIT '+limit:' ORDER BY '+best+'r.date DESC,r.n LIMIT '+limit+' OFFSET '+(useCursor?0:offset))).bind(...args);
  let count=null,groups;let saved=simple?(await readCache(env,'home'))?.data:null;if(saved&&!GROUPS[grp].some(k=>saved.years?.[k]))saved=null;
  const statements=[list];
  if(saved)count=Object.entries(saved.years).filter(([k])=>GROUPS[grp].includes(k)).reduce((n,[,v])=>n+v.count,0);
  else if(!after)statements.push(env.DB.prepare('SELECT count(*) c FROM (SELECT 1 FROM '+from+(countWhere.length?' WHERE '+countWhere.join(' AND '):'')+' LIMIT '+(COUNT_CAP+1)+')').bind(...countArgs));
  if(f.match&&p.get('groups')==='1')statements.push(env.DB.prepare('SELECT r.grp,count(*) c FROM '+from+' WHERE '+scope.join(' AND ')+' GROUP BY 1').bind(...scopeArgs));
  const rs=await env.DB.batch(statements);if(!saved&&!after)count=rs[1].results[0].c;const capped=count>COUNT_CAP;if(capped)count=COUNT_CAP;
  if(p.get('groups')==='1'&&f.match)groups=Object.fromEntries(rs.at(-1).results.map(g=>[{g:'gazette',o:'orders',d:'documents'}[g.grp],g.c]));
  const end=rs[0].results.at(-1);
  return {count,...(capped?{more:true}:{}),...(end&&!exporting&&!f.numbers.length&&rs[0].results.length===limit?{cursor:end.date+'.'+end.n}:{}),...(exporting?{after:rs[0].results.at(-1)?.n||after}:{}),results:rs[0].results.map(r=>shape(r)),...(groups?{groups}:{})};
}
