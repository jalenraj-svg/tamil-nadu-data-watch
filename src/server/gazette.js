// Official Gazette tables omit most </tr> and some </td> tags. As in the HTML spec, a new <tr> or <td> ends the previous one.
function parseRows(html,url){
  const cleaned=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<script\b[\s\S]*?<\/script>/gi,'');
  return cleaned.split(/<tr\b[^>]*>/i).slice(1).map(part=>part.split(/<\/tr\s*>|<\/table\s*>/i)[0].split(/<td\b[^>]*>/i).slice(1).map(cell=>{
    const raw=cell.split(/<\/td\s*>/i)[0],links=!raw.includes('<')?[]:[...raw.matchAll(/<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)].map(a=>allowedLink(unentity(a[1]??a[2]??a[3]),url)).filter(Boolean);
    return {text:unentity(raw.includes('<')?raw.replace(/<[^>]*>/g,' '):raw).replace(/\s+/g,' ').trim(),links};
  })).filter(r=>r.length);
}
function audit(records,observed,minimum,extra={}){const expected=Math.max(observed,minimum);return {records,sourceCount:expected,observedRows:observed,parsedCount:records.length,missing:Math.max(0,expected-records.length),status:records.length<expected?'partial':'synced',...extra}}
// Two entries whose day on the official list is a typing error. The printed issue shows the right one (read on 30 December 2026: 471 is of Tuesday, 24 December 2019,
// 187 of Tuesday, 29 March 2022). The id stays, so that links go on working. The second file has moved.
const LIST_ERRORS={'2019/471_Ex_II_1.pdf':{date:'2019-12-24'},'2022/187_Ex_VI_1.pdf':{date:'2022-03-29',source:GAZETTE.replace(/[^/]*$/,'')+'extraordinary/2022/187_VI_1.pdf'}};
function parseExtra(rows,archive=GAZETTE,baseline=0){let out=[],keys=new Map();const numbered=rows.filter(c=>/^\d+$/.test(c[0]?.text)&&isoDMY(c[1]?.text)),listed=numbered.filter(c=>isoDMY(c[1].text)!=='1970-01-01'||c[4]?.text);
 for(const c of listed){if(c.length<7)continue;const date=isoDMY(c[1].text),source=c[2].links[0],subject=c[4].text||c[6].text;if(!source||!subject)continue;const base='gazette-extra-'+date+'-'+c[0].text+'-'+encodeURIComponent(c[2].text.replace(/\s+/g,''));const n=(keys.get(base)||0)+1;keys.set(base,n);out.push({id:base+'-'+n,ref:'Extraordinary Gazette '+c[0].text+' · '+c[2].text,issueNumber:Number(c[0].text),department:c[5].text,title:subject,summary:subject,date,source,archive,gazette:true,edition:'extraordinary',goReference:c[6].text,...LIST_ERRORS[source.split('/').slice(-2).join('/')]})}return audit(out,listed.length,baseline,{blank:numbered.length-listed.length})}
function parseOrdinary(rows,archive=ORDINARY,baseline=0){const listed=rows.filter(c=>/^\d+\s*dated:/i.test(c[0]?.text)&&isoDMY(c[0].text));const out=[];for(const c of listed){if(c.length<2||!c[0].links[0])continue;const date=isoDMY(c[0].text),num=Number(c[0].text.match(/^\d+/)[0]);out.push({id:'gazette-ordinary-'+date+'-'+num,ref:'Ordinary Gazette '+num,issueNumber:num,department:'Stationery and Printing',title:'Ordinary Gazette issue '+num,summary:c[1].text,date,source:c[0].links[0],archive,gazette:true,edition:'ordinary'})}return audit(out,listed.length,baseline)}
// An ordinary issue is published in parts, each with its own file and subjects. The issue keeps its own record; every part becomes one of kind "part".
// The heading that is the same every week, such as "Statutory Notifications and Orders issued by Heads of Departments."
const PART_HEADING=/^(?:Notifications?|Statutory|General Statutory|Service Rules)\b.{0,200}?issued by (?:the )?(?:Secretariat Departments|Heads of Departments?|cost recoverable institutions of State and Central Governments|Quasi-Government bodies and Public Sector Undertakings)(?:,? etc)?\.?\s*/i;
// Subjects that say nothing beyond a general heading, or only announce lost certificates, insolvency petitions or private advertisements.
// Compared as letters only, because the official pages break words ("Notifi cations", "Certififi cates").
const PART_EMPTY=/(?:the|and|by|etc|ect|et|of|errata|erratta|tonotifications?|notifications?(?:ofcancellationoforiginalcertificates)?|issuedby|(?:general|judicial|government|official)?(?:noti(?:fi)+cat?i?ons?|announcements?)|(?:by)?(?:the)?headsof(?:the)?departments?|headofthedepartment|headofdepartments?|secretariatdepartments|costrecoverableinstitutionsofstateandcentralgovernments?|quasigovernmentbodiesandpublicsectorundertakings|collectorsandlocalauthorities|(?:gove)?rnmentexaminations?|government|educati?onalofficers?|lossof(?:original)?certi(?:fi)+cates?|insolvencypetitions?|advertisementsbyprivateindividualsandprivateinstitutions?|tamil|(?:tamil)?(?:supplement|trans(?:la|ula)tions?))/g;
// Left out: appointments of named people (Part I), private notices such as name changes (Part VI, Section 4), and parts whose subject
// says nothing beyond the heading or only reports lost certificates or insolvency petitions.
// A part holds many notices. An order number is taken only when it cannot belong to another one, and never from a citation that was cut.
const partKey=(cited,year)=>str(cited).length<299&&(str(cited).match(/G\.?\s*O\b/gi)||[]).length===1?citedKey(cited,year):null;
function partRow({date,issue,part,section='',text,source,archive}){
  part=part.toUpperCase();section=str(section).replace(/\.$/,'');if(part==='I'||part==='VI'&&/^4/.test(section))return null;
  const [list,...refs]=str(text).replace(PART_HEADING,'').split(/\s-\s+(?=Notification No)/),subject=[...new Set(list.replace(/[\s:]*[-–]\s*$/,'').split(/\s+--\s+/).map(str).filter(Boolean))].join(' -- ');
  if(subject.slice(0,400).replace(/(GOVERNMENT EXAMINATIONS \/ EDUCATIONAL OFFICERS\s*[-–—]\s*)?Loss of Certificates\.?|\bNIL\b/gi,'').replace(/[^\p{L}]/gu,'').length<12||!subject.replace(/[^\p{L}]/gu,'').toLowerCase().replace(PART_EMPTY,''))return null;
  const cited=refs.join(' - '),name='Part '+part+(section?' – Section '+section:''),short=subject.length>1200?subject.slice(0,1200).replace(/\s+\S*$/,'')+' …':subject;
  const r=gazetteRow({id:'gazette-part-'+slug([date,issue,part,section.replace(/[()]/g,'')].join('-')),edition:'ordinary',ref:'Ordinary Gazette '+issue+' · '+name,issueNumber:issue,department:'Stationery and Printing',title:'Ordinary Gazette issue '+issue+', '+name,summary:short,date,goReference:cited,source,archive});
  return {...r,go_key:partKey(r.go_ref,date.slice(0,4)),kind:'part'}}
// The official page of one issue: a table with "2-Part II—Section 1" and its file, then the subjects. "issue" is the stored record.
function parseIssue(html,issue){
  const url=issue.source,start=html.search(/<table/i),head=plain(html.slice(0,start<0?undefined:start)).match(/Issue No\s*:\s*(\d+)\s*Dated\s*:\s*(\d{2}-\d{2}-\d{4})/i);if(!head)throw Error('Not the expected issue page');
  if(+head[1]!==issue.issue||isoDMY(head[2])!==issue.date)return {records:[],listed:0,skipped:0,conflict:true};
  const rows=start<0?[]:parseRows(html.slice(start),url).filter(c=>c.length>=2&&/\bPart\b/i.test(c[0].text)),records=[],seen=new Map();
  for(const c of rows){const m=c[0].text.match(/^\d+\s*-\s*Part\s*(III|II|IV|VI|V|I)(?:[^A-Za-z0-9]*Section\s*(.+))?$/i),source=c[0].links.find(x=>/\.pdf$/i.test(x)),r=m&&source&&partRow({date:issue.date,issue:issue.issue,part:m[1],section:m[2],text:c[1].text,source,archive:url});if(!r)continue;
    // The same part again with the same file is one record; with another file it is a further one.
    const key=JSON.stringify([r.id,source,r.title,r.go_ref]);if(seen.has(key))continue;seen.set(key,1);
    const n=(seen.get(r.id)||0)+1;seen.set(r.id,n);if(n>1)r.id+='-n'+n;records.push(r)}
  return {records,listed:rows.length,skipped:rows.length-records.length}}
