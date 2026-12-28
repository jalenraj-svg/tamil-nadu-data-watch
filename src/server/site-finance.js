// Budget papers on the Finance Department's own site: White Papers, speeches before the Union Budget and supplementary estimates. Only entries
// whose own title states a year are taken; the upload folder in the address ("2020/07") says nothing about the document. The orders and
// letters there have no date on the list and come from the G.O. portal.
SOURCES.finance={name:'Finance Department',nameTa:'நிதித் துறை',url:'https://financedept.tn.gov.in/en/',hosts:['financedept.tn.gov.in'],type:'official',licence:'Not recorded',access:'Public page, read weekly',trust:3,status:'active',note:'White Papers, pre-budget speeches and supplementary estimates.'};
SITES.finance=SOURCES.finance.url;
SITE_PARSERS.finance=(html,url)=>{const out=[],seen=new Set();let listed=0,skipped=0;
  for(const m of html.matchAll(/<a\b[^>]*?\bhref\s*=\s*["']([^"']+\.pdf)["'][^>]*>([\s\S]*?)<\/a>/gi)){const title=plain(m[2]),type=/white paper/i.test(title)?['document','White Paper']:/pre-budget speech/i.test(title)?['budget','Pre-budget speech']:/\bFSE\b|supplementary/i.test(title)?['budget','Supplementary estimates']:null;if(!type)continue;
    const source=allowedLink(unentity(m[1]),url);if(seen.has(source))continue;listed++;const fy=statedYear(title),years=title.match(/(?<!\d)20\d\d(?!\d)/g)||[],year=fy||(new Set(years).size===1?+years[0]:null);
    if(!source||!year||year>thisYear()){skipped++;continue}seen.add(source);out.push({id:'doc-finance-'+slug(docName(source)),grp:'d',kind:type[0],ref:type[1]+' '+(fy?fy+'–'+String(fy+1).slice(2):year),dept:DEPTS[9],title,date:String(year),source,archive:url,origin:'finance'})}
  return {records:out,listed,skipped}};
