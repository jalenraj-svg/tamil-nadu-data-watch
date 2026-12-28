function cleanGO(g){let d={...g,title:unentity(g.title),summary:unentity(g.summary),department:unentity(g.department)};let m=[...d.title.matchAll(/(?:\bRs\.?\s*|₹\s*)(\d[\d,.]*)\s*(crores?|lakhs?|lacs?)?/gi)]; if(m.length>1){d.amount=null;d.amountAmbiguous=true;}else if(m.length===1){let v=Number(m[0][1].replace(/,/g,''));let unit=m[0][2]?.toLowerCase()||'';d.amount=Number.isFinite(v)?Math.round(v*(unit.startsWith('crore')?1e7:unit?1e5:1)*100)/100:null;}return d}
function awardInfo(r){const a=r.award||{},b=(r.bids||[]).filter(x=>/^Accepted-AOC$/i.test(str(x.status))),one=b.length===1?b[0]:{};let date=r.awarded_at||a.awarded_at||null;
 if(!/^\d{4}-\d{2}-\d{2}/.test(date||'')||!Number.isFinite(Date.parse(date))||date.slice(0,10)>todayIST()||(r.closing_at&&date.slice(0,10)<r.closing_at.slice(0,10)))date=null;
 const winner=r.awarded_to||a.awarded_to||a.bidder||a.bidder_name||((b.length>0)?b.map(x=>x.bidder||x.bidder_name).filter(Boolean).join('; '):null)||null;
 const raw=r.award_value_inr??a.award_value_inr??a.awarded_value_inr??one.awarded_value_inr??null;
 return {award_date:date,award_winner:winner,award_amount:raw!==null&&raw!==''&&Number.isFinite(Number(raw))&&Number(raw)>=0?Number(raw):null,award_date_field:date?'awarded_at':null};
}
