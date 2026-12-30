// An order's own number and date as its heading prints them, in English or Tamil. Fixed rules, no AI.
// Text recognition reads O as 0, 1 as l or I, and G as 6. Such a letter is taken for a figure only beside a real figure, and an impossible date is dropped.
export const MONTHS=['january','february','march','april','may','june','july','august','september','october','november','december'],TAMIL=['ஜனவரி','பிப்ரவரி','மார்ச்','ஏப்ரல்','மே','ஜூன்','ஜூலை','ஆகஸ்ட்','செப்டம்பர்','அக்டோபர்','நவம்பர்','டிசம்பர்'];
const two=n=>String(n).padStart(2,'0'),D='[\\dOolI|]',figures=s=>/\d/.test(s)?+s.replace(/[Oo]/g,'0').replace(/[lI|]/g,'1'):NaN;
export const isoOf=(d,m,y)=>{const s=y+'-'+two(m)+'-'+two(d);return new Date(s+'T00:00:00Z').toJSON()?.slice(0,10)===s?s:null};
const monthOf=w=>{const s=w.toLowerCase().replace(/\.$/,''),i=s.length>2?MONTHS.findIndex(m=>m===s||m.slice(0,3)===s||s==='sept'&&m==='september'):-1;return (i<0?TAMIL.indexOf(w):i)+1};
const NAMES=MONTHS.join('|')+'|sept\\.?|(?:jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)\\b\\.?|'+TAMIL.join('|');
const NUMERIC=new RegExp('(?<![\\p{L}\\p{N}]|\\d[.\\/-])('+D+'{1,2})\\s{0,2}[.\\/-]\\s{0,2}('+D+'{1,2})\\s{0,2}[.\\/-]\\s{0,2}((?:19|2[0Oo])'+D+'{2})(?![\\p{L}\\p{N}])','gu');
const DAY_FIRST=new RegExp('(?<!\\d)(\\d{1,2})\\s?(?:st|nd|rd|th|ஆம்)?\\s+(?:day\\s+of\\s+|நாள்\\s+)?('+NAMES+')\\s*,?\\s*((?:19|20)\\d\\d)(?!\\d)','giu'),MONTH_FIRST=new RegExp('(?<!\\p{L})('+NAMES+')\\s+(\\d{1,2})(?:st|nd|rd|th)?\\s*,?\\s+((?:19|20)\\d\\d)(?!\\d)','giu');
// All dates in a text with their place. A date may be broken over two lines.
export function datesIn(t){const out=[],add=(i,v)=>v&&out.push({i,v});
  for(const m of t.matchAll(NUMERIC))if(!/[lI|Oo]{2}/.test(m[1]+' '+m[2]))add(m.index,isoOf(figures(m[1]),figures(m[2]),figures(m[3])));
  for(const m of t.matchAll(DAY_FIRST))add(m.index,isoOf(m[1],monthOf(m[2]),m[3]));for(const m of t.matchAll(MONTH_FIRST))add(m.index,isoOf(m[2],monthOf(m[1]),m[3]));
  return out.sort((a,b)=>a.i-b.i)}
const HEADING=new RegExp('^[^\\p{L}\\p{N}\\n]*(?:([G6C]\\s?\\.?\\s?[O0Q]{1,2}\\s?[.,]?\\s?\\(?\\s?(M[.,]?\\s?s|R[.,]?\\s?t|[1-4]?\\s?D|P)?[.,]?\\s?\\)?\\s?[.,]?\\s?N\\s?[o0]s?)|அரசாணை\\s*\\(?\\s*(நிலை|நி|[1-4]?\\s?டி)\\s*\\)?[\\s.]*எண்)[\\s.,:;-]{0,4}('+D+'{1,4})(?![\\p{L}\\p{N}])','gimu');
// The line above ends in the middle of a sentence that cites another order.
const CITING=/(?:\b(?:in|vide|per|and|with|under|the|to|of|by|from|read|also)|[,&(])\s*$/i;
// Text recognition also spoils the first letters and the series: "0.0.(20) No.7" is G.O.(2D) No.7, for no series is called 20. Any other
// unreadable series, "(145)", stays unknown ("unsure"): the number and the date can then be compared, the full reference cannot.
const SPOILT=new RegExp('^[^\\p{L}\\p{N}\\n]*(?:[G6C0]\\s?[.,]?\\s?)?[O0Q]{1,2}\\s?[.,]?\\s?\\(([^()\\n]{1,5})\\)\\s?[.,]?\\s?(?:N\\s?[o0]\\s?[.,:]{0,2}|(?:[1௩]௦|110)\\s?[.,:])\\s?('+D+'{1,4})(?![\\p{L}\\p{N}])','gimu');
// "No." also comes out as "1௦." or "110.", and the Tamil (நிலை) as "(௫லை)"; the other Tamil series end differently.
const SPOILT_TA=new RegExp('^[^\\p{L}\\p{N}\\n]*அரசாணை\\s?\\([^()\\n]{1,3}லை\\)\\s?எண்[\\s.:]{0,4}('+D+'{1,4})(?![\\p{L}\\p{N}])','gimu');
const seriesOf=s=>{const c=s.replace(/[.,\s]/g,'');return /^[1-4][0OQD]$/i.test(c)?c[0]+'D':/^(?:M[s5]|Rt|D|P)$/i.test(c)?c.replace('5','s'):null};
// The first date after the number, not beyond the next part of the order or the first paper in its list ("4. The Minutes ... dated").
// "Dated: 24th tuly 2026": the order's own date is printed there but cannot be read, so no later date may stand in for it.
const unreadDate=rest=>{const own=rest.match(/^[^\n]{0,20}?(?:\bdated?\b|நாள்)[\s.:;-]*(\d[^\n]*?(?:19|20)\d\d)/i);return !!own&&!datesIn(own[1]).length};
const dateAfter=(text,at)=>unreadDate(text.slice(at,at+80))?null:datesIn(text.slice(at,at+200).split(/\n\s*(?:Read|ORDER|படிக்க|பார்வை|ஆணை|\d{1,2}\s?[.,)]\s*\p{L})/u)[0])[0]?.v||null;
// goKey: the site's own rule for one number in one year. date: the first one after the number, on the same or the next lines.
export function headings(text,year,{goKey}){const out=[];
  // A text layer can put a space inside the number: "No.2 16, Dated:" is No.216.
  text=text.replace(/(N\s?[o0]s?[\s.:]{0,3}\d{1,3}) (\d{1,3})(?=\s*,?\s*(?:dated?\b|நாள்))/gi,'$1$2');
  const cited=i=>{const above=text.slice(0,i).trimEnd().split('\n').at(-1);return CITING.test(above)&&!/^\s*(?:abstract|read)\b/i.test(above)&&!/^[^a-z]*\bDEPARTMENT\W*$/.test(above)}; // the department in capitals stands above the order's own number
  for(const m of text.matchAll(HEADING)){if(cited(m.index))continue;
    const no=figures(m[4]);if(!no)continue;const ref=m[1]?'G.O.'+(m[2]?'('+m[2].replace(/[.,\s]/g,'')+')':'')+' No.'+no:'அரசாணை ('+m[3].replace(/\s/g,'')+') எண்.'+no,at=m.index+m[0].length,key=goKey(ref,year);
    if(key)out.push({i:m.index,ref,key,date:dateAfter(text,at)})}
  for(const m of text.matchAll(SPOILT)){const no=figures(m[2]),series=seriesOf(m[1]),date=dateAfter(text,m.index+m[0].length);if(!no||out.some(h=>h.i===m.index)||!date||cited(m.index))continue;
    const ref='G.O.'+(series?'('+series+')':'')+' No.'+no,key=goKey(ref,year);if(key)out.push({i:m.index,ref,key,date,...(series?{}:{unsure:true})})}
  for(const m of text.matchAll(SPOILT_TA)){const no=figures(m[1]),date=dateAfter(text,m.index+m[0].length),ref='அரசாணை (நிலை) எண்.'+no,key=no&&date&&!out.some(h=>h.i===m.index)&&goKey(ref,year);if(key)out.push({i:m.index,ref,key,date})}
  return out.sort((a,b)=>a.i-b.i).map(({i,...h})=>h)}
// Recognition can take the right-hand date before the number on the left. A line above "Read" that holds nothing but "Dated: 13.06.2025"
// is the order's own date; two different ones decide nothing.
export function datedLine(top){const all=new Set([...top.matchAll(/^[^\p{L}\p{N}\n]*(?:dated?|dt|நாள்)[\s.:;-]*(\d[\d\s.\/-]{6,12}\d)[\s.]*$/gimu)].map(m=>datesIn(m[1])[0]?.v).filter(Boolean));return all.size===1?[...all][0]:null}
