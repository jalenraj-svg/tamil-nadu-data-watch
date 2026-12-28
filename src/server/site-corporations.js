// Shared by the city corporation files: rows of a table with every link on the corporation's own site, and the two record types they have.
// These are papers of a local body, not orders of the State Government. Only title, date and link are kept.
function corpRows(html,url,hosts){return html.replace(/<!--[\s\S]*?-->/g,'').split(/<tr\b[^>]*>/i).slice(1).map(part=>{
  const row=part.split(/<\/tr\s*>|<\/table\s*>/i)[0],links=[...row.matchAll(/<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi)].map(m=>{try{return {href:new URL(unentity(m[1]??m[2]).trim(),url).href,label:plain(m[3])}}catch{return null}}).filter(l=>l&&onHost(l.href,hosts)&&/\.pdf$/i.test(new URL(l.href).pathname));
  return {cells:row.split(/<td\b[^>]*>/i).slice(1).map(plain),links}}).filter(r=>r.links.length)}
const corpDate=s=>{const m=str(s).match(/(?<!\d)(\d{1,2})[.\/-](\d{1,2})[.\/-](20\d\d)(?!\d)/);return m&&isoDMY([m[1].padStart(2,'0'),m[2].padStart(2,'0'),m[3]].join('-'))};
// A meeting with its stated date. When the file name gives another date the entry is left out. The type of meeting is written only where
// the list and the file name do not disagree.
function councilRecord({origin,dept,date,type,file,archive}){
  const name=docName(file),own=corpDate(name)||(m=>m&&m[3]+'-'+m[2]+'-'+m[1])(name.match(/^(\d{2})(\d{2})(20\d\d)/));if(!date||own&&own!==date)return null;
  const kinds=['ordinary','urgent','special','budget'],said=kinds.filter(k=>new RegExp(k,'i').test(type)),filed=kinds.filter(k=>name.includes(k)),kind=said.length&&(!filed.length||said.some(k=>filed.includes(k)))?said[0]:'',no=kind&&type.match(/(?:meeting|urgent)[\s-]*([12])\b/i)?.[1];
  return {id:'council-'+origin+'-'+slug(name),grp:'d',kind:'council',ref:'Council resolutions '+date,dept,title:dept+': council resolutions, '+(kind?kind+' meeting'+(no?' '+no:''):'meeting')+' of '+date.split('-').reverse().join('.'),date,source:file,archive,origin}}
function budgetRecord({origin,dept,year,file,label,approved,archive}){return {id:'budget-'+origin+'-'+slug(docName(file)),grp:'d',kind:'budget',ref:'Corporation budget '+fyLabel(year),dept,title:dept+': budget '+fyLabel(year)+(label?', '+label:'')+(approved?' (council approval listed as '+approved.split('-').reverse().join('.')+')':''),date:String(year),source:file,archive,origin}}
const CORPORATION_TERMS='All rights reserved, as stated on the site. Only titles, dates and links are kept.';
