// Official subjects are mostly in English, so common Tamil search words also look for the English one. Matched by word stem.
// Two spellings are separated by |; the tender archive, which takes one, gets the first.
const TAMIL_WORDS=Object.entries({'குடிநீர்':'water','நீர்':'water','தண்ணீர்':'water','பள்ளி':'school','கல்வி':'education','கல்லூரி':'college','மாணவ':'student','மருத்துவமனை':'hospital','மருத்துவ':'medical','சுகாதார':'health','சாலை':'road','நெடுஞ்சாலை':'highway','பால':'bridge','பேருந்து':'bus','போக்குவரத்து':'transport','விவசாய':'farmer','உழவர்':'farmer','வேளாண்':'agriculture','மீனவ':'fishermen','மீன்':'fisheries','வீட்டு':'housing','வீடு':'house','நில':'land','மின்':'electric','மின்சார':'electric','எரிசக்தி':'energy','வன':'forest','சுற்றுச்சூழல்':'environment','மகளிர்':'women','பெண்':'women','குழந்தை':'child','ஓய்வூதிய':'pension','நல':'welfare','நிதி':'fund','வரி':'tax','வெள்ள':'flood','வறட்சி':'drought','புயல்':'cyclone','தேர்தல்':'election','ஊராட்சி':'panchayat','நகராட்சி':'municipal','மாநகராட்சி':'corporation','கோயில்':'temple','கோவில்':'temple','திட்ட':'scheme','விதி':'rules','சட்ட':'act','ஆணை':'order','கட்டட':'building','கட்டிட':'building',
  'வருவாய்':'revenue','காவல்':'police','தொழிலாளர்':'labour','கைத்தறி':'handloom','நெசவாளர்':'weaver','கதர்':'khadi','சுற்றுலா':'tourism','விளையாட்டு':'sports','இளைஞர்':'youth','கூட்டுறவு':'co-operative|cooperative','பேரிடர்':'disaster','நிவாரண':'relief','மதுவிலக்கு':'prohibition','அறநிலைய':'endowment','உள்ளாட்சி':'local bodies','ஊரக':'rural','நகர்ப்புற':'urban','பேரூராட்சி':'town panchayat','நீதிமன்ற':'court','சிறை':'prison','பல்கலைக்கழக':'university','ஆசிரியர்':'teacher','செவிலியர்':'nurse','ஓட்டுநர்':'driver','ரயில்':'railway','இரயில்':'railway','கால்வாய்':'canal','பாசன':'irrigation','கழிவுநீர்':'sewerage','சந்தை':'market','மாற்றுத்திறனாளி':'differently abled','ஆதிதிராவிடர்':'adi dravidar','பிற்படுத்தப்பட்ட':'backward','சிறுபான்மை':'minorities','காப்பீடு':'insurance','காப்பீட்டு':'insurance','கடன்':'loan','திருமண':'marriage','எடுப்பு':'acquisition','கையகப்படுத்த':'acquisition','புறம்போக்கு':'poramboke','கனிம':'mineral','விதை':'seed','பயிர்':'crop','தோட்டக்கலை':'horticulture','மழை':'rain','சூரிய':'solar','நியமன':'appointment','விடுமுறை':'holiday','ஒப்பந்தப்புள்ளி':'tender','அரசிதழ்':'gazette','திரைப்பட':'film','ஆணைய':'commission','சட்டமன்ற':'legislative','சட்டப்பேரவை':'legislative assembly','மின்னணு':'electronic','பால்வள':'dairy','திட்டமிடல்':'planning','நிலுவை':'arrears','நிலக்கரி':'coal','நிலைய':'station'}).sort((a,b)=>b[0].length-a[0].length);
// Districts as official subjects write them: the name first, then the usual English spelling, other spellings and former names, and Tamil word beginnings.
// "Madras" alone is left out because it mostly means the High Court or an old Act.
const DISTRICTS=`Ariyalur|ariyalur|அரியலூர
Chengalpattu|chengalpattu|chengalpet|chengalpat|chingleput|செங்கல்பட்ட
Chennai|chennai|madras city|corporation of madras|madras corporation|சென்னை
Coimbatore|coimbatore|kovai|கோயம்புத்தூர|கோயமுத்தூர|கோவை
Cuddalore|cuddalore|south arcot|கடலூர
Dharmapuri|dharmapuri|தர்மபுரி|தருமபுரி
Dindigul|dindigul|dindugal|dindugul|திண்டுக்கல
Erode|erode|periyar district|ஈரோடு|ஈரோட்ட
Kallakurichi|kallakurichi|kallakkurichi|கள்ளக்குறிச்சி
Kancheepuram|kancheepuram|kanchipuram|kanchepuram|காஞ்சிபுர|காஞ்சீபுர
Kanniyakumari|kanniyakumari|kanyakumari|kanniakumari|கன்னியாகுமரி
Karur|karur|கரூர
Krishnagiri|krishnagiri|கிருஷ்ணகிரி
Madurai|madurai|மதுரை
Mayiladuthurai|mayiladuthurai|மயிலாடுதுறை
Nagapattinam|nagapattinam|nagappattinam|nagapatinam|நாகப்பட்டின
Namakkal|namakkal|நாமக்கல
Perambalur|perambalur|பெரம்பலூர
Pudukkottai|pudukkottai|pudukottai|புதுக்கோட்டை
Ramanathapuram|ramanathapuram|ramnad|ராமநாதபுர|இராமநாதபுர
Ranipet|ranipet|ranipettai|ராணிப்பேட்டை|இராணிப்பேட்டை
Salem|salem|சேலம்|சேலத்த
Sivagangai|sivagangai|sivaganga|sivagangi|சிவகங்கை
Tenkasi|tenkasi|thenkasi|தென்காசி
Thanjavur|thanjavur|tanjore|tanjavur|தஞ்சாவூர|தஞ்சை
The Nilgiris|nilgiris|nilgiri|நீலகிரி
Theni|theni|தேனி
Thoothukudi|thoothukudi|thoothukkudi|tuticorin|தூத்துக்குடி
Tiruchirappalli|tiruchirappalli|tiruchirapalli|thiruchirappalli|thiruchirapalli|tiruchirapally|trichy|tiruchy|tiruchi|trichirappalli|திருச்சி
Tirunelveli|tirunelveli|thirunelveli|nellai|திருநெல்வேலி|நெல்லை
Tirupathur|tirupathur|tiruppathur|tirupattur|tiruppattur|thirupathur|thirupattur|thiruppathur|திருப்பத்தூர
Tiruppur|tiruppur|tirupur|thiruppur|thirupur|திருப்பூர
Tiruvallur|tiruvallur|thiruvallur|திருவள்ளூர
Tiruvannamalai|tiruvannamalai|thiruvannamalai|திருவண்ணாமலை
Tiruvarur|tiruvarur|thiruvarur|திருவாரூர
Vellore|vellore|north arcot|வேலூர
Villupuram|villupuram|viluppuram|vilupuram|விழுப்புர
Virudhunagar|virudhunagar|virudunagar|விருதுநகர`.split('\n').map(l=>l.split('|'));
// Other places whose name contains a district's name. Chinna Salem is a town in Kallakurichi district.
const NOT_DISTRICT={Salem:['chinna salem']};
const isTamil=w=>/[\u0b80-\u0bff]/.test(w);
const findDistrict=w=>{const x=str(w).toLowerCase();return DISTRICTS.find(d=>d.some((s,i)=>i&&isTamil(s)?x.startsWith(s):s.toLowerCase()===x))};
// One word or phrase for the index. A star matches any ending; Tamil words always may continue, because endings are joined to them.
const term=w=>'"'+w.replace(/\*$/,'')+'"'+(w.endsWith('*')||isTamil(w)?'*':''),anyOf=list=>'('+list.map(term).join(' OR ')+')';
// The topics of src/shared.js as index words: [words in the subject, words in the department name].
const SECTORS={health:['health*|hospital*|medical*|clinic*|nurse*|nursing|மருத்துவ|சுகாதார','health'],water:['water*|drought*|borewell*|sewer*|sewage|irrigation|dam|canal*|குடிநீர|நீர்வள|பாசன','water resources'],agriculture:['agri*|farm*|crop*|fisher*|dairy*|animal husbandry|veterinar*|வேளாண|உழவர|விவசாய|மீனவ','agriculture|animal husbandry'],education:['school*|educat*|college*|universit*|student*|librar*|பள்ளி|கல்வி|கல்லூரி','education'],transport:['transport*|bus|buses|metro|railway*|port|ports|போக்குவரத்த|பேருந்த','transport'],road:['road*|highway*|bridge*|சாலை|நெடுஞ்சாலை','highways'],housing:['housing|slum*|house site*|patta*|land acquisition|acquisition of land*|வீட்டுவசதி|நில எடுப்ப','housing'],energy:['energy|electric*|solar|tneb|tangedco|power plant*|power project*|power generation|power supply|wind power|எரிசக்தி|மின்சார','energy'],environment:['environment*|forest*|climate|wildlife|pollution|சுற்றுச்சூழல|வனத்த|காலநிலை','environment|forests'],welfare:['welfare|pension*|women*|child*|differently abled|social justice|adi dravidar*|மகளிர|ஓய்வூதிய|நலத்திட்ட','social welfare|adi dravidar|differently abled|backward classes|social justice'],finance:['finance|tax*|gst|budget*|borrowing*|treasury|treasuries|registration|loan|loans|வணிகவரி|வரவு செலவ','finance|commercial taxes'],works:['civil works|construction*|building*|municipal*|corporations|improvement works|கட்டட|கட்டிட','public works']};
const inEnglish=w=>isTamil(w)?findDistrict(w)?.[1]||TAMIL_WORDS.find(([k])=>w===k||(k.length>=3&&w.startsWith(k.replace(/்$/,''))))?.[1]:null;
const englishQuery=q=>isTamil(q)?str(q).split(/\s+/).map(w=>inEnglish(w)?.split('|')[0]||w).join(' '):q;
// Every word must match, a district in any of its spellings; words match from their beginning and numbers exactly. "G.O.", "No." and similar are ignored.
function ftsQuery(q){const words=str(q).toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(w=>w&&!['g','o','go','no','nos','dt','dated','the','of','and'].includes(w)).slice(0,8);return {match:words.map(w=>{const en=inEnglish(w),place=findDistrict(w);return /^\d+$/.test(w)?'"'+w+'"':place?'("'+w+'"* OR '+place.slice(1).map(term).join(' OR ')+')':en?'("'+w+'"* OR '+en.split('|').map(x=>'"'+x+'"*').join(' OR ')+')':'"'+w+'"*'}).join(' AND '),numbers:words.filter(w=>/^\d+$/.test(w))}}
const isDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'');
// Exact totals above this would mean reading every match; the site then shows "50,000+".
const COUNT_CAP=50000;
const GROUPS={o:['go','letter','cited'],g:['extraordinary','ordinary','part'],d:['act','policy','budget','charter','document']};
async function searchRecords(env,p){
  const where=[],args=[],bind=v=>{args.push(v);return '?'+args.length};let from='records r';
  const q=str(p.get('q')).slice(0,150),place=p.get('district')?findDistrict(p.get('district')):null,sector=p.get('sector')?Object.hasOwn(SECTORS,p.get('sector'))&&SECTORS[p.get('sector')].map(x=>x.split('|')):null,grp={orders:'o',gazette:'g',documents:'d'}[p.get('group')],kind=p.get('kind'),f=ftsQuery(q);
  if((q&&!f.match)||(p.get('district')&&!place)||sector===false)return {count:0,results:[],groups:{}};
  // District and sector are looked up in the same index as the words. A district counts only when the subject names it.
  const match=[f.match&&'('+f.match+')',place&&'({title} : ('+anyOf(place.slice(1))+(NOT_DISTRICT[place[0]]?' NOT '+anyOf(NOT_DISTRICT[place[0]]):'')+'))',sector&&'({title} : '+anyOf(sector[0])+' OR {dept} : '+anyOf(sector[1])+')'].filter(Boolean).join(' AND ');
  if(match){from='records_fts f JOIN records r ON r.n=f.rowid';where.push('records_fts MATCH '+bind(match))}
  where.push('r.same_as IS NULL');
  const scope=where.slice(),scopeArgs=args.slice();
  if(grp)where.push('r.grp='+bind(grp));if(/^[a-z]{2,15}$/.test(kind||''))where.push('r.kind='+bind(kind));
  if(p.get('dept')){const name=p.get('dept').slice(0,150),m=(await readCache(env,'deptmap'))?.data||{},all=[...new Set([name,...(!grp||grp==='o'?m.o?.[name]||[]:[]),...(!grp||grp==='g'?m.g?.[name]||[]:[]),...(!grp||grp==='d'?m.d?.[name]||[]:[])])].slice(0,60);where.push('r.dept IN ('+all.map(bind).join(',')+')')}
  if(isDate(p.get('from')))where.push('r.date>='+bind(p.get('from').replace(/-01-01$/,'')));if(isDate(p.get('to')))where.push('r.date<='+bind(p.get('to')));
  const gov=govRanges(p.get('gov'));if(p.get('gov')){if(!gov.length)return {count:0,results:[]};// A record with only a year, in a year when the government changed, belongs to no term.
    where.push('('+gov.map(([a,b])=>'(r.date>='+bind(a)+(b?' AND r.date<='+bind(b)+' AND r.date<>'+bind(b.slice(0,4)):'')+')').join(' OR ')+')')}
  const exporting=p.get('export')==='1',after=Math.max(0,Math.floor(Number(p.get('after'))||0)),countWhere=where.slice(),countArgs=args.slice();
  // Downloads continue from the last record's number, which avoids rereading earlier pages.
  if(exporting)where.push('r.n>'+bind(after));
  // Pages after the first continue from the last record shown, so deep pages cost the same as the first one.
  // Best first for typed words: 0 the document number itself, 1 every word in the subject or number, 2 the department name was needed. Then by date.
  const rank=f.match&&!exporting?'(CASE '+(f.numbers.length?'WHEN r.n IN (SELECT rowid FROM records_fts WHERE records_fts MATCH '+bind('{ref} : "'+f.numbers[0]+'"')+') THEN 0 ':'')+'WHEN r.n IN (SELECT rowid FROM records_fts WHERE records_fts MATCH '+bind('{ref title go_ref} : ('+f.match+')')+') THEN 1 ELSE 2 END)':'';
  const cursor=str(p.get('cursor')).match(/^(?:([0-2])\.)?(\d{4}(?:-\d{2}-\d{2})?)\.(\d+)$/),useCursor=cursor&&!exporting&&!!rank===(cursor[1]!=null);
  if(useCursor){const d=bind(cursor[2]),n=bind(Number(cursor[3])),later='(r.date<'+d+' OR (r.date='+d+' AND r.n>'+n+'))',k=rank&&bind(Number(cursor[1]));where.push(rank?'(rank_>'+k+' OR (rank_='+k+' AND '+later+'))':later)}
  const filtered=where.length?' WHERE '+where.join(' AND '):'',simple=grp&&countWhere.length===(kind?3:2)&&(!kind||GROUPS[grp].includes(kind));
  const limit=whole(p.get('limit'),1,exporting?500:50,20),offset=whole(p.get('offset'),0,100000,0);
  const list=env.DB.prepare('SELECT r.*'+(rank?','+rank+' rank_':'')+' FROM '+from+filtered+(exporting?' ORDER BY r.n LIMIT '+limit:' ORDER BY '+(rank?'rank_,':'')+'r.date DESC,r.n LIMIT '+limit+' OFFSET '+(useCursor?0:offset))).bind(...args);
  let count=null,groups;let saved=simple?(await readCache(env,'home'))?.data:null;if(saved&&!GROUPS[grp].some(k=>saved.years?.[k]))saved=null;
  const statements=[list];
  if(saved)count=Object.entries(saved.years).filter(([k])=>kind?k===kind:GROUPS[grp].includes(k)).reduce((n,[,v])=>n+v.count,0);
  else if(!after)statements.push(env.DB.prepare('SELECT count(*) c FROM (SELECT 1 FROM '+from+(countWhere.length?' WHERE '+countWhere.join(' AND '):'')+' LIMIT '+(COUNT_CAP+1)+')').bind(...countArgs));
  if(match&&p.get('groups')==='1')statements.push(env.DB.prepare('SELECT r.grp,count(*) c FROM '+from+' WHERE '+scope.join(' AND ')+' GROUP BY 1').bind(...scopeArgs));
  const rs=await env.DB.batch(statements);if(!saved&&!after)count=rs[1].results[0].c;const capped=count>COUNT_CAP;if(capped)count=COUNT_CAP;
  if(p.get('groups')==='1'&&match)groups=Object.fromEntries(rs.at(-1).results.map(g=>[{g:'gazette',o:'orders',d:'documents'}[g.grp],g.c]));
  const end=rs[0].results.at(-1);
  return {count,...(capped?{more:true}:{}),...(end&&!exporting&&rs[0].results.length===limit?{cursor:(rank?end.rank_+'.':'')+end.date+'.'+end.n}:{}),...(exporting?{after:rs[0].results.at(-1)?.n||after}:{}),results:await withGazetteChecks(env,rs[0].results.map(r=>shape(r))),...(groups?{groups}:{})};
}
