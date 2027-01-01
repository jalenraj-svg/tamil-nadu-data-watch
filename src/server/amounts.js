// Amounts stated in a subject. Fixed rules only: a figure that cannot be read safely is left out, and parts are never added up.
// The portal drops "or" from some subjects, so "crore" also arrives as "cre".
const SCALE='lakh crores?|crores?|cores?|cres?|cr|lakhs?|laksh|lacs?|billions?|millions?|thousands?|கோடியே|கோடி|இலட்சம்|லட்சம்';
const UNIT='(?:'+SCALE+')(?:[ ,]+(?:and +)?\\d+(?:\\.\\d+)? +(?:'+SCALE+'))*',DIGITS='(\\d[\\d,.]*(?:(?<=\\d,) \\d[\\d,.]*)?(?: (?:\\d\\d|\\.\\d+)(?=\\s*(?:crore|lakh)))?)';
const MONEY=new RegExp('(?:(?:(?<![a-z])Rs|₹|ரூ)\\s*[.,]?\\s*|(?<![a-z])Ps\\.\\s*(?=[\\d.,]+\\s*(?:crore|lakh))|\\b(?:cost|sum|amount) of\\s+(?=[\\d.,]+\\s*(?:crore|lakh)))'+DIGITS+'(?:(?:\\s*|(?<!,\\d{3})\\/-\\s*)('+UNIT+')(?![a-z]))?','gi');
function rupees(raw,unit='',tail=''){
  // Never publish the prefix of a longer, unparsed denomination or grouped remainder.
  if(unit&&/^[\s,]+(?:and\s+)?(?:\d{1,3}(?:,\d{2})*,\d{3}\b|\d+(?:\.\d+)?\s*(?:hundred|thousand|lakh|lac|crore|million|billion|கோடி|லட்ச|இலட்ச|ஆயிர))/i.test(tail))return null;
  if(!unit&&/^\s*(?:hundreds?\b|trillions?\b|mn\b|bn\b|ஆயிர)/i.test(tail))return null;
  let s=raw.replace(/[.,\s]+$/,'');unit=unit.toLowerCase();
  if(/^\d+ \d\d$/.test(s))s=s.replace(' ','.'); // "57 00 crore": the point was lost
  if(/^\d+ \.\d+$/.test(s))s=s.replace(' ',''); // "272 .18crore"
  if(/, /.test(s)){if(/(^|,)\d{3,}, /.test(s)||s.split(',').length<3||!/[ ,]\d{3}(\.\d+)?$/.test(s))return null;s=s.replace(', ',',')} // "2,02,72, 120"
  if(/^\d{1,3}\.\d\d(,\d\d)*,\d{3}$/.test(s))s=s.replace('.',','); // "2.50,00,000"
  if(/^\d+(,\d{2,3})*,\d{3,}(\.\d+)?$/.test(s))s=s.replace(/,/g,'');
  if(!/^\d+(\.\d+)?$/.test(s))return null;
  const scale=u=>/^lakh c/.test(u)?1e12:/^billion/.test(u)?1e9:/^co?r|கோடி/.test(u)?1e7:/^million/.test(u)?1e6:/^thousand/.test(u)?1e3:u?1e5:1;
  const v=Number(s),k=scale(unit);
  // One expression with descending denominations, not a sum of independent sanctions.
  if(/\d/.test(unit)){
    let total=v*k,last=k;
    for(const m of unit.matchAll(new RegExp('(\\d+(?:\\.\\d+)?) +('+SCALE+')','gi'))){
      const factor=scale(m[2]),part=Number(m[1])*factor;
      if(factor>=last||part>=last||!Number.isSafeInteger(total))return null;
      total+=part;last=factor;
    }
    return Math.round(total*100)/100;
  }
  return Math.round(v*(v>=1e7?1:k)*100)/100; // a figure already written out in full needs no unit
}
const EACH=/^[\s\-\/,.]*(?:\([^)]*\)\s*)?(?:[a-z]+\s+){0,2}?(?:each|per(?!\s*(?:cent|annum|year)))\b|^\s*x\s*[\d(]/i,RATE=/(?:\bunit cost|\brate)(?:\s+(?:of|at|is))?\s*$|\d\s*x\s*$|\d\s*பயனாளிகளுக்கு\s*$/i,SUM=/(?:totall?ing|\btotally|\bin total|\baltogether)\W*(?:of\W*)?$/i;
const CHANGED_TO=/^[\s\-–—\/,.]*to\s*\d[\d,.]*\s*(?:\/\s*-|lakhs?\b|crores?\b)/i;
// The one figure a subject states for the whole order. "rate" marks an amount for each person or unit.
function statedAmount(title){
  const all=[...title.matchAll(MONEY)].map(m=>({v:rupees(m[1],m[2],title.slice(m.index+m[0].length)),unit:m[2],at:m.index,end:m.index+m[0].length})),whole=[];
  all.forEach((a,i)=>{const before=title.slice(Math.max(0,a.at-40),a.at),after=title.slice(a.end,a.end+70),next=all[i+1];
    if(next&&/^[\s\-–—\/,.]*(?:(?:enhanced|raised|increased|revised)\s+)?(?:to|லிருந்து)\s*$/i.test(title.slice(a.end,next.at)))a.change=next.change=true;
    // "from Rs.15,000/- to 50,000/-": the new figure has no "Rs." of its own, so only the old one was found. Neither stands for the order.
    if(CHANGED_TO.test(after))a.change=a.half=true;
    a.rate=EACH.test(after)||RATE.test(before);a.sum=SUM.test(before);
    // "Rs.75 000/-", "Rs 895 4844 crore": the figure goes on after a gap. "Rs.486.690": a small sum with decimals and no unit has lost its lakh or crore.
    if(!a.unit&&(/^ \d{3,}(?=\s*(?:\/?-|crore|lakh))/i.test(after)||!a.rate&&a.v<1000&&a.v%1))a.v=null;if(!a.rate&&!a.change)whole.push(a)});
  if(!all.length)return null;
  const list=whole.length?whole:all,values=new Set(list.map(a=>a.v)),top=list.reduce((m,a)=>a.v>m.v?a:m);
  if(!whole.length&&all.some(a=>a.half))return {many:true};
  if(values.size===1&&!(all.length>1&&(list[0].v===null||list[0].change)))return list[0].v===null?null:{...list[0],rate:!whole.length};
  // A total is used only when the subject calls it one, or when the parts beside it make exactly that sum.
  if(whole.length&&!values.has(null)&&(top.sum||list.length>2&&Math.abs(list.reduce((n,a)=>n+a.v,0)-2*top.v)<1))return top;
  return {many:true};
}
// What the figure is, only from the words beside it. Left out when they do not say.
function kindOfAmount(title,a){
  if(a.rate)return 'mentioned';
  const parts=title.slice(0,a.at).split(/\s[-–—]+\s*|[-–—]\s|[;:]\s|\.\s+(?=[A-Z])/),short=parts.at(-1).trim().length<25&&!/cost|sanction|release/i.test(parts.at(-1)),before=parts.slice(short?-2:-1).join(' – ').slice(-90),after=title.slice(a.end);
  if(/(?:exceeding|up ?to|ceiling|maximum|limit)\W*(?:of\W*)?$/i.test(before))return 'limit';
  const hits=[...before.matchAll(/\b(?:((?<!press )releas(?:e|es|ed|ing))|(revised\s+(?:administrative|financial|estimate|cost|sanction))|((?<!budget )estimated?\b)|(sanction(?:s|ed|ing)?)|(cost))\b/gi)],last=hits.at(-1),has=n=>hits.some(h=>h[n]);
  const next=/^[\s\-–—\/.,:)]*(?:funds?\s+|is\s+|are\s+)?(?:(?:administrative|financial|approval|and)\W+)*sanction(?:ed)?\b/i.test(after),later=after.match(/[-–—]\s*(revised\s+)?(?:(?:administrative|financial|approval|and)\W+)*sanction(?:ed)?\b/i);
  if(has(2)&&!has(1))return 'revised';
  if(last?.[1])return 'release';
  if(has(3)&&(last[3]||last[5]))return 'estimate';
  if(last?.[4])return has(1)?'release':'sanction';
  if(last?.[5]){if(has(1)||/releas/i.test(after))return undefined;return later?.[1]?'revised':has(4)||next||later?'sanction':undefined}
  return next||/நிதி ஒப்பளிப்பு/.test(after)?'sanction':undefined;
}
// Distinguish explicitly labelled amounts in the official subject. Never choose the largest,
 // add approvals to funding, or select a figure from an unlabelled list of amounts.
function subjectFinancial(title){
  const hits=[...title.matchAll(MONEY)],facts=[];
  if(hits.length<2||hits.length>12||/\b(?:revised|additional|previous|earlier|already|withdraw|cancel|reimburse|balance|reduction|amendment|instead of|from time to time)\b/i.test(title))return null;
  for(let i=0;i<hits.length;i++){
    const m=hits[i],value=rupees(m[1],m[2],title.slice(m.index+m[0].length)),before=title.slice(i?hits[i-1].index+hits[i-1][0].length:0,m.index),after=title.slice(m.index+m[0].length);
    if(!Number.isSafeInteger(value)||value<=0||EACH.test(after)||RATE.test(before)||/^\s*(?:to|or|plus|and)\s+(?:Rs|₹|ரூ)/i.test(after))return null;
    const tag=before.match(/\b(financial\s+sanction|administrative\s+sanction|estimated\s+(?:project\s+)?cost|release\s+of\s+funds)\s*(?:[-–—:]\s*)?(?:(?:of|for|at)\s+)?(?:a\s+)?(?:(?:total\s+)?(?:sum|amount|claim)\s+of\s+)?$/i)?.[1]?.toLowerCase();
    const kind=tag?.startsWith('financial')?'financial-sanction':tag?.startsWith('administrative')?'administrative-sanction':tag?.startsWith('estimated')?'estimate':tag?'release':null;
    if(!kind||/\b(?:proposal|proposed|requested|subject to|up to|ceiling|limit)\b/i.test(before.split(/[-–—]/).at(-1)))return null;
    if(facts.some(f=>f.kind===kind&&f.value!==value))return null;
    if(!facts.some(f=>f.kind===kind))facts.push({kind,value});
  }
  const primary=facts.find(f=>f.kind==='financial-sanction');
  // A distinct financial sanction is the relevant funding authority, not actual spending.
  return primary&&facts.length>1?{primary,items:facts}:null;
}
function cleanGO(g){const d={...g,title:unentity(g.title),summary:unentity(g.summary),department:unentity(g.department)},a=statedAmount(d.title);if(a?.many){d.amount=null;d.amountAmbiguous=true}else if(a){d.amount=a.v;const k=kindOfAmount(d.title,a);if(k)d.amountKind=k}return d}
function awardInfo(r){const a=r.award||{},b=(r.bids||[]).filter(x=>/^Accepted-AOC$/i.test(str(x.status))),one=b.length===1?b[0]:{};let date=str(r.awarded_at||a.awarded_at)||null;const closing=str(r.closing_at).match(/^\d{4}-\d\d-\d\d.*/)?.[0],day=date?.slice(0,10);
 // A real calendar day, not in the future, and not before the tender closed.
 if(!date||!Number.isFinite(Date.parse(date))||new Date(day+'T00:00:00Z').toJSON()?.slice(0,10)!==day||day>todayIST()||closing&&(day<closing.slice(0,10)||date.length>18&&closing.length>18&&date.slice(0,19)<closing.slice(0,19)))date=null;
 const winner=r.awarded_to||a.awarded_to||a.bidder||a.bidder_name||((b.length>0)?b.map(x=>x.bidder||x.bidder_name).filter(Boolean).join('; '):null)||null;
 const raw=r.award_value_inr??a.award_value_inr??a.awarded_value_inr??one.awarded_value_inr??null;
 return {award_date:date,award_winner:winner,award_amount:raw!==null&&raw!==''&&Number.isFinite(Number(raw))&&Number(raw)>=0?Number(raw):null,award_date_field:date?'awarded_at':null};
}
