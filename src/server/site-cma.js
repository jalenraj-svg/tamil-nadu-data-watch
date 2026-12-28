// Further pages of the Directorate of Municipal Administration: fund releases, policy notes, Acts and rules, announcements.
// The page footer says "Copyright © The Commissionerate of Municipal Administration. Government of Tamilnadu. Chennai. All rights reserved."
// Only subject, number, date and link are kept. The date columns are days of upload, so they are never used:
// an order needs its number and full date in its own title, a document the year its title or file name states.
Object.assign(SOURCES.cma,{licence:'All rights reserved, as stated on the site. Only titles, dates and links are kept.',note:'Orders, fund releases, older policy notes, Acts and rules. The listed date is often the upload date and is not used; many documents therefore show only a year.'});
const CMA_PAGES={funds:'https://www.tnurbantree.tn.gov.in/fund-release/',policy:'https://www.tnurbantree.tn.gov.in/policy-notes/',acts:'https://www.tnurbantree.tn.gov.in/acts-and-rules-documents/',announcements:'https://www.tnurbantree.tn.gov.in/announcements/',atr:'https://www.tnurbantree.tn.gov.in/atr-announcement/'};
const CMA_ORDER=/(?<![a-z])G[ .]*O\b[ .]*([(\[]D[)\]])?[ .]*(?:No[ .]*)?(\d{1,3})\b(\D{0,30}?)(\d{1,2})[.\/-](\d{1,2})[.\/-](20\d\d|\d\d)(?!\d)/i,CMA_MONTH=/(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s_–-]*(20\d\d)(?!\d)/gi;
const fyLabel=y=>y+'–'+String(y+1).slice(2);
// The one financial year a text states, also as "18-2019".
const cmaYear=t=>statedYear(t)||statedYear(str(t).replace(/(?<!\d)(\d\d)\s*[-–]\s*(20\d\d)(?!\d)/,(m,a,b)=>'20'+a+'-'+b));
// The year of the month a release is for, else the financial year; nothing when several years are named.
function fundYear(title,file){for(const t of [title,file]){const y=new Set([...t.matchAll(CMA_MONTH)].map(m=>m[1]));if(y.size===1)return {date:[...y][0],label:[...y][0]};if(y.size)return null;const fy=cmaYear(t);if(fy)return {date:String(fy),label:fyLabel(fy)}}return null}
function cmaRows(html,url,cell){return parseRows(html,url).map(c=>({title:(c[cell]?.text||'').replace(/_0001(?!\d)/g,'').replace(/_/g,' ').replace(/\s+/g,' ').trim(),source:c[cell]?.links[0],first:c[0]?.text})).filter(r=>r.title&&!/^details|download pdf$/i.test(r.title))}
const CMA_PARSERS={
  // Proceedings that only cite their order in brackets are documents, not the order itself.
  funds(html,url=CMA_PAGES.funds){const rows=cmaRows(html,url,1),out=[],seen=new Set();let skipped=0;for(const r of rows){
    const file=docName(r.source),own=r.title.replace(/\(\s*CGF[^)]*\)/i,''),m=own.match(CMA_ORDER),y=m&&(m[6].length===2?'20'+m[6]:m[6]),date=m&&isoDMY([m[4].padStart(2,'0'),m[5].padStart(2,'0'),y].join('-')),order=m&&+m[5]<=12&&+m[4]<=31&&!/^proc/i.test(r.title),stated=!order&&!/\bG[ .]*O\b/i.test(own)&&fundYear(r.title,file),key=order?m[2]+'|'+date:r.source;
    if(!r.source||!order&&!stated||seen.has(key)){skipped++;continue}seen.add(key);const title=/fund release|release of/i.test(r.title)?r.title:'Fund release – '+r.title;
    if(order)out.push(listRow({id:'go-cma-'+slug(file)+'-'+date,ref:m[1]?'G.O.(D) No.'+m[2]:'G.O. No.'+m[2],dept:/\bMA ?& ?WS\b/i.test(r.title)?DEPTS[21]:'Not stated',title,date,source:r.source,origin:'cma'},url));
    else out.push({id:'doc-cma-'+slug(file),grp:'d',kind:'document',ref:'Fund release '+stated.label,dept:'Not stated',title,date:stated.date,source:r.source,archive:url,origin:'cma'})}
    return {records:out,listed:rows.length,skipped}},
  // The State portal lists policy notes from 2014-15 itself, so only the older ones are taken here. A file that names another year than its title is left out.
  policy(html,url=CMA_PAGES.policy){const rows=cmaRows(html,url,1),out=[];let skipped=0;for(const r of rows){const y=cmaYear(r.title),f=cmaYear(docName(r.source));
    if(!r.source||!y||f&&f!==y||y>=DOCS_FIRST_YEAR||!/policy ?note/i.test(r.title)){skipped++;continue}out.push({id:'doc-cma-'+slug(docName(r.source)),grp:'d',kind:'policy',ref:'Policy note '+fyLabel(y),dept:'Not stated',title:r.title+' (listed by the Directorate of Municipal Administration)',date:String(y),source:r.source,archive:url,origin:'cma'})}
    return {records:out,listed:rows.length,skipped}},
  // State Acts and rules with their year. Rules of the Union, the Transparency in Tenders Act that the State portal already lists, the misprinted
  // Town and Country Planning Act and a second copy of the same rules are left out.
  acts(html,url=CMA_PAGES.acts){const rows=cmaRows(html,url,1),out=[],seen=new Set();let skipped=0;for(const r of rows){const y=[...new Set(r.title.match(/(?<!\d)(?:19|20)\d\d(?!\d)/g)||[])],key=slug(r.title.replace(/gazette release/i,'')).replace(/^the-/,'');
    if(!r.source||y.length!==1||!/\b(act|rules?|regulations?)\b/i.test(r.title)||/solid waste|transparency|town country/i.test(r.title)||seen.has(key)){skipped++;continue}seen.add(key);out.push({id:'act-cma-'+slug(docName(r.source)),grp:'d',kind:'act',ref:(/\bact\b/i.test(r.title)?'Act, ':'Rules, ')+y[0],dept:'Not stated',title:r.title,date:y[0],source:r.source,archive:url,origin:'cma'})}
    return {records:out,listed:rows.length,skipped}},
  announcements(html,url=CMA_PAGES.announcements){const rows=cmaRows(html,url,1),out=[];let skipped=0;for(const r of rows){const y=cmaYear(r.title);
    if(!r.source||!y||!/announcement|action taken/i.test(r.title)){skipped++;continue}out.push({id:'doc-cma-'+slug(docName(r.source)),grp:'d',kind:'document',ref:(/action taken/i.test(r.title)?'Action taken report ':'Announcements ')+fyLabel(y),dept:'Not stated',title:r.title+' (Directorate of Municipal Administration)',date:String(y),source:r.source,archive:url,origin:'cma'})}
    return {records:out,listed:rows.length,skipped}}
};
