$('#correctionForm').onsubmit=async e=>{e.preventDefault();let b=$('#correctionSubmit');b.disabled=true;try{const result=await api('/api/corrections',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({record:$('#correctionRef').value,description:$('#correctionDescription').value,evidence:$('#correctionEvidence').value,website:$('#correctionWebsite').value})});$('#correctionResult').textContent=tr('Received for review. Reference: ','மதிப்பாய்வுக்குப் பெறப்பட்டது. எண்: ')+result.id;e.target.reset()}catch(error){$('#correctionResult').textContent=error.message}finally{b.disabled=false}};
$('#language').onclick=()=>{lang=lang==='ta'?'en':'ta';try{localStorage.setItem('tndw-lang',lang)}catch{}applyLanguage();if(currentPage==='detail'){if(currentRecord)renderDetail()}else if(currentPage==='home')showHome();else if(currentPage==='insights')loadInsights();else if(currentPage==='mine')drawMine();else if(currentPage==='numbers')loadNumbers();else if(currentPage==='wanted')loadWanted();else if(currentPage==='rules')loadRules();else if(currentPage==='worldbank')loadWorldBank(true);else if(currentPage==='parliament')loadParliament();else if(currentPage==='policies')loadPolicies();else if(currentPage==='districts')loadDistrict();else if(currentPage==='sources')loadStatus();else if(currentPage==='coverage')loadCoverage();else if(currentPage==='priority')loadPriority();else if(browseViews.includes(currentPage))choose(currentPage,false,true)};
const clearFilters=()=>{HTMLFormElement.prototype.reset.call($('#filters'));for(const id of ['department','org'])$('#'+id).value='';showMode='7'};
$('#filters').onsubmit=e=>{e.preventDefault();for(const i of $$('.combo input'))i.blur();searching=true;document.body.classList.add('searching');page=0;showMode=$('#show').value;visit(listUrl(currentPage));browse();window.scrollTo({top:0,behavior:'instant'})};
$('#recordType').onchange=e=>{choose(e.target.value);syncSearch(true)};$('#show').onchange=()=>$('#filters').requestSubmit();
$('#month').onchange=()=>{if($('#month').value&&!$('#year').value)$('#year').selectedIndex=1};
// The years offered follow the government; a year outside its term is cleared.
$('#gov').onchange=()=>{fillDates(currentPage);syncMore()};$('#more').onclick=()=>syncMore(!$('#filters').classList.contains('open'));$('#filters').addEventListener('change',()=>syncMore());
// One filter less, or other words, for the same list.
function change(set){set();fillDates(currentPage,true);syncCombos();page=0;visit(listUrl(currentPage));browse();$('#resultCount').focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'})}
$('#reset').onclick=()=>{clearFilters();if(currentPage==='awards')$('#status').value='awarded';fillDates(currentPage);syncCombos();page=0;visit(listUrl(currentPage));browse()};
$('#menu').onclick=()=>$('#menu').getAttribute('aria-expanded')==='true'?closeMenu():openMenu();$('#menuClose').onclick=$('#menuShade').onclick=()=>closeMenu();
document.addEventListener('keydown',e=>{if($('#menu').getAttribute('aria-expanded')!=='true')return;if(e.key==='Escape')return closeMenu();if(e.key!=='Tab')return;const all=[...$$('#nav button')],first=all[0],last=all.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}});
window.addEventListener('resize',()=>{if(sideMenu())closeMenu(false)});
$('#placeForm').onsubmit=e=>e.preventDefault();$('#placeChoice').onchange=e=>{if(e.target.value)openPlace(e.target.value)};
$('#searchForm').onsubmit=e=>{e.preventDefault();clearFilters();$('#query').value=$('#globalSearch').value;searching=true;choose(/^[0-9]{4}_[A-Za-z0-9]+_[0-9]+/i.test($('#globalSearch').value.trim())?'tenders':'all')};
$('#openFilters').onclick=()=>{const open=$('#filters').hidden;syncSearch(open)};$('#clearSearch').onclick=()=>{searching=false;document.body.classList.remove('searching');$('#reset').onclick()};
$('#digest').onclick=()=>shown.length&&copyText(shown.slice(0,12).map(r=>shorten(title(r),200)+'\n'+(r.ref||r.tender_id)+' · '+niceDate(dateOf(r))+(value(r)!=null?' · '+amountLabel(r)+': '+exact(value(r)):'')+(listVerified(r)?'\n'+listVerified(r):'')+'\n'+shareUrl(r)).join('\n\n')||tr('No records found','பதிவுகள் இல்லை'));
document.addEventListener('click',e=>{const el=e.target.closest('button,a');if(!el||el.disabled||minePress(el,e))return;if(el.closest('#preview'))$('#preview').close?.();
  if(el.dataset.record){if(e.ctrlKey||e.metaKey||e.shiftKey||e.button)return;e.preventDefault();detail(el.dataset.record,el.dataset.kind)}
  else if(el.dataset.place!==undefined){if(e.ctrlKey||e.metaKey||e.shiftKey||e.button)return;e.preventDefault();openPlace(el.dataset.place)}
  else if(el.dataset.placelist){clearFilters();searching=true;fillChoices(el.dataset.placelist);$('#district').value=currentPlace;choose(el.dataset.placelist)}
  else if(el.dataset.view&&el.classList.contains('back')&&goBack(el.dataset.view));
  else if(el.dataset.view==='districts')openPlace(null);
  else if(el.dataset.policyyear){if(e.ctrlKey||e.metaKey||e.shiftKey||e.button)return;e.preventDefault();openPolicies(Number(el.dataset.policyyear))}
  else if(el.dataset.view==='policies')openPolicies(el.classList.contains('back')&&currentPage==='detail'?policyYear:null);
  else if(el.dataset.view){const back=el.classList.contains('back')&&el.dataset.view===lastBrowse;if(!back){searching=false;clearFilters()}else searching=!!$('#query').value;if(el.dataset.pick){fillChoices(el.dataset.view);$('#kind').value=el.dataset.pick}choose(el.dataset.view,true,back)}
  else if(el.dataset.more){searching=true;choose(el.dataset.more)}
  else if(el.dataset.drop)change(()=>{if(el.dataset.drop==='show')showMode=$('#show').value='';else $('#'+el.dataset.drop).value='';if(el.dataset.drop==='year')$('#month').value=''})
  else if(el.dataset.download)downloadRecords(el.dataset.download);
  else if(el.dataset.deep!==undefined)deepRun();
  else if(el.dataset.docsearch!==undefined)documentRun(Number(el.dataset.docsearch)||0);
  else if(el.dataset.words)change(()=>{$('#query').value=el.dataset.words})
  else if(el.dataset.query){clearFilters();$('#query').value=el.dataset.query;searching=true;choose('all')}
  else if(el.dataset.page){page=Math.max(0,page+Number(el.dataset.page));visit(listUrl(currentPage));browse();window.scrollTo({top:0,behavior:'smooth'})}});
let embedded=$('#recordData');
async function route(){
  const visit=++sequence,href=location.href;
  const m=location.pathname.match(/^\/record\/(tender\/)?(.+)$/),p=new URLSearchParams(location.search);
  if(m||p.get('record'))named('detail');
  if(m){if(embedded){const x=JSON.parse(embedded.textContent);embedded.remove();embedded=null;currentRecord=x.record;currentKind=x.kind;choose('detail',false);return renderDetail()}return detail(decodeURIComponent(m[2]),m[1]?'tender':'go',false)}
  const at=location.pathname.match(/^\/district(?:\/([a-z-]+))?\/?$/);if(at){named('districts');return openPlace(at[1]?placeOf(at[1]):null,false)}
  if(p.get('record'))return detail(p.get('record'),p.get('type')||'go',false);
  if(p.get('view')==='policies'){named('policies');return openPolicies(/^(19|20)\d\d$/.test(p.get('year')||'')?Number(p.get('year')):null,false)}
  const view=[...browseViews,'mine','coverage','insights','numbers','wanted','rules','parliament','worldbank','priority','sources','corrections'].includes(p.get('view'))?p.get('view'):'home';named(view);
  if(browseViews.includes(view)){if(!home){for(const id of PAGES)$('#'+id).hidden=id!=='browse';$('#browseTitle').textContent=t(view);$('#records').innerHTML=loading(tenderView(view))}if(!tenderView(view)){
      await loadHome();
      if(visit!==sequence||location.href!==href)return;
    }
    clearFilters();if(p.has('show'))showMode=p.get('show')==='open'?'':p.get('show');if(tenderView(view))fillOrgs();else fillDepartments(view);fillDates(view);fillGovernments(view);fillChoices(view);
    for(const [k,id] of Object.entries(FIELDS)){const el=$('#'+id),v=p.get(k)||'';if(id==='department'&&v&&![...el.options].some(o=>o.value===v))el.add(new Option(deptLabel(v),v));if(id==='year'&&/^(18|19|20)\d\d$/.test(v)&&![...el.options].some(o=>o.value===v))el.add(new Option(v,v));el.value=v;if(el.selectedIndex===-1)el.value=''}
    page=Math.max(0,(Number(p.get('page'))||1)-1);searching=!!(p.get('q')||p.get('dept')||p.get('org')||p.get('gov')||p.get('district')||p.get('sector'));return choose(view,false,true)}
  choose(view,false)}
$('#saveSearch').onclick=()=>{const s=searchNow();readMine();const i=mine.searches.findIndex(x=>x.u===s.u);if(i>=0)mine.searches.splice(i,1);else{mine.searches.unshift(s);mine.searches.length=Math.min(mine.searches.length,MINE_MAX.searches)}saveMine();syncListTools();toast(i>=0?tr('Removed','நீக்கப்பட்டது'):tr('Saved. Find it in My Data Watch.','சேமிக்கப்பட்டது. “என் டேட்டா வாட்ச்” பகுதியில் காணலாம்.'))};
$('#compactList').onclick=()=>{readMine();mine.prefs.compact=!mine.prefs.compact;saveMine();applyPrefs();syncListTools()};
for(const id of ['query','globalSearch'])$('#'+id).addEventListener('focus',()=>{if($('#suggestions').dataset.lang!==lang){$('#suggestions').dataset.lang=lang;fillSuggestions()}});
$('#toTop').onclick=()=>{window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});$('#main').querySelector('section:not([hidden]) button')?.focus({preventScroll:true})};
window.addEventListener('scroll',()=>{const far=window.scrollY>1200;if($('#toTop').hidden===far)$('#toTop').hidden=!far},{passive:true});
$('#preview').addEventListener('click',e=>{if(e.target===$('#preview'))$('#preview').close()});
window.addEventListener('offline',()=>keptNotice());window.addEventListener('online',()=>{$('#offline').hidden=true});if(navigator.onLine===false)keptNotice();
applyPrefs();markVisit();
// A local copy of the site is always read anew; the published one may be opened without a connection.
if('serviceWorker' in navigator&&(!/^(localhost|127\.)/.test(location.hostname)||/[?&]sw=1/.test(location.search)))window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
window.addEventListener('popstate',e=>{leavePage();enter(e.state);route()});window.addEventListener('resize',fitHeading);enter(history.state,true);applyLanguage();loadHome();route();
