let recentWait=null;
function digestRows(rows=[]){shown=rows;$('#digest').disabled=!shown.length}
function row(r){
  const isAward=awarded(r),live=isTender(r)&&r.status==='live',meta=metaLine(r).map(esc);const day=isTender(r)&&dateConflict(r)?null:dateOf(r);// An audit report examines earlier years: who was in office when it was laid before the Assembly says nothing about it.
  if(!r.documentRecord&&inOffice(day)&&!officeUnsure(r))meta.push('<span class="office">'+esc((isAward?tr('Invited under ','ஏலம் கோரிய ஆட்சி: '):tr('In office: ','ஆட்சி: '))+officeText(day,lang==='ta'))+'</span>');if(dateConflict(r))meta.push(tr('Date inconsistent','தேதி முரண்பாடு'));
  let extra='';
  if(isAward)extra='<p class="meta"><strong>'+tr('Winning bidder: ','வெற்றி பெற்ற ஏலதாரர்: ')+'</strong>'+esc(awardWinner(r))+'</p>';
  else if(live&&r.closing_at)extra='<p class="meta due"><strong>'+esc(closesIn(r.closing_at))+'</strong> · '+esc(dateTime(r.closing_at))+(r.deadline_changed_at?'<br><s>'+esc(dateTime(r.first_closing_at))+'</s> → <strong>'+esc(dateTime(r.closing_at))+'</strong>':'')+(r.notices?' · <span class="tag amber">'+tr('Amendment notice','திருத்த அறிவிப்பு')+'</span>':'')+'</p>';
  else if(r.status==='cancelled')extra='<p class="meta"><strong>'+tr('Cancelled','ரத்து')+(cancelDay(r)?': ':'')+'</strong>'+esc(cancelDay(r)?niceDate(cancelDay(r)):'')+(r.cancellation_note?' · '+esc(r.cancellation_note):'')+'</p>';
  if(!live&&r.deadline_changed_at)extra+='<p class="meta"><s>'+esc(dateTime(r.first_closing_at))+'</s> → '+esc(dateTime(r.closing_at))+'</p>';
  const amount=isAward?esc(awardAmount(r))+'<small>'+tr('Awarded value','ஒப்பந்தத் தொகை')+'</small><small>'+tr('Estimate: ','மதிப்பீடு: ')+esc(displayValue(r))+'</small>'+(awardGap(r)?'<small>'+tr('Difference: ','வித்தியாசம்: ')+gapHtml(r)+'</small>':''):value(r)!=null||r.amountAmbiguous||isTender(r)?esc(displayValue(r))+'<small>'+esc(amountLabel(r))+(documentAmountPage(r)?' · '+esc(documentAmountPage(r)):'')+'</small>':r.documentAmount?'<small>'+esc(displayValue(r))+'</small>':'';
  const key=remembered(r);return '<article class="recordrow"><div class="topic" aria-hidden="true">'+themeIcon(r)+'</div><div>'+newTag(r)+'<span class="tag '+badgeClass(r)+'">'+esc(statusText(r))+'</span> '+verifiedTag(listVerified(r))+'<h3'+langOf(title(r))+'>'+linkTo(r,'plain clamp',marked(title(r)))+'</h3><div class="meta">'+meta.join(' · ')+'</div>'+extra+'<button type="button" class="textlink peek" data-preview="'+esc(key)+'" aria-haspopup="dialog" aria-label="'+esc(tr('Preview: ','முன்னோட்டம்: ')+String(title(r)).slice(0,80))+'">'+tr('Preview','முன்னோட்டம்')+'</button></div><div class="amount">'+amount+'</div>'+linkTo(r,'outline view',tr('View record','காண்க'))+'</article>'}
const loading=slow=>'<div class="skeleton">'+(slow?tr('Loading records… The tender archive can take up to 30 seconds.','பதிவுகள் ஏற்றப்படுகின்றன… ஒப்பந்தப்புள்ளிக் காப்பகம் 30 விநாடிகள் வரை எடுக்கலாம்.'):tr('Loading records…','பதிவுகள் ஏற்றப்படுகின்றன…'))+'</div>';
// Next steps for an empty result, from what is already on the page: no further search is made to suggest them.
function deepButton(){return $('#query').value.trim()?'<p class="deep"><button type="button" class="primary" data-deep>'+tr('Deep search','ஆழ்ந்த தேடல்')+'</button> <span class="muted">'+tr('Also tries related words and close spellings.','தொடர்புடைய சொற்களையும் நெருங்கிய எழுத்துக்கூட்டல்களையும் தேடும்.')+'</span></p>':''}
// One press: at most one request for stored records and one to the tender archive.
const documentButton=()=>$('#query').value.trim().length>2?'<p class="deep"><button type="button" class="outline" data-docsearch>'+tr('Search inside tender documents','ஒப்பந்தப்புள்ளி ஆவணங்களுக்குள் தேடுக')+'</button> <span class="muted">'+tr('Looks in the text of the papers, through the public tender archive.','பொது ஒப்பந்தப்புள்ளிக் காப்பகம் வழியாக ஆவணங்களின் உரையில் தேடும்.')+'</span></p>':'';
async function documentRun(offset=0){
  const q=$('#query').value.trim(),seq=++sequence;digestRows();$('#records').innerHTML=loading(true);$('#pagination').innerHTML='';$('#resultState').textContent='';let d;
  try{d=await api('/api/tender-documents?'+new URLSearchParams({q,offset}))}catch(e){if(seq===sequence)$('#records').innerHTML='<div class="empty">'+esc(e.message)+'</div>';return}
  if(seq!==sequence||currentPage!=='tenders')return;digestRows(d.results||[]);
  $('#resultCount').textContent=d.count.toLocaleString('en-IN')+' '+tr('documents with these words','ஆவணங்களில் இச்சொற்கள்');
  $('#resultState').textContent=tr('Text read by the public tender archive, partly by machine. It can contain errors; open the record to check. Other filters do not apply here.','பொதுக் காப்பகம் படித்த உரை; பிழைகள் இருக்கலாம். பதிவைத் திறந்து சரிபார்க்கவும். பிற வடிகட்டிகள் இங்கு பொருந்தாது.');
  $('#records').innerHTML=(d.results.map(r=>'<article class="recordrow dochit"><div><h3 lang="en">'+linkTo(r,'',esc(r.title||r.tender_id))+'</h3><p class="small" lang="en">'+esc([r.organisation,r.tender_id,r.section].filter(Boolean).join(' · '))+'</p><p>'+esc(r.excerpt)+'</p></div></article>').join('')||'<div class="empty">'+tr('No document holds these words.','இச்சொற்கள் எந்த ஆவணத்திலும் இல்லை.')+'</div>')
    +(offset+10<d.count&&offset<990?'<p class="deep"><button type="button" class="outline" data-docsearch="'+(offset+10)+'">'+tr('More documents','மேலும் ஆவணங்கள்')+'</button></p>':'')}
async function deepRun(){
  const view=currentPage,seq=++sequence,q=$('#query').value.trim();if(!q)return;digestRows();
  $('#records').innerHTML=loading(tenderView(view));$('#pagination').innerHTML='';$('#resultCount').textContent='';$('#resultState').textContent='';
  const stored=!tenderView(view),tenderToo=view==='all'||!stored;let d,tenders=[],tenderNote='';
  try{
    const p=new URLSearchParams(!stored?{q,words:1}:view==='all'?{q,district:inUse('district'),gov:$('#gov').value}:request(view,20,0).split('?')[1]);
    if(view==='all'){const [from,to]=dateRange();if(from)p.set('from',from);if(to)p.set('to',to)}
    d=await api('/api/deep?'+p);
    if(tenderToo&&(d.keywords||d.district)){const u=new URL(request(view==='all'?'tenders':view,5,0),location.origin);u.searchParams.set('q',d.keywords);if(d.district)u.searchParams.set('district',d.district);
      try{const t=await api(u.pathname+u.search);tenders=t.results||[];if(t.warning)tenderNote=warningText(t.warning)}catch(e){tenderNote=e.message}}
  }catch(e){if(seq===sequence&&currentPage===view)$('#records').innerHTML='<div class="empty">'+esc(e.message)+'</div>';return}
  if(seq!==sequence||currentPage!==view)return;digestRows([...d.results,...tenders]);
  const group=(title,list)=>list.length?'<h2 class="deephead">'+title+' <span class="muted">'+list.length+'</span></h2>'+list.map(row).join(''):'',of=m=>d.results.filter(r=>r.match===m);
  $('#resultCount').textContent=tr('Deep search: ','ஆழ்ந்த தேடல்: ')+shown.length+' '+tr('records shown','பதிவுகள்');
  $('#resultState').textContent=tr('Up to 20 closest records; this is not a full count. Each record shows its source and checking status.','மிக நெருங்கிய 20 பதிவுகள் வரை; இது முழு எண்ணிக்கை அல்ல. ஒவ்வொரு பதிவும் அதன் ஆதாரத்தையும் சரிபார்ப்பு நிலையையும் காட்டும்.');
  const html=group(tr('All your words match','உங்கள் சொற்கள் அனைத்தும் பொருந்துபவை'),of('exact'))+group(tr('Related words or spellings','தொடர்புடைய சொற்கள் அல்லது எழுத்துக்கூட்டல்'),of('related'))+group(tr('Approximate: not every word matches','தோராயமானவை: எல்லாச் சொற்களும் பொருந்தவில்லை'),of('partial'))+group(tr('Tender archive','ஒப்பந்தப்புள்ளிக் காப்பகம்')+(d.keywords?' · “'+esc(d.keywords)+'”':''),tenders);
  $('#records').innerHTML=(tenderNote?'<p class="note">'+esc(tenderNote)+'</p>':'')+(html||'<div class="empty">'+tr('Deep search found nothing either. This does not prove no such record exists.','ஆழ்ந்த தேடலிலும் எதுவும் கிடைக்கவில்லை. அதனால் அத்தகைய பதிவு இல்லை என்று பொருளல்ல.')+'<p><button type="button" class="outline" data-view="corrections">'+tr('Tell us about a missing document','விடுபட்ட ஆவணத்தைத் தெரிவிக்கவும்')+'</button></p></div>');
  $('#resultCount').focus({preventScroll:true})}
function nextSteps(view){
  const q=$('#query').value.trim(),w=q.split(/\s+/),steps=activeFilters().map(f=>['data-drop="'+f.id+'"',tr('Without ','நீக்கு: ')+f.label+': '+f.text]);
  if(view==='deadlines'&&showMode)steps.push(['data-drop="show"',tr('All open tenders','திறந்துள்ள அனைத்தும்')]);
  const shorter=w.length>1?w.slice(0,-1).join(' '):!tenderView(view)&&/^[a-z]{6,}$/i.test(q)?q.slice(0,Math.ceil(q.length*.7)):'';
  if(shorter)steps.push(['data-words="'+esc(shorter)+'"',tr('Shorter search: ','சுருக்கமான தேடல்: ')+'“'+shorter+'”']);
  if(q&&view!=='all')steps.push(['data-more="all"',tr('Search all record types','அனைத்து வகைப் பதிவுகளிலும் தேடு')]);
  return deepButton()+(steps.length?'<div class="steps"><p><strong>'+tr('You can try','இவற்றை முயலலாம்')+'</strong></p>'+steps.map(([a,n])=>'<button type="button" class="outline" '+a+'>'+esc(n)+'</button>').join('')+'</div>':'')}
const nothing=(steps='')=>'<div class="empty"><img src="/no-results.webp" alt="" width="150" height="110">'+tr('No records found in the available source. This does not prove no such record exists.','கிடைக்கும் ஆதாரத்தில் பதிவுகள் இல்லை. அதனால் அத்தகைய பதிவு இல்லை என்று பொருளல்ல.')+steps+'</div>';
const savedAt=d=>d?new Date(d).toLocaleString(lang==='ta'?'ta-IN':'en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})+' IST':'';
// Request for one list.
// One party can have several terms. The tender archive accepts one period at a time, so tender lists offer single terms.
function fillGovernments(view){const ta=lang==='ta',chosen=$('#gov').value,terms=TERMS.filter(t=>!t.next||t.next>(tenderView(view)?'2010':view==='gazette'?'2008':'1963')).reverse(),opt=(v,n)=>'<option value="'+v+'">'+esc(n)+'</option>';
  $('#gov').innerHTML=opt('',tr('All governments','அனைத்து ஆட்சிகள்'))+terms.map(t=>opt(t.id,termName(t,ta))).join('')+(tenderView(view)?'':'<optgroup label="'+tr('All terms of','அனைத்துக் காலங்களும்')+'">'+[...new Set(terms.map(t=>t.party))].filter(p=>terms.filter(t=>t.party===p).length>1).map(p=>opt(p,PARTIES[p][ta?1:0])).join('')+'</optgroup>');$('#gov').value=chosen;if($('#gov').selectedIndex<0)$('#gov').value=''}
function request(view,limit,offset){
  const [from,to]=dateRange(),p=new URLSearchParams({limit,offset}),set=(k,v)=>{if(v)p.set(k,v)};set('q',$('#query').value.trim());if(view!=='deadlines')set('gov',$('#gov').value);
  set('district',inUse('district'));
  if(GROUP[view]){p.set('group',GROUP[view]);set('kind',inUse('kind'));set('sector',inUse('sector'));set('dept',$('#department').value);set('from',from);set('to',to);return '/api/records?'+p}
  set('org',$('#org').value);
  if(view==='deadlines'&&showMode!=='cancelled'){if(showMode==='changed')p.set('mode','changed');else if(showMode==='notices')p.set('notices','1');else set('days',showMode);return '/api/deadlines?'+p}
  set('bidder',view==='deadlines'?'':$('#bidder').value.trim());set('status',view==='awards'?'awarded':view==='deadlines'?'cancelled':$('#status').value);if(view==='tenders'||view==='awards'){set('published_from',from);set('published_to',to)}return '/api/tenders?'+p}
function sourceNote(view,d){
  if(view==='documents'){
    const origins=new Set((d.results||[]).map(r=>r.origin));
    if(origins.has('prs'))return origins.size===1?tr('Source: PRS Legislative Research (independent copies)','ஆதாரம்: பி.ஆர்.எஸ். சட்டமன்ற ஆய்வு (சுயாதீன நகல்கள்)'):tr('Sources: government sites and PRS Legislative Research (independent copies)','ஆதாரங்கள்: அரசு தளங்கள் மற்றும் பி.ஆர்.எஸ். சட்டமன்ற ஆய்வு (சுயாதீன நகல்கள்)');
  }
  if(GROUP[view])return $('#kind').value==='audit'&&view==='documents'?tr('Source: Comptroller and Auditor General of India','ஆதாரம்: இந்தியக் கணக்குத் தணிக்கைத் தலைவர் (CAG)'):view==='documents'?tr('Source: government sites','ஆதாரம்: அரசு தளங்கள்'):view==='gazette'?tr('Source: official Gazette lists','ஆதாரம்: அதிகாரப்பூர்வ அரசிதழ் பட்டியல்'):tr('Source: official Government of Tamil Nadu sites','ஆதாரம்: தமிழ்நாடு அரசின் அதிகாரப்பூர்வ தளங்கள்');
  const parts=[tr('TN eProcurement portal records, via a public archive','அரசு மின்-கொள்முதல் தளப் பதிவுகள், பொதுக் காப்பகம் வழியாக'),tr(VERIFIED.pending[0],VERIFIED.pending[1])];
  if(view==='deadlines'&&d.updated)parts.push(tr('checked ','சரிபார்த்தது ')+savedAt(d.updated),...(showMode==='changed'&&d.watchingSince?[tr('changes noticed since ','மாற்றங்கள் கவனிக்கப்படுவது: ')+niceDate(d.watchingSince)]:[]));
  else parts.push(warningText(d.warning)||(d.updated?tr('saved copy, ','சேமித்த நகல், ')+savedAt(d.updated):tr('live archive','நேரடிக் காப்பகம்')));
  if(d.partial)parts.push(tr('Only part of the archive could be checked. Continue with Next.','காப்பகத்தின் ஒரு பகுதியை மட்டுமே சரிபார்க்க முடிந்தது. அடுத்து என்பதைத் தேர்ந்தெடுக்கவும்.'));
  if(d.left_out)parts.push(tr('Duplicates or records with unreliable publication dates were omitted. Try searching by tender number.','நகல் பதிவுகள் அல்லது நம்பகமற்ற வெளியீட்டுத் தேதிகளைக் கொண்ட பதிவுகள் நீக்கப்பட்டுள்ளன. ஒப்பந்தப்புள்ளி எண் கொண்டு தேடவும்.'));
  if($('#gov').value)parts.push(tr('Tenders invited during that term; the award may fall in another','அந்த ஆட்சியில் கோரப்பட்ட ஒப்பந்தப்புள்ளிகள்; முடிவு வேறு ஆட்சியில் இருக்கலாம்'));if(view==='awards')parts.push(tr('Sorted by tender closing date, not award date','ஏலக் கடைசித் தேதி வரிசை'));if(d.scope==='recent'&&!d.since)parts.push(tr('Tenders published in the last 210 days; search to cover all years','கடந்த 210 நாட்களில் வெளியான ஒப்பந்தப்புள்ளிகள்; அனைத்து ஆண்டுகளுக்கும் தேடவும்'));return parts.join(' · ')}
// When the lists behind this page were last asked, and how often that happens. Shown only when it is known.
let freshAt=0,freshData=null;
const FRESH_OF={gos:'orders',gazette:'gazette',tenders:'tenders',awards:'awards',deadlines:'deadlines'};
async function loadFresh(){if(!freshData||Date.now()-freshAt>300000){freshData=await api('/api/freshness');freshAt=Date.now()}return freshData}
const everyText=h=>tr('checked every '+h+' hours',h+' மணி நேரத்திற்கு ஒருமுறை சரிபார்க்கப்படுகிறது'),lateText=()=>tr('the source is slow or not answering now, so the last good copy is shown','ஆதாரத் தளம் இப்போது தாமதமாகிறது அல்லது பதிலளிக்கவில்லை; கடைசியாகக் கிடைத்த சரியான நகல் காட்டப்படுகிறது');
async function freshLine(view){const box=$('#freshLine');box.hidden=true;const key=FRESH_OF[view];if(!key)return;let s;try{s=(await loadFresh()).sources.find(x=>x.key===key)}catch{return}
  if(!s?.checked||currentPage!==view)return;
  box.textContent=[tr('Source last checked ','ஆதாரம் கடைசியாகச் சரிபார்த்தது ')+savedAt(s.checked),...(s.changed?[tr('last new or changed record ','கடைசியாகப் புதிய அல்லது மாறிய பதிவு ')+savedAt(s.changed)]:[]),s.state==='ok'?everyText(s.every):lateText()].join(' · ');box.hidden=false}
let cursors={},cursorFor='';
async function browse(){
  const seq=++sequence,view=currentPage,kept=keptList(view);freshLine(view);digestRows();resultTotal=0;
  if(kept){syncMore(false);syncSearch(false);syncListTools();filterNote(view);({pageSize,resultTotal,cursorFor}=kept);cursors={...kept.cursors};digestRows(kept.shown);kept.shown.forEach(remembered);$('#records').innerHTML=kept.records;$('#resultCount').innerHTML=kept.count;$('#resultState').innerHTML=kept.state;$('#pagination').innerHTML=kept.pages;return}
  pageSize=view==='awards'||view==='tenders'&&$('#status').value==='awarded'?10:20;
  syncMore(false);syncSearch(false);syncListTools();filterNote(view);if(view==='all')return browseAll(seq);
  $('#records').innerHTML=loading(tenderView(view));$('#resultCount').textContent='';$('#resultState').textContent='';$('#pagination').innerHTML='';let d;
  const base=request(view,pageSize,0);if(base!==cursorFor){cursorFor=base;cursors={}}
  const linked=new URLSearchParams(location.search).get('cursor');
  if((view==='tenders'||view==='deadlines'&&showMode==='cancelled')&&page&&/^\d{1,7}(?:\.\d{1,7}){0,2}$/.test(linked||''))cursors[page]=linked;
  try{d=await api(request(view,pageSize,page*pageSize)+(cursors[page]?'&cursor='+cursors[page]:''))}catch(e){if(seq===sequence&&currentPage===view)$('#records').innerHTML='<div class="empty">'+esc(e.message)+'</div>';return}
  if(seq!==sequence||currentPage!==view)return;
  if(d.seeking&&d.cursor){
    // Continue a deep bookmark on this same page, without skipping any matches.
    cursors[page]=d.cursor;
    $('#records').innerHTML='<p class="note">'+tr('Still locating this page in the archive.','காப்பகத்தில் இந்தப் பக்கத்தைத் தேடுகிறோம்.')+'</p>';
    $('#pagination').innerHTML='<button class="outline" data-page="-1">'+tr('Previous','முந்தையது')+'</button><button class="outline" data-page="0">'+tr('Continue search','தேடலைத் தொடரவும்')+'</button>';
    return;
  }
  if(d.cursor)cursors[page+1]=d.cursor;else delete cursors[page+1];
  digestRows(d.results||[]);resultTotal=d.count??shown.length;
  // An old or mistyped address can point past the last page.
  if(!shown.length&&page>0&&resultTotal>0&&!d.more&&!d.partial&&page*pageSize>=resultTotal){page=Math.ceil(resultTotal/pageSize)-1;history.replaceState(entry,'',listUrl(view));return browse()}
  $('#resultCount').textContent=resultTotal.toLocaleString('en-IN')+(d.more?'+':'')+' '+tr('matching records','பொருந்தும் பதிவுகள்');$('#resultState').textContent=sourceNote(view,d);
  $('#records').innerHTML=shown.map(row).join('')||(d.partial?'<div class="note">'+tr('No matches in this part of the archive.','காப்பகத்தின் இந்தப் பகுதியில் பொருத்தங்கள் இல்லை.')+'</div>':view==='deadlines'&&showMode==='changed'?'<div class="empty">'+tr('No changed deadline noticed yet. Open tenders are compared every night.','மாற்றப்பட்ட கடைசித் தேதி இதுவரை இல்லை. ஒவ்வொரு இரவும் ஒப்பிடப்படுகிறது.')+'</div>':nothing(nextSteps(view)));
  if(shown.length)$('#records').insertAdjacentHTML('beforeend',nearHtml()+deepButton());
  if(view==='tenders')$('#records').insertAdjacentHTML('beforeend',documentButton());
  const last=Math.max(page+1,Math.ceil(resultTotal/pageSize));
  $('#pagination').innerHTML='<button class="outline" data-page="-1" '+(page===0?'disabled':'')+'>'+tr('Previous','முந்தையது')+'</button><span class="pageno">'+(page+1).toLocaleString('en-IN')+(d.more?'':' / '+last.toLocaleString('en-IN'))+'</span><button class="outline" data-page="1" '+((d.more?!d.cursor:page+1>=last)||(tenderView(view)&&page>=499)?'disabled':'')+'>'+tr('Next','அடுத்தது')+'</button>'}
// One search over all four collections. Stored records appear at once; the shared tender archive fills in when it answers.
async function browseAll(seq){
  const parts=['gos','gazette','documents','tenders','awards'],groups=new Map();$('#pagination').innerHTML='';$('#resultCount').textContent=$('#query').value.trim()?'“'+$('#query').value.trim()+'”':t('all');$('#resultState').textContent='';
  $('#records').innerHTML='<div class="jump" role="group" aria-label="'+tr('Record type','பதிவு வகை')+'">'+parts.map(v=>'<button class="chip c-'+v+'" data-more="'+v+'">'+esc(t(v))+' <b id="n-'+v+'">…</b></button>').join('')+'</div>'+parts.map(v=>'<section class="group" aria-labelledby="h-'+v+'"><div class="sectionheading"><h2 id="h-'+v+'">'+esc(t(v))+'</h2><button class="outline" data-more="'+v+'">'+t('viewall')+'</button></div><div class="recordlist" id="g-'+v+'">'+loading(tenderView(v))+'</div></section>').join('');
  $('#org').value='';$('#bidder').value='';$('#status').value='';$('#department').value='';
  const filled=await Promise.all(parts.map(async v=>{let html,count='—',empty=false;try{const d=await api(request(v,5,0));groups.set(v,d.results||[]);empty=!d.count&&!d.warning&&!d.more;count=(d.count??0).toLocaleString('en-IN')+(d.more?'+':'');html=(d.results||[]).map(row).join('')||(d.partial?'<p class="note">'+tr('Search incomplete. Open this collection to continue.','தேடல் முழுமையடையவில்லை. தொடர இந்தத் தொகுப்பைத் திறக்கவும்.')+'</p>':'<p class="muted">'+tr('No matching records in this source.','இந்த ஆதாரத்தில் பொருந்தும் பதிவு இல்லை.')+'</p>');if(d.warning)html='<p class="note">'+esc(warningText(d.warning))+'</p>'+html;if(d.scope==='recent')count+=' '+tr('recent','சமீபத்தியவை')}catch(e){html='<p class="muted">'+esc(e.message)+'</p>'}
    if(seq!==sequence||currentPage!=='all')return;digestRows(parts.flatMap(k=>groups.get(k)||[]));$('#n-'+v).textContent=count;$('#g-'+v).innerHTML=html;return empty}));
  if(seq===sequence&&currentPage==='all'&&filled.every(Boolean))$('#records').innerHTML=nothing(nextSteps('all'))}
