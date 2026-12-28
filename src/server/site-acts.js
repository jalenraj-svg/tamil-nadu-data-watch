// Acts of the State as listed by PRS Legislative Research, an independent non-profit. The list gives a title and a file; the Act number and
// its year are read from the file name ("Act 5 of 2021 TN.pdf", "2018TN29.pdf"). No exact date is listed, so only the year is kept.
// The year is that of the Act number. A short title may name an earlier year (Act 35 of 1972 is the Town and Country Planning Act, 1971).
SOURCES.prs={name:'PRS Legislative Research',nameTa:'பி.ஆர்.எஸ். சட்டமன்ற ஆய்வு (PRS Legislative Research)',url:'https://prsindia.org/acts/states?state=Tamil+Nadu',hosts:['prsindia.org'],type:'third',licence:'Creative Commons Attribution 4.0 International (CC BY 4.0)',access:'Public list; at most one request every 10 seconds, as its robots.txt asks',trust:2,status:'active',note:'Copies of Tamil Nadu Acts since 1837, with title, Act number and year. Not an official source and not the full statute book.'};
const prsNumber=url=>{const f=docName(url),m=/^act ?(?:no\.?)? ?(\d{1,3}) ?of ?(1[89]\d\d|20\d\d)(?!\d)/.exec(f);if(m)return {no:+m[1],year:m[2]};const n=/^(1[89]\d\d|20\d\d) ?(?:tn|tamil ?nadu) ?(\d{1,3})$/.exec(f);return n?{no:+n[2],year:n[1]}:null};
SITE_PARSERS.prs=(html,url)=>{const out=[],seen=new Set();let listed=0,skipped=0;
  for(const m of html.matchAll(/<h3 class="file">\s*<a href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)){listed++;let source='';try{source=new URL(unentity(m[1]),url).href}catch{}
    const n=onHost(source,SOURCES.prs.hosts)&&/\/acts_states\/tamil-nadu\//.test(source)&&prsNumber(source),title=plain(m[2]),id=n&&'act-prs-'+n.year+'-'+n.no;if(!n||!title||seen.has(id)){skipped++;continue}
    seen.add(id);out.push({id,grp:'d',kind:'act',ref:'Act No. '+n.no+' of '+n.year,dept:'Not stated',title,date:n.year,source,archive:'https://prsindia.org/acts/states?state=Tamil+Nadu',origin:'prs'})}
  return {records:out,listed,skipped}};
// The identity of an Act: its number and year, from the reference, the subject or the official file name, in that order. An Ordinance has its
// own numbers and never counts as an Act. An entry that only mentions an Act ("Date of coming into force of ... (Act No. 20 of 2012)") is
// not the Act, so a Gazette entry must begin with the number. Without a number there is no identity.
function actNumber(r){if(/\bordinance\b/i.test(r.title)&&!/\bact\b/i.test(r.title))return null;const form='(?:Tamil\\s*Nadu\\s+|TN\\s+)?Act\\s*(?:No\\.?)?\\s*(\\d{1,3})\\s*of\\s*(1[89]\\d\\d|20\\d\\d)\\b';
  if(r.grp==='g'){const m=RegExp('^'+form,'i').exec(r.title);return m?+m[1]+'-'+m[2]:null}
  for(const t of [r.ref,r.title]){const m=RegExp('\\b'+form,'i').exec(t||'');if(m)return +m[1]+'-'+m[2]}
  const m=/(?:^|[^a-z])act[ _-]?(\d{1,3})[ _-]((?:1[89]|20)\d\d)(?!\d)/.exec(docName(r.source));return m?+m[1]+'-'+m[2]:null}
// The same Act in two lists: number and year agree, and so do the subjects. A title alone is never enough, even with its year.
const sameAct=(a,b)=>{const x=actNumber(a);return !!x&&x===actNumber(b)&&subjectsAgree(a,b)};
// An Act that an official source already has, handed in as a further link to that record: the official address and file stay the main ones
// and the PRS file is kept beside them (see copyOf in store.js). Null when no stored official Act is certainly the same.
function linkAct(r,stored){const l=stored.filter(x=>!isThird(x)&&(x.kind==='act'||x.kind==='extraordinary')&&sameAct(x,r));return l.length===1?{...r,id:l[0].id,source:l[0].source,archive:r.source}:null}
