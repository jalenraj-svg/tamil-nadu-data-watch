// What a reader keeps for themselves: saved and recent records, searches, watched tenders, followed places and departments, and reading choices.
// It stays in this browser only. Nothing here is sent to the site. Without storage everything works until the page is closed.
const MINE_KEY='tndw-mine',MINE_MAX={saved:500,recent:50,searches:50,watch:30,districts:38,depts:20};
const text1=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f]/g,' ').trim().slice(0,n):'';
const isoDay=v=>/^\d{4}(-\d\d(-\d\d(T[\d:.]+Z?)?)?)?$/.test(v||'')?v:'';
// Every entry is read through here, also what another program left there: only known fields, in their own form and length.
function cleanCard(x){
  const id=text1(x?.id,200),kind=x?.kind==='tender'?'tender':'go',en=text1(x?.t,400);if(!id||!en||/[\s<>"]/.test(id)||kind==='tender'&&!/^[\w-]{1,100}$/.test(id))return null;
  const c={id,kind,t:en,ref:text1(x.ref,120),date:isoDay(x.date),dept:text1(x.dept,160),type:text1(x.type,20),at:isoDay(x.at)};
  if(x.seen&&typeof x.seen==='object'){c.seen={status:text1(x.seen.status,20),closing:text1(x.seen.closing,30),winner:text1(x.seen.winner,200),notices:Math.max(0,Math.min(999,Number(x.seen.notices)||0))};c.checked=isoDay(x.checked);if(Array.isArray(x.news))c.news=x.news.map(n=>text1(n,12)).filter(n=>['status','closing','winner','notices'].includes(n))}
  return c;
}
function cleanMine(x){
  const o=x&&typeof x==='object'?x:{},list=(k,f)=>{const seen=new Set();return (Array.isArray(o[k])?o[k]:[]).map(f).filter(v=>{const key=v&&(v.kind?v.kind+v.id:v.u||v);return key&&!seen.has(key)&&seen.add(key)}).slice(0,MINE_MAX[k])},p=o.prefs||{};
  return {v:1,saved:list('saved',cleanCard),recent:list('recent',cleanCard),watch:list('watch',cleanCard).filter(c=>c.kind==='tender'),
    searches:list('searches',s=>{const u=text1(s?.u,600);return /^\/\?view=[a-z]+(&|$)/.test(u)?{n:text1(s.n,200)||u,u,at:isoDay(s.at)}:null}),
    districts:list('districts',d=>DISTRICTS.some(x=>x[0]===d)?d:null),depts:list('depts',d=>text1(d,160)),
    prefs:{size:[1,1.15,1.3,1.5].includes(p.size)?p.size:1,low:p.low===true,compact:p.compact===true,recentOff:p.recentOff===true},visit:isoDay(o.visit),last:isoDay(o.last)};
}
let mineStored=true,mine=cleanMine({});
function readMine(){try{mine=cleanMine(JSON.parse(localStorage.getItem(MINE_KEY)||'{}'))}catch(e){if(!(e instanceof SyntaxError))mineStored=false}}
function saveMine(){try{localStorage.setItem(MINE_KEY,JSON.stringify(mine));mineStored=true}catch{mineStored=false}return mineStored}
readMine();
// Another tab of this browser may have changed the same list.
window.addEventListener('storage',e=>{if(e.key===MINE_KEY||e.key===null){readMine();applyPrefs();if(currentPage==='mine')drawMine()}});
const asCard=r=>cleanCard({id:rid(r),kind:kindOf(r)==='tender'?'tender':'go',t:String(r.title||r.short_name||r.ref||rid(r)).slice(0,400),ref:r.ref||r.tender_id,date:isTender(r)?dateConflict(r)?'':String(r.published_at||'').slice(0,10):r.date,dept:r.department||r.organisation,type:isTender(r)?'tender':r.gazette?'gazette':r.recordType||'go',at:new Date().toISOString()});
const keptAt=(list,r)=>mine[list].findIndex(c=>c.id===r.id&&(c.kind==='tender')===(r.kind==='tender'));
const seenOf=r=>({status:r.status||'',closing:r.closing_at||'',winner:r.award_winner||'',notices:r.corrigenda?.length||0});
function toggleKept(list,card,extra={}){
  readMine();const i=keptAt(list,card);if(i>=0)mine[list].splice(i,1);else{if(mine[list].length>=MINE_MAX[list]){toast(tr('This list is full. Remove something first.','பட்டியல் நிரம்பிவிட்டது. முதலில் ஒன்றை நீக்கவும்.'));return false}mine[list].unshift({...card,...extra})}
  const kept=saveMine(),on=i<0;toast(!kept?tr('This browser does not allow storage, so it is kept only until you close the page.','இந்த உலாவி சேமிப்பை அனுமதிக்கவில்லை; பக்கத்தை மூடும் வரை மட்டுமே இருக்கும்.'):on?list==='watch'?tr('Watching. Changes show in My Data Watch.','கண்காணிக்கப்படுகிறது. மாற்றங்கள் “என் டேட்டா வாட்ச்” பகுதியில் தெரியும்.'):tr('Saved on this device','இச்சாதனத்தில் சேமிக்கப்பட்டது'):tr('Removed','நீக்கப்பட்டது'));return on;
}
function rememberRecent(r){if(mine.prefs.recentOff)return;readMine();const c=asCard(r);if(!c)return;const i=keptAt('recent',c);if(i>=0)mine.recent.splice(i,1);mine.recent.unshift(c);mine.recent.length=Math.min(mine.recent.length,MINE_MAX.recent);saveMine()}
// The time of the visit before this one. Pages opened within half an hour belong to one visit.
function markVisit(now=Date.now()){const last=Date.parse(mine.last);if(!last||now-last>1800000){mine.visit=mine.last;mine.last=new Date(now).toISOString();saveMine()}}
function applyPrefs(){const p=mine.prefs,m=$('#main');document.body.classList.toggle('compact',p.compact);document.body.classList.toggle('lowdata',p.low);m.style.zoom=p.size===1?'':p.size;for(const i of $$('img.stat-art'))i.loading='lazy'}
const keepLabel=(list,on)=>list==='watch'?on?tr('✓ Watching','✓ கண்காணிப்பில்'):tr('Watch this tender','இந்த ஒப்பந்தப்புள்ளியைக் கண்காணி'):on?tr('★ Saved','★ சேமிக்கப்பட்டது'):tr('☆ Save','☆ சேமி');
const keepButton=(list,c)=>'<button type="button" class="outline keep" data-keep="'+list+'" data-id="'+esc(c.id)+'" data-keptkind="'+c.kind+'" aria-pressed="'+(keptAt(list,c)>=0)+'">'+keepLabel(list,keptAt(list,c)>=0)+'</button>';
function syncKeep(){for(const b of $$('[data-keep]')){const on=keptAt(b.dataset.keep,{id:b.dataset.id,kind:b.dataset.keptkind})>=0;b.setAttribute('aria-pressed',on);b.textContent=keepLabel(b.dataset.keep,on)}}
// The rows drawn lately, for a preview without another request.
const drawn=new Map();
function remembered(r){const k=rid(r);drawn.delete(k);drawn.set(k,r);if(drawn.size>400)drawn.delete(drawn.keys().next().value);return k}
function preview(id){
  const r=drawn.get(id);if(!r)return;const c=asCard(r),d=$('#preview'),link=r.source||(isTender(r)?archiveUrl(r):''),sure=r.verification?.status==='official'||r.documentAmount?.status==='found';
  const line=(a,b)=>b?'<div><dt>'+esc(a)+'</dt><dd>'+esc(b)+'</dd></div>':'',amount=isTender(r)?awarded(r)?[tr('Awarded value','ஒப்பந்தத் தொகை'),awardAmount(r)]:value(r)!=null?[amountLabel(r),displayValue(r)]:null:value(r)!=null||r.amountAmbiguous||r.documentAmount?[amountLabel(r)+(sure?'':' ('+tr('as listed, not verified','பட்டியலில் உள்ளபடி; சரிபார்க்கப்படவில்லை')+')'),displayValue(r)]:null;
  d.innerHTML='<h2 id="previewTitle"'+langOf(title(r))+'>'+esc(title(r))+'</h2><dl class="keyfacts">'+line(tr('Type','வகை'),statusText(r))+line(tr('Number','எண்'),r.ref||r.tender_id)+line(isTender(r)?tr('Published','வெளியீடு'):sourceDateLabel(r),isTender(r)?dateConflict(r)?'':niceDate(String(r.published_at||'').slice(0,10)):recordDate(r))+(isTender(r)&&r.closing_at?line(tr('Bid deadline','ஏலக் கடைசித் தேதி'),dateTime(r.closing_at)):'')+line(tr('Department','துறை'),hasDept(r)?dept(r):r.organisation||'')+(amount?line(amount[0],amount[1]):'')+(awarded(r)?line(tr('Winning bidder','வெற்றி பெற்ற ஏலதாரர்'),awardWinner(r)):'')+line(tr('Verification','சரிபார்ப்பு'),verifiedLabel(r)||(isTender(r)?tr('Third-party archive, not verified','மூன்றாம் தரப்புக் காப்பகம்; சரிபார்க்கப்படவில்லை'):''))+'</dl><div class="sharebuttons">'+linkTo(r,'primary',tr('Open record','பதிவைத் திற'))+(link?'<a class="outline" target="_blank" rel="noopener" href="'+href(link)+'">'+(isTender(r)?tr('Archive record','காப்பகப் பதிவு'):tr('Original source','அசல் ஆதாரம்'))+'</a>':'')+(c?keepButton('saved',c):'')+'<button type="button" class="outline" data-close>'+tr('Close','மூடு')+'</button></div>';
  if(d.showModal)d.showModal();else d.setAttribute('open','');
}
// The words searched for, marked in a title. The title is cut up first and each part escaped, so a title can never become code.
function marked(text){
  const q=browseViews.includes(currentPage)?$('#query').value.trim():'';text=String(text||'');if(q.length<2)return esc(text);
  const list=[...new Set(q.split(/[^\p{L}\p{M}\p{N}]+/u))].filter(w=>w.length>1).slice(0,8).sort((a,b)=>b.length-a.length);if(!list.length)return esc(text);
  return text.split(new RegExp('((?<![\\p{L}\\p{N}])(?:'+list.join('|')+')[\\p{L}\\p{M}\\p{N}]*)','iu')).map((x,i)=>i%2?'<mark>'+esc(x)+'</mark>':esc(x)).join('');
}
// Other words for the same subject, from a fixed list. Pressing one starts a new search.
const NEAR=[['school','education','teacher','scholarship|பள்ளி|கல்வி|ஆசிரியர்|உதவித்தொகை'],['hospital','health','medical','vaccine|மருத்துவமனை|சுகாதாரம்|மருத்துவம்|தடுப்பூசி'],['road','bridge','highway','bus|சாலை|பாலம்|நெடுஞ்சாலை|பேருந்து'],['water','drinking water','sewage','dam|நீர்|குடிநீர்|கழிவுநீர்|அணை'],['farmer','crop','agriculture','drought|உழவர்|பயிர்|வேளாண்|வறட்சி'],['pension','allowance','assistance','welfare|ஓய்வூதியம்|படி|உதவித்தொகை|நலன்'],['house','housing','patta','slum|வீடு|வீட்டுவசதி|பட்டா|குடிசை'],['flood','cyclone','relief','disaster|வெள்ளம்|புயல்|நிவாரணம்|பேரிடர்'],['police','court','prison','home|காவல்|நீதிமன்றம்|சிறை|உள்துறை'],['women','child','anganwadi','nutrition|மகளிர்|குழந்தை|அங்கன்வாடி|சத்துணவு'],['electricity','energy','solar','transformer|மின்சாரம்|எரிசக்தி|சூரிய|மின்மாற்றி'],['temple','tourism','heritage','festival|கோயில்|சுற்றுலா|பாரம்பரியம்|திருவிழா'],['metro','railway','airport','port|மெட்ரோ|ரயில்|விமான|துறைமுகம்']]
  .map(g=>{const [last,...ta]=g[3].split('|');return {en:[...g.slice(0,3),last],ta}});
function nearWords(q){const low=q.toLowerCase();for(const g of NEAR)for(const list of [g.en,g.ta]){const at=list.findIndex(w=>low===w||low.split(/\s+/).includes(w));if(at>=0)return list.filter((_,i)=>i!==at)}return []}
const nearHtml=()=>{const q=$('#query').value.trim(),l=q?nearWords(q):[];return l.length?'<p class="near"><span class="muted">'+tr('Related searches:','தொடர்புடைய தேடல்கள்:')+'</span> '+l.map(w=>'<button type="button" class="chip" data-words="'+esc(w)+'">'+esc(w)+'</button>').join(' ')+'</p>':''};
// Suggestions while typing: places, departments, common words and the reader's own saved searches. No request is made.
function fillSuggestions(){const words=new Set([...DISTRICT_NAMES.map(d=>lang==='ta'&&d[1]?d[1]:d[0]),...(home?.depts||[]).filter(d=>d.grp==='o').slice(0,45).map(d=>lang==='ta'?deptLabel(d.dept):d.dept),...NEAR.flatMap(g=>lang==='ta'?g.ta:g.en)]);$('#suggestions').innerHTML=[...words].filter(Boolean).map(w=>'<option value="'+esc(w)+'">').join('')}
// The search on the screen, without its page number.
function searchNow(){const u=new URL(listUrl(currentPage),location.origin);u.searchParams.delete('page');u.searchParams.delete('cursor');const q=$('#query').value.trim(),name=[q?'“'+q+'”':'',$('#browseTitle').textContent,...activeFilters().map(f=>f.text)].filter(Boolean).join(' · ');return {n:name.slice(0,200),u:u.pathname+u.search,at:new Date().toISOString()}}
function syncListTools(){const s=searchNow(),on=mine.searches.some(x=>x.u===s.u),b=$('#saveSearch');b.textContent=on?tr('★ Search saved','★ தேடல் சேமிக்கப்பட்டது'):tr('☆ Save search','☆ தேடலைச் சேமி');b.setAttribute('aria-pressed',on);const c=$('#compactList');c.textContent=mine.prefs.compact?tr('Detailed list','விரிவான பட்டியல்'):tr('Compact list','சுருக்கப் பட்டியல்');c.setAttribute('aria-pressed',mine.prefs.compact)}
// A tender's closing time for the reader's own calendar. Times are in India.
function calendarFile(r){const at=new Date(String(r.closing_at).slice(0,16)+':00+05:30'),z=d=>d.toISOString().replace(/[-:]|\.\d+/g,''),t1=s=>String(s).replace(/[\\;,]/g,'\\$&').replace(/\s+/g,' ').slice(0,180);
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Tamil Nadu Data Watch//EN','BEGIN:VEVENT','UID:'+rid(r)+'@tamil-nadu-data-watch','DTSTAMP:'+z(new Date()),'DTSTART:'+z(new Date(+at-3600000)),'DTEND:'+z(at),'SUMMARY:'+t1(tr('Bid deadline: ','ஏலக் கடைசித் தேதி: ')+title(r)),'DESCRIPTION:'+t1(r.tender_id+'. '+tr('Check the official portal: the deadline can change.','அதிகாரப்பூர்வத் தளத்தில் சரிபார்க்கவும்: தேதி மாறலாம்.')),'URL:'+shareUrl(r),'BEGIN:VALARM','TRIGGER:-P1D','ACTION:DISPLAY','DESCRIPTION:'+t1(r.tender_id),'END:VALARM','END:VEVENT','END:VCALENDAR'];
  // A line of a calendar file holds 75 bytes; longer ones continue after a space.
  const fold=l=>{let out='',n=0;for(const c of l){const b=new TextEncoder().encode(c).length;if(n+b>73){out+='\r\n ';n=1}out+=c;n+=b}return out};return lines.map(fold).join('\r\n')+'\r\n'}
function recordTools(r){const c=asCard(r);if(!c)return '';const open=isTender(r)&&r.status==='live'&&r.closing_at&&!deadlineWrong(r)&&Date.parse(String(r.closing_at).slice(0,16)+':00+05:30')>Date.now();
  return '<div class="recordtools">'+keepButton('saved',c)+(isTender(r)?keepButton('watch',c):'')+(open?'<button type="button" class="outline" id="toCalendar">'+tr('Add deadline to calendar','கடைசித் தேதியை நாட்காட்டியில் சேர்')+'</button>':'')+'<button type="button" class="outline" id="copySummary">'+tr('Copy summary','சுருக்கத்தை நகலெடு')+'</button><button type="button" class="outline" id="printRecord">'+tr('Print','அச்சிடு')+'</button></div>'}
const summaryText=r=>[title(r),metaLine(r).join(' · '),summary(r),value(r)!=null||awarded(r)?(awarded(r)?tr('Awarded value: ','ஒப்பந்தத் தொகை: ')+awardAmount(r):amountLabel(r)+': '+displayValue(r)):'',tr('Verification: ','சரிபார்ப்பு: ')+(verifiedLabel(r)||tr('not verified','சரிபார்க்கப்படவில்லை')),r.source?tr('Official document: ','அதிகாரப்பூர்வ ஆவணம்: ')+r.source:'',shareUrl(r)].filter(Boolean).join('\n');
function wireRecord(r){rememberRecent(r);const w=keptAt('watch',{id:rid(r),kind:'tender'});if(isTender(r)&&w>=0){mine.watch[w]={...mine.watch[w],seen:seenOf(r),news:[],checked:new Date().toISOString()};saveMine()}
  if($('#toCalendar'))$('#toCalendar').onclick=()=>saveFile(rid(r)+'.ics','text/calendar;charset=utf-8',calendarFile(r));if($('#copySummary'))$('#copySummary').onclick=()=>copyText(summaryText(r));if($('#printRecord'))$('#printRecord').onclick=()=>window.print()}
// What an order changes, and what has changed it: only when the official subject itself names the other order.
function amendmentHtml(r){
  const x=r.named;if(!x?.length)return '';const ask=tr('Not in our records','எங்கள் பதிவுகளில் இல்லை');
  const col=(a,b)=>[[tr('Number','எண்'),a.ref,b.ref],[tr('Date','தேதி'),niceDate(a.date),niceDate(b.date)],[tr('Subject','பொருள்'),title(a),title(b)],[tr('Amount in the list','பட்டியலில் உள்ள தொகை'),value(a)!=null?displayValue(a):tr('Not stated','குறிப்பிடப்படவில்லை'),value(b)!=null?displayValue(b):tr('Not stated','குறிப்பிடப்படவில்லை')],[tr('Verification','சரிபார்ப்பு'),verifiedLabel(a),verifiedLabel(b)]];
  return '<div class="panel" id="amendments"><h2>'+tr('Changes to this order','இந்த ஆணையின் மாற்றங்கள்')+'</h2><p class="small">'+tr('Shown only because an official subject names the other order.','ஓர் அதிகாரப்பூர்வத் தலைப்பு மற்ற ஆணையைக் குறிப்பிடுவதால் மட்டுமே காட்டப்படுகிறது.')+'</p>'+x.map(n=>{const says=n.by==='this'?tr('This order names an earlier one: ','இந்த ஆணை முந்தைய ஆணையைக் குறிப்பிடுகிறது: '):tr('A later order names this one: ','பிந்தைய ஆணை இதைக் குறிப்பிடுகிறது: ');if(!n.record)return '<p>'+esc(says+n.ref)+' · '+ask+'</p>';const [a,b]=n.by==='this'?[n.record,r]:[r,n.record];
    return '<p>'+esc(says)+linkTo(n.record,'',esc(n.record.ref+' · '+niceDate(n.record.date)))+'</p><details><summary>'+tr('Compare the two','இரண்டையும் ஒப்பிடு')+'</summary><div class="table-scroll" tabindex="0" role="region" aria-label="'+esc(tr('Comparison','ஒப்பீடு'))+'"><table class="years compare"><thead><tr><th></th><th>'+tr('Earlier order','முந்தைய ஆணை')+'</th><th>'+tr('Later order','பிந்தைய ஆணை')+'</th></tr></thead><tbody>'+col(a,b).map(([h,p,q])=>'<tr'+(p!==q?' class="differs"':'')+'><th scope="row">'+esc(h)+'</th><td>'+esc(p)+'</td><td>'+esc(q)+'</td></tr>').join('')+'<tr><th scope="row">'+tr('Document','ஆவணம்')+'</th>'+[a,b].map(y=>'<td>'+(y.source?'<a target="_blank" rel="noopener" href="'+href(y.source)+'">PDF</a>':ask)+'</td>').join('')+'</tr></tbody></table></div><p class="small">'+tr('This compares the official list entries. The wording of the provisions has not been compared; read both documents.','இது அதிகாரப்பூர்வப் பட்டியல் பதிவுகளை மட்டும் ஒப்பிடுகிறது. விதிகளின் வாசகங்கள் ஒப்பிடப்படவில்லை; இரு ஆவணங்களையும் படிக்கவும்.')+'</p></details>'}).join('')+'</div>';
}
