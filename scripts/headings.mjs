// An order's own number and date as its heading prints them, in English or Tamil. Fixed rules, no AI.
// Text recognition reads O as 0, 1 as l or I, and G as 6. Such a letter is taken for a figure only beside a real figure, and an impossible date is dropped.
const MONTHS=['january','february','march','april','may','june','july','august','september','october','november','december'],TAMIL=['ஜனவரி','பிப்ரவரி','மார்ச்','ஏப்ரல்','மே','ஜூன்','ஜூலை','ஆகஸ்ட்','செப்டம்பர்','அக்டோபர்','நவம்பர்','டிசம்பர்'];
const two=n=>String(n).padStart(2,'0'),D='[\\dOolI|]',figures=s=>/\d/.test(s)?+s.replace(/[Oo]/g,'0').replace(/[lI|]/g,'1'):NaN;
const isoOf=(d,m,y)=>{const s=y+'-'+two(m)+'-'+two(d);return new Date(s+'T00:00:00Z').toJSON()?.slice(0,10)===s?s:null};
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
// goKey: the site's own rule for one number in one year. date: the first one after the number, on the same or the next lines.
export function headings(text,year,{goKey}){const out=[];
  for(const m of text.matchAll(HEADING)){const above=text.slice(0,m.index).trimEnd().split('\n').at(-1);if(CITING.test(above)&&!/^\s*(?:abstract|read)\b/i.test(above))continue;
    const no=figures(m[4]);if(!no)continue;const ref=m[1]?'G.O.'+(m[2]?'('+m[2].replace(/[.,\s]/g,'')+')':'')+' No.'+no:'அரசாணை ('+m[3].replace(/\s/g,'')+') எண்.'+no,at=m.index+m[0].length,rest=text.slice(at,at+200),own=rest.split(/\n\s*(?:Read|ORDER|படிக்க|பார்வை|ஆணை)/)[0],key=goKey(ref,year);
    if(key)out.push({ref,key,date:datesIn(own)[0]?.v||null})}
  return out}
