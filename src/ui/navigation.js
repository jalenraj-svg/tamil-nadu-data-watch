const PAGES=['home','browse','detail','coverage','priority','districts','insights','numbers','wanted','rules','parliament','worldbank','policies','sources','corrections'];
function choose(view,save=true,keepPage=false){
  closeMenu(false);currentPage=view;const listing=browseViews.includes(view);if(!listing&&view!=='detail')searching=false;
  document.body.dataset.view=view==='detail'?lastBrowse||'home':view;document.body.classList.toggle('searching',searching&&listing);
  for(const id of PAGES)$('#'+id).hidden=id!==(listing?'browse':view);
  markMenu(view);
  if(view!=='detail')document.title=(view==='home'?'':(view==='coverage'?t('coveragenav'):view==='insights'?t('insightshead'):view==='numbers'?t('numbershead'):view==='wanted'?t('wantedhead'):view==='rules'?t('ruleshead'):view==='worldbank'?t('worldbankhead'):view==='parliament'?t('parliamenthead'):view==='sources'?t('sourcehead'):t(view))+' | ')+'Tamil Nadu Data Watch';
  if(view==='home'){showHome();if(save)history.pushState({},'','/')}
  else if(view==='coverage'){loadCoverage();if(save)history.pushState({},'','/?view=coverage')}
  else if(view==='districts'){loadDistrict();if(save)history.pushState({},'',placeUrl(currentPlace))}
  else if(view==='numbers'){loadNumbers();if(save)history.pushState({},'','/?view=numbers')}
  else if(view==='rules'){loadRules();if(save)history.pushState({},'','/?view=rules')}
  else if(view==='wanted'){loadWanted();if(save)history.pushState({},'','/?view=wanted')}
  else if(view==='worldbank'){loadWorldBank();if(save)history.pushState({},'','/?view=worldbank')}
  else if(view==='parliament'){loadParliament();if(save)history.pushState({},'','/?view=parliament')}
  else if(view==='policies'){lastBrowse=view;loadPolicies();if(save)history.pushState({},'',policiesUrl(policyYear))}
  else if(view==='insights'){loadInsights();if(save)history.pushState({},'','/?view=insights')}
  else if(view==='priority'){loadPriority();if(save)history.pushState({},'','/?view=priority')}
  else if(view==='sources'){loadStatus();if(save)history.pushState({},'','/?view=sources')}
  else if(view==='corrections'){if(save)history.pushState({},'','/?view=corrections')}
  else if(listing){
    const tender=tenderView(view);$('#browseTitle').textContent=t(view);$('#browseIntro').textContent=INTRO[view]();lastBrowse=view;if(tender)fillOrgs();else fillDepartments(view);
    $('#monthWrap').hidden=$('#yearWrap').hidden=view==='awards'||view==='deadlines';$('#showWrap').hidden=view!=='deadlines';pageSize=view==='awards'?10:20;
    // Documents are listed by year only. Deadlines come from a list without a district; the tender archive has no sector.
    if(view==='documents'){$('#monthWrap').hidden=true;$('#month').value=''}$('#kindWrap').hidden=!KINDS[view];$('#districtWrap').hidden=view==='deadlines';$('#sectorWrap').hidden=tender||view==='all';fillChoices(view);
    const first={documents:'kindWrap',deadlines:'showWrap',awards:'orgWrap'}[view]||'yearWrap';for(const el of $$('#filters .field,#filters>label'))el.classList.toggle('extra',!['queryWrap','typeWrap',first].includes(el.id));
    $('#deptWrap').hidden=tender||view==='all';$('#orgWrap').hidden=!tender;$('#statusWrap').hidden=!tender||view==='deadlines';$('#bidderWrap').hidden=!tender||view==='deadlines';$('#status').disabled=view==='awards';if(view==='awards')$('#status').value='awarded';else if($('#status').value==='awarded'&&!keepPage)$('#status').value='';
    $('#govWrap').hidden=view==='deadlines';fillGovernments(view);fillDates(view,keepPage);syncCombos();if(!keepPage)page=0;markMenu(view);if(view==='documents'&&$('#kind').value==='audit'){$('#browseTitle').textContent=statusText({documentRecord:true,recordType:'audit'});$('#browseIntro').textContent=tr('Reports of the Comptroller and Auditor General of India on Tamil Nadu since 2009. They examine earlier years, and the findings are the auditor’s. Government replies, where given, are in the reports.','தமிழ்நாடு குறித்த இந்தியக் கணக்குத் தணிக்கைத் தலைவரின் அறிக்கைகள், 2009 முதல். இவை முந்தைய ஆண்டுகளை ஆய்வு செய்கின்றன; கண்டறிதல்கள் தணிக்கையாளருடையவை. அரசின் பதில்கள் இருப்பின் அறிக்கையிலேயே உள்ளன.')}if(save)history.pushState({},'',listUrl(view));browse()}
  window.scrollTo({top:0,behavior:'instant'})}

// The side menu. On a wide screen it always stands at the left; on a phone it slides in over the page and holds the keyboard until it is closed.
const sideMenu=()=>matchMedia('(min-width:1100px)').matches;
function closeMenu(back=true){const m=$('#menu');if(m.getAttribute('aria-expanded')!=='true')return;m.setAttribute('aria-expanded','false');$('#nav').classList.remove('open');$('#menuShade').hidden=true;document.body.classList.remove('menuopen');$('#main').inert=false;if(back)m.focus()}
function openMenu(){$('#menu').setAttribute('aria-expanded','true');$('#nav').classList.add('open');$('#menuShade').hidden=false;document.body.classList.add('menuopen');$('#main').inert=true;($('#nav .active')||$('#menuClose')).focus()}
function markMenu(view){$$('nav button[data-view]').forEach(b=>{const on=b.dataset.view===view&&(view!=='documents'||(b.dataset.pick||'')===($('#kind').value==='audit'?'audit':''));b.classList.toggle('active',on);if(on){b.setAttribute('aria-current','page')}else b.removeAttribute('aria-current')});}
