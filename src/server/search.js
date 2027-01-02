// Official subjects are mostly in English, so common Tamil search words also look for the English one. Matched by word stem.
// Two spellings are separated by |; the tender archive, which takes one, gets the first.
const TAMIL_WORDS=Object.entries({'தடுப்பூசி':'vaccine|vaccination|immunisation','மாவட்ட':'district','மெட்ரோ':'metro','சேவை':'service|sevai','தள்ளுபடி':'waiver|waiving|waived|write off','குடிநீர்':'water','நீர்':'water','தண்ணீர்':'water','பள்ளி':'school','கல்வி':'education','கல்லூரி':'college','மாணவ':'student','மருத்துவமனை':'hospital','மருத்துவ':'medical','சுகாதார':'health','சாலை':'road','நெடுஞ்சாலை':'highway','பால':'bridge','பேருந்து':'bus','போக்குவரத்து':'transport','விவசாய':'farmer','உழவர்':'farmer','வேளாண்':'agriculture','மீனவ':'fishermen','மீன்':'fisheries','வீட்டு':'housing','வீடு':'house','நில':'land','மின்':'electric','மின்சார':'electric','எரிசக்தி':'energy','வன':'forest','சுற்றுச்சூழல்':'environment','மகளிர்':'women','பெண்':'women','குழந்தை':'child','ஓய்வூதிய':'pension','நல':'welfare','நிதி':'fund','வரி':'tax','வெள்ள':'flood','வறட்சி':'drought','புயல்':'cyclone','தேர்தல்':'election','ஊராட்சி':'panchayat','நகராட்சி':'municipal','மாநகராட்சி':'corporation','கோயில்':'temple','கோவில்':'temple','திட்ட':'scheme','விதி':'rules','சட்ட':'act','ஆணை':'order','கட்டட':'building','கட்டிட':'building',
  'வருவாய்':'revenue','காவல்':'police','தொழிலாளர்':'labour','கைத்தறி':'handloom','நெசவாளர்':'weaver','கதர்':'khadi','சுற்றுலா':'tourism','விளையாட்டு':'sports','இளைஞர்':'youth','கூட்டுறவு':'co-operative|cooperative','பேரிடர்':'disaster','நிவாரண':'relief','மதுவிலக்கு':'prohibition','அறநிலைய':'endowment','உள்ளாட்சி':'local bodies','ஊரக':'rural','நகர்ப்புற':'urban','பேரூராட்சி':'town panchayat','நீதிமன்ற':'court','சிறை':'prison','பல்கலைக்கழக':'university','ஆசிரியர்':'teacher','செவிலியர்':'nurse','ஓட்டுநர்':'driver','ரயில்':'railway','இரயில்':'railway','கால்வாய்':'canal','பாசன':'irrigation','கழிவுநீர்':'sewerage','சந்தை':'market','மாற்றுத்திறனாளி':'differently abled','ஆதிதிராவிடர்':'adi dravidar','பிற்படுத்தப்பட்ட':'backward','சிறுபான்மை':'minorities','காப்பீடு':'insurance','காப்பீட்டு':'insurance','கடன்':'loan','திருமண':'marriage','எடுப்பு':'acquisition','கையகப்படுத்த':'acquisition','புறம்போக்கு':'poramboke','கனிம':'mineral','விதை':'seed','பயிர்':'crop','தோட்டக்கலை':'horticulture','மழை':'rain','சூரிய':'solar','நியமன':'appointment','விடுமுறை':'holiday','ஒப்பந்தப்புள்ளி':'tender','அரசிதழ்':'gazette','திரைப்பட':'film','ஆணைய':'commission','சட்டமன்ற':'legislative','சட்டப்பேரவை':'legislative assembly','மின்னணு':'electronic','பால்வள':'dairy','திட்டமிடல்':'planning','நிலுவை':'arrears','நிலக்கரி':'coal','நிலைய':'station'}).sort((a,b)=>b[0].length-a[0].length);
// Other places whose name contains a district's name. Chinna Salem is a town in Kallakurichi district.
const NOT_DISTRICT={Salem:['chinna salem']};
const isTamil=w=>/[\u0b80-\u0bff]/.test(w);
const findDistrict=w=>{const x=str(w).toLowerCase();return DISTRICTS.find(d=>d.some((s,i)=>i&&isTamil(s)?x.startsWith(s):s.toLowerCase()===x))};
// One word or phrase for the index. A star matches any ending; Tamil words always may continue, because endings are joined to them.
const term=w=>'"'+w.replace(/\*$/,'')+'"'+(w.endsWith('*')||isTamil(w)?'*':''),anyOf=list=>'('+list.map(term).join(' OR ')+')';
// The topics of src/shared.js as index words: [words in the subject, words in the department name].
const SECTORS={health:['health*|hospital*|medical*|clinic*|nurse*|nursing|மருத்துவ|சுகாதார','health'],water:['water*|drought*|borewell*|sewer*|sewage|irrigation|dam|canal*|குடிநீர|நீர்வள|பாசன','water resources'],agriculture:['agri*|farm*|crop*|fisher*|dairy*|animal husbandry|veterinar*|வேளாண|உழவர|விவசாய|மீனவ','agriculture|animal husbandry'],education:['school*|educat*|college*|universit*|student*|librar*|பள்ளி|கல்வி|கல்லூரி','education'],transport:['transport*|bus|buses|metro|railway*|port|ports|போக்குவரத்த|பேருந்த','transport'],road:['road*|highway*|bridge*|சாலை|நெடுஞ்சாலை','highways'],housing:['housing|slum*|house site*|patta*|land acquisition|acquisition of land*|வீட்டுவசதி|நில எடுப்ப','housing'],energy:['energy|electric*|solar|tneb|tangedco|power plant*|power project*|power generation|power supply|wind power|எரிசக்தி|மின்சார','energy'],environment:['environment*|forest*|climate|wildlife|pollution|சுற்றுச்சூழல|வனத்த|காலநிலை','environment|forests'],welfare:['welfare|pension*|women*|child*|differently abled|social justice|adi dravidar*|மகளிர|ஓய்வூதிய|நலத்திட்ட','social welfare|adi dravidar|differently abled|backward classes|social justice'],finance:['finance|tax*|gst|budget*|borrowing*|treasury|treasuries|registration|loan|loans|வணிகவரி|வரவு செலவ','finance|commercial taxes'],works:['civil works|construction*|building*|municipal*|corporations|improvement works|கட்டட|கட்டிட','public works']};
// Other names for one word: short forms, one word written as two, and Tamil words typed in English letters. Fixed list, only sure pairs.
const ALIASES={cmrl:'chennai metro|metro rail',maws:'municipal administration',pwd:'public works',twad:'twad|water supply and drainage',tangedco:'tangedco|generation and distribution',hrce:'religious and charitable endowments',tnhb:'housing board',esevai:'e sevai',sevai:'sevai|service',startup:'start up',startups:'start up',byelection:'bye election|by election',newborn:'new born',waiver:'waiving|waived|write off',varatchi:'drought',nivaranam:'relief',payir:'crop',kadan:'loan',kudineer:'water',kudineerthittam:'water',thittam:'scheme',palli:'school',maruthuvam:'medical',maruthuvamanai:'hospital',saalai:'road',vivasayi:'farmer',vivasayam:'agriculture',meenavar:'fishermen',magalir:'women',oivoothiyam:'pension',namakku:'namakku|namakkaaga',naame:'naame|naamae'};
// "19058" is written 19,058 in a subject, which the index holds as two words.
const figure=w=>w.length>=4&&!/^0|^(?:18|19|20)\d\d$/.test(w)?'("'+w+'" OR "'+Number(w).toLocaleString('en-IN').replace(/,/g,' ')+'")':'"'+w+'"';
const inEnglish=w=>isTamil(w)?findDistrict(w)?.[1]||TAMIL_WORDS.find(([k])=>w===k||(k.length>=3&&w.startsWith(k.replace(/்$/,''))))?.[1]:null;
const englishQuery=q=>isTamil(q)?str(q).split(/\s+/).map(w=>inEnglish(w)?.split('|')[0]||w).join(' '):q;
// Every word must match, a district in any of its spellings; words match from their beginning and numbers exactly. "G.O.", "No." and similar are ignored.
function ftsQuery(q){const words=str(q).toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(w=>w&&!['g','o','go','no','nos','dt','dated','the','of','and'].includes(w)).slice(0,8);return {match:words.map(w=>{const en=Object.hasOwn(ALIASES,w)?ALIASES[w]:inEnglish(w),place=findDistrict(w);return /^\d+$/.test(w)?figure(w):place?'("'+w+'"* OR '+place.slice(1).map(term).join(' OR ')+')':en?'("'+w+'"* OR '+en.split('|').map(x=>'"'+x+'"*').join(' OR ')+')':'"'+w+'"*'}).join(' AND '),numbers:words.filter(w=>/^\d+$/.test(w))}}
const isDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'');
// Exact totals above this would mean reading every match; the site then shows "50,000+".
const COUNT_CAP=50000;
const GROUPS={o:['go','letter','cited'],g:['extraordinary','ordinary','part'],d:['act','policy','budget','charter','document','audit']};
// Deep search: the same word index, asked again with other names for the same things and then with one word left out.
// A fixed list and simple spelling help, no model. Each group holds words which may stand for one another.
const SAME=['school|education','college|university','student|scholarship|hostel','teacher|teachers','water|drinking water|irrigation','road|highway|bridge','hospital|medical|health|clinic','farmer|agriculture|crop','fisherman|fishermen|fisheries','house|housing','pension|assistance|allowance','job|employment|recruitment|appointment','electricity|power|energy','bus|transport','flood|disaster|relief','toilet|sanitation','sewage|sewerage|drainage','women|woman|girl','child|children|anganwadi','disabled|disability|differently abled','poor|welfare','ration|food|civil supplies','loan|subsidy|grant','building|construction','temple|endowments','police|home','tax|taxes','salary|pay','land|survey|patta','industry|industries','forest|wildlife','sports|stadium','tourism|tourist','weaver|handloom','milk|dairy','cooperative|co-operative','library|libraries','court|judicial','fire|rescue','rural|village','urban|municipal','minority|minorities','sanction|sanctioned','metro|rail'].map(x=>x.split('|'));
// Words about the asking rather than about the record.
const FILLER=new Set('a an the of and or for in on at to from by with about is are was were be what which where when who how show me find get list all any new latest please tamil nadu tn government govt order orders go g o no nos dt dated scheme schemes details information record records document documents அரசு அரசாணை அரசின் தமிழ்நாடு பற்றி பற்றிய குறித்த தொடர்பான வேண்டும் திட்டம் பதிவு பதிவுகள் ஆணை எது என்ன'.split(' '));
const KNOWN=[...new Set([...SAME.flat(),...DISTRICTS.map(d=>d[0].toLowerCase()),...TAMIL_WORDS.flatMap(([,v])=>v.split('|'))])].filter(w=>w.length>=5&&!w.includes(' '));
// One letter wrong, missing, extra or swapped.
function oneOff(a,b){if(a===b||Math.abs(a.length-b.length)>1)return false;let i=0;while(i<a.length&&a[i]===b[i])i++;
  return a.slice(i+1)===b.slice(i+1)||a.slice(i)===b.slice(i+1)||a.slice(i+1)===b.slice(i)||(a.slice(i,i+2)===b[i+1]+b[i]&&a.slice(i+2)===b.slice(i+2))}
function deepQuery(q){
  let text=str(q).normalize('NFC').toLowerCase().slice(0,150);const fixed=[],years=[];
  text=text.replace(/\b((?:19|20)\d\d)\s*[-–]\s*(\d{2}|\d{4})\b/g,(_,a,b)=>{fixed.push('"'+a+' '+b.slice(-2)+'"');return ' '});
  const words=[];for(const w of text.split(/[^\p{L}\p{M}\p{N}]+/u)){if(!w||FILLER.has(w))continue;
    if(/^(18|19|20)\d\d$/.test(w))years.push(+w);else if(/^\d+$/.test(w))fixed.push(figure(w));else if(w.length>1&&!words.includes(w))words.push(w)}
  let district='';const keywords=[],groups=words.slice(0,6).map(w=>{
    const place=findDistrict(w);if(place){district||=place[0];return anyOf([w+'*',...place.slice(1)])}
    let en=(Object.hasOwn(ALIASES,w)?ALIASES[w]:inEnglish(w))?.split('|')||[];
    // Four letters can be a longer word with one letter left out ("watr"); the typed word is searched for too.
    if(!isTamil(w)&&w.length>=4&&!en.length&&!KNOWN.includes(w)){const near=KNOWN.find(k=>oneOff(w,k));if(near)en=[near]}
    const base=[w,w.replace(/s$/,''),...en],same=SAME.filter(g=>g.some(x=>base.includes(x))).flat();
    keywords.push(en[0]||w);return anyOf([...new Set([w,...en,...same])].map(x=>x+'*'))});
  const all=list=>[...fixed,...list].join(' AND '),tiers=[];
  const exact=ftsQuery(q).match;if(exact)tiers.push(['exact',exact,[]]);
  if(groups.length||fixed.length)tiers.push(['related',all(groups),years]);
  // One word may be missing; numbers and years stay.
  if(groups.length>1)tiers.push(['partial',[...fixed,'('+groups.map((_,i)=>'('+groups.filter((_,j)=>i!==j).join(' AND ')+')').join(' OR ')+')'].join(' AND '),years]);
  else if(groups.length&&fixed.length)tiers.push(['partial',all([]),years]);
  return {tiers:tiers.filter(t=>t[1]),keywords:keywords.slice(0,2).join(' '),district};
}
// Answers are kept for a few minutes, and new ones are limited, so that the button cannot be used to run up reads.
const deepSaved=new Map();let deepMinute=0,deepAsked=0;
async function deepSearch(env,p){
  const q=str(p.get('q')).slice(0,150),{tiers,keywords,district}=deepQuery(q);
  if(p.get('words')==='1')return {keywords,district,results:[]};
  const key=JSON.stringify(['q','district','sector','group','kind','dept','from','to','gov'].map(k=>str(p.get(k)).normalize('NFC').toLowerCase())),now=Date.now(),old=deepSaved.get(key);
  if(old&&old.env===env&&now-old.at<300000)return old.answer;
  const minute=Math.floor(now/60000);if(minute!==deepMinute){deepMinute=minute;deepAsked=0}
  if(++deepAsked>40)return {busy:true,keywords,district,results:[]};
  const seen=new Set(),results=[];
  for(const [tier,match,years] of tiers){
    if(results.length>=20)break;
    for(const r of (await searchRecords(env,p,{match,years})).results)if(results.length<20&&!seen.has(r.id)){seen.add(r.id);results.push({...r,match:tier})}
  }
  const answer={keywords,district,results};deepSaved.set(key,{env,at:now,answer});if(deepSaved.size>100)deepSaved.delete(deepSaved.keys().next().value);
  return answer;
}
// "G.O. 464 dated 08.12.2026" or "health 464 2026": the date stands beside a record, not in its subject. Only when the words as typed find nothing
// is a full date, or a lone year, taken out of them and used as the date of the record.
function datedQuery(q){let from=null,to=null,rest=str(q).replace(/\b(\d{1,2})[.\/-](\d{1,2})[.\/-]((?:19|20)\d\d)\b|\b((?:19|20)\d\d)-(\d\d)-(\d\d)\b/,(m,d,mo,y,y2,mo2,d2)=>{const day=(y||y2)+'-'+(mo||mo2).padStart(2,'0')+'-'+(d||d2).padStart(2,'0');if(Number.isNaN(Date.parse(day)))return m;from=to=day;return ' '});
  if(!from){const years=rest.match(/(?<![\d–-])(?:19|20)\d\d(?![\d–-])/g)||[];if(years.length!==1)return null;from=years[0]+'-01-01';to=years[0]+'-12-31';rest=rest.replace(years[0],' ')}
  return ftsQuery(rest).match?{q:rest.replace(/\s+/g,' ').trim(),from,to}:null}
async function searchRecords(env,p,deep){
  const found=await searchWords(env,p,deep);if(deep||found.count!==0||p.get('from')||p.get('to'))return found;
  const d=datedQuery(str(p.get('q')).slice(0,150));if(!d)return found;
  const again=new URLSearchParams(p);for(const k of ['q','from','to'])again.set(k,d[k]);const byDate=await searchWords(env,again);return byDate.count?byDate:found;
}
async function searchWords(env,p,deep){
  const where=[],args=[],bind=v=>{args.push(v);return '?'+args.length};let from='records r';
  const q=str(p.get('q')).slice(0,150),place=p.get('district')?findDistrict(p.get('district')):null,sector=p.get('sector')?Object.hasOwn(SECTORS,p.get('sector'))&&SECTORS[p.get('sector')].map(x=>x.split('|')):null,grp={orders:'o',gazette:'g',documents:'d'}[p.get('group')],kind=p.get('kind'),f=deep?{match:deep.match,numbers:[]}:ftsQuery(q);
  if((q&&!f.match)||(p.get('district')&&!place)||sector===false)return {count:0,results:[],groups:{}};
  // District and sector are looked up in the same index as the words. A district counts only when the subject names it.
  const match=[f.match&&'('+f.match+')',place&&'({title} : ('+anyOf(place.slice(1))+(NOT_DISTRICT[place[0]]?' NOT '+anyOf(NOT_DISTRICT[place[0]]):'')+'))',sector&&'({title} : '+anyOf(sector[0])+' OR {dept} : '+anyOf(sector[1])+')'].filter(Boolean).join(' AND ');
  if(match){from='records_fts f JOIN records r ON r.n=f.rowid';where.push('records_fts MATCH '+bind(match))}
  where.push('r.same_as IS NULL');
  // A year-only date represents the whole year. Include it only if both bounds cover it.
  const start=p.get('from'),through=p.get('to');
  if(isDate(start))where.push('r.date>='+bind(start.replace(/-01-01$/,'')));
  if(isDate(through)){
    where.push('r.date<='+bind(through));
    if(!through.endsWith('-12-31'))where.push('r.date<>'+bind(through.slice(0,4)));
  }
  const gov=govRanges(p.get('gov'));if(p.get('gov')){if(!gov.length)return {count:0,results:[]};// A record with only a year, in a year when the government changed, belongs to no term.
    where.push('('+gov.map(([a,b])=>'(r.date>='+bind(a)+(b?' AND r.date<='+bind(b)+' AND r.date<>'+bind(b.slice(0,4)):'')+')').join(' OR ')+')')}
  // Category counts follow the dates chosen, not the category, kind or department.
  const scope=where.slice(),scopeArgs=args.slice();
  if(grp)where.push('r.grp='+bind(grp));if(/^[a-z]{2,15}$/.test(kind||''))where.push('r.kind='+bind(kind));
  if(p.get('dept')){const name=p.get('dept').slice(0,150),m=(await readCache(env,'deptmap'))?.data||{},all=[...new Set([name,...(!grp||grp==='o'?m.o?.[name]||[]:[]),...(!grp||grp==='g'?m.g?.[name]||[]:[]),...(!grp||grp==='d'?m.d?.[name]||[]:[])])].slice(0,60);where.push('r.dept IN ('+all.map(bind).join(',')+')')}
  if(deep){
    if(!match)return {results:[]};
    if(deep.years.length)where.push('('+deep.years.map(y=>'(r.date>='+bind(String(y))+' AND r.date<'+bind(String(y+1))+')').join(' OR ')+')');
    // Closest first, by the index's own score; newer first between equals.
    const found=await env.DB.prepare('SELECT r.* FROM '+from+' WHERE '+where.join(' AND ')+' ORDER BY f.rank,r.date DESC,r.n LIMIT 20').bind(...args).all();
    return {results:await withGazetteChecks(env,found.results.map(r=>shape(r)))};
  }
  const exporting=p.get('export')==='1',after=Math.max(0,Math.floor(Number(p.get('after'))||0)),countWhere=where.slice(),countArgs=args.slice();
  // Downloads continue from the last record's number, which avoids rereading earlier pages.
  if(exporting)where.push('r.n>'+bind(after));
  // Pages after the first continue from the last record shown, so deep pages cost the same as the first one.
  // Newest first. Only when a number is typed does the record with that document number stand above the rest.
  const rank=f.match&&f.numbers.length&&!exporting?'(CASE WHEN r.n IN (SELECT rowid FROM records_fts WHERE records_fts MATCH '+bind('{ref} : "'+f.numbers[0]+'"')+') THEN 0 ELSE 1 END)':'';
  const cursor=str(p.get('cursor')).match(/^(?:([0-2])\.)?(\d{4}(?:-\d{2}-\d{2})?)\.(\d+)$/),useCursor=cursor&&!exporting&&!!rank===(cursor[1]!=null);
  if(useCursor){const d=bind(cursor[2]),n=bind(Number(cursor[3])),later='(r.date<'+d+' OR (r.date='+d+' AND r.n>'+n+'))',k=rank&&bind(Number(cursor[1]));where.push(rank?'(rank_>'+k+' OR (rank_='+k+' AND '+later+'))':later)}
  const filtered=where.length?' WHERE '+where.join(' AND '):'',simple=grp&&countWhere.length===(kind?3:2)&&(!kind||GROUPS[grp].includes(kind));
  const limit=whole(p.get('limit'),1,exporting?500:50,20),offset=whole(p.get('offset'),0,100000,0);
  const list=env.DB.prepare('SELECT r.*'+(rank?','+rank+' rank_':'')+' FROM '+from+filtered+(exporting?' ORDER BY r.n LIMIT '+limit:' ORDER BY '+(rank?'rank_,':'')+'r.date DESC,r.n LIMIT '+limit+' OFFSET '+(useCursor?0:offset))).bind(...args);
  let count=null,groups;let saved=simple?(await readCache(env,'home'))?.data:null;if(saved&&(kind?!saved.years?.[kind]:!GROUPS[grp].some(k=>saved.years?.[k])))saved=null;
  const statements=[list];
  if(saved)count=Object.entries(saved.years).filter(([k])=>kind?k===kind:GROUPS[grp].includes(k)).reduce((n,[,v])=>n+v.count,0);
  else if(!after)statements.push(env.DB.prepare('SELECT count(*) c FROM (SELECT 1 FROM '+from+(countWhere.length?' WHERE '+countWhere.join(' AND '):'')+' LIMIT '+(COUNT_CAP+1)+')').bind(...countArgs));
  if(match&&p.get('groups')==='1')statements.push(env.DB.prepare('SELECT r.grp,count(*) c FROM '+from+' WHERE '+scope.join(' AND ')+' GROUP BY 1').bind(...scopeArgs));
  const rs=await env.DB.batch(statements);if(!saved&&!after)count=rs[1].results[0].c;const capped=count>COUNT_CAP;if(capped)count=COUNT_CAP;
  if(p.get('groups')==='1'&&match)groups=Object.fromEntries(rs.at(-1).results.map(g=>[{g:'gazette',o:'orders',d:'documents'}[g.grp],g.c]));
  const end=rs[0].results.at(-1);
  return {count,...(capped?{more:true}:{}),...(end&&!exporting&&rs[0].results.length===limit?{cursor:(rank?end.rank_+'.':'')+end.date+'.'+end.n}:{}),...(exporting?{after:rs[0].results.at(-1)?.n||after}:{}),results:await withGazetteChecks(env,rs[0].results.map(r=>shape(r))),...(groups?{groups}:{})};
}
