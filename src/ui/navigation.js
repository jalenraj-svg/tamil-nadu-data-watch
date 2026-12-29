const PAGES=['home','browse','detail','coverage','priority','districts','insights','sources','corrections'];
function choose(view,save=true,keepPage=false){
  currentPage=view;const listing=browseViews.includes(view);if(!listing&&view!=='detail')searching=false;
  document.body.dataset.view=view==='detail'?lastBrowse||'home':view;document.body.classList.toggle('searching',searching&&listing);
  for(const id of PAGES)$('#'+id).hidden=id!==(listing?'browse':view);
  $$('nav button').forEach(b=>{const on=b.dataset.view===view;b.classList.toggle('active',on);if(on){b.setAttribute('aria-current','page');const n=$('#nav');n.scrollLeft=b.offsetLeft-n.offsetLeft-(n.clientWidth-b.offsetWidth)/2}else b.removeAttribute('aria-current')});
  if(view!=='detail')document.title=(view==='home'?'':(view==='coverage'?t('coveragenav'):view==='insights'?t('insightshead'):view==='sources'?t('sourcehead'):t(view))+' | ')+'Tamil Nadu Data Watch';
  if(view==='home'){showHome();if(save)history.pushState({},'','/')}
  else if(view==='coverage'){loadCoverage();if(save)history.pushState({},'','/?view=coverage')}
  else if(view==='districts'){loadDistrict();if(save)history.pushState({},'',placeUrl(currentPlace))}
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
    $('#govWrap').hidden=view==='deadlines';fillGovernments(view);fillDates(view,keepPage);$('#downloads').hidden=view==='all';syncCombos();if(!keepPage)page=0;if(save)history.pushState({},'',listUrl(view));browse()}
  window.scrollTo({top:0,behavior:'instant'})}
