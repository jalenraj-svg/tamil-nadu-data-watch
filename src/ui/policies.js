// Policy notes and other policy documents: first the years, then the departments of one year in alphabetical order, each with its documents.
// The government's list gives only a year. A year in which the government changed therefore names both, and no document is given to either.
const deptPicture=d=>{const a=DEPT_ART[d];return a?'<img class="deptpic" src="/departments/'+a[0]+'.webp" srcset="/departments/small/'+a[0]+'.webp 720w, /departments/'+a[0]+'.webp 960w" sizes="(max-width: 640px) 100vw, 260px" width="960" height="540" loading="lazy" decoding="async" alt="'+esc(tr(a[1],a[2]))+'">':''};
let policyYear=null;
const policiesUrl=y=>'/?view=policies'+(y?'&year='+y:''),budgetYear=y=>y+'–'+String(y+1).slice(2);
function openPolicies(y,save=true){policyYear=y;choose('policies',false);if(save)history.pushState({},'',policiesUrl(y))}
// The governments in office at any time from 1 April of the year to 31 March of the next.
const officesInYear=y=>TERMS.filter(x=>x.from<=(y+1)+'-03-31'&&(!x.next||x.next>y+'-04-01'));
const officesHtml=y=>officesInYear(y).map(x=>'<span class="tag">'+esc(termName(x,lang==='ta'))+'</span>').join(' '+tr('then','பின்னர்')+' ');
const policyCount=(n,d)=>tr(n+(n===1?' document':' documents')+' · '+d+(d===1?' department':' departments'),n+' ஆவணங்கள் · '+d+' துறைகள்');
function policyDepartments(list){
  const by=new Map();for(const r of list)(by.get(r.department)||by.set(r.department,[]).get(r.department)).push(r);const note=r=>/^policy note/i.test(r.title)?0:1;
  return [...by].map(([d,docs])=>[deptLabel(d),docs.sort((a,b)=>note(a)-note(b)||a.title.localeCompare(b.title)),d]).sort((a,b)=>a[0].localeCompare(b[0],lang))}
async function loadPolicies(){
  const y=policyYear,box=$('#policiesBody');box.innerHTML=loading(false);
  $('#policiesTitle').textContent=t('policies')+(y?' '+budgetYear(y).replace('–','\u2060–\u2060'):'');document.title=t('policies')+(y?' '+budgetYear(y):'')+' | Tamil Nadu Data Watch';
  let d;try{d=await api('/api/policies'+(y?'?year='+y:''))}catch(e){if(currentPage==='policies'&&policyYear===y)box.innerHTML='<div class="empty">'+esc(e.message)+'</div>';return}
  if(currentPage!=='policies'||policyYear!==y)return;
  if(!y){box.innerHTML='<div class="policyyears">'+d.years.map(x=>'<a class="panel" href="'+policiesUrl(x.year)+'" data-policyyear="'+x.year+'"><h2>'+budgetYear(x.year)+'</h2><p>'+tr('In office: ','ஆட்சி: ')+officesHtml(x.year)+'</p><p class="small">'+policyCount(x.count,x.departments)+'</p></a>').join('')+'</div>'
    +'<p class="note">'+tr('These are the documents on the government’s own lists. For years before 2014–15 only a few are listed, so those years are incomplete.','இவை அரசின் பட்டியல்களில் உள்ள ஆவணங்கள். 2014–15-க்கு முந்தைய ஆண்டுகளில் சில ஆவணங்களே பட்டியலில் உள்ளன; அந்த ஆண்டுகள் முழுமையற்றவை.')+'</p>';return}
  const groups=policyDepartments(d.results);
  box.innerHTML='<p class="placeform"><label for="policySwitch">'+tr('Change year','ஆண்டை மாற்று')+'</label><select id="policySwitch">'+d.years.map(x=>'<option value="'+x.year+'"'+(x.year===y?' selected':'')+'>'+budgetYear(x.year)+'</option>').join('')+'</select></p>'
    +'<p>'+tr('In office: ','ஆட்சி: ')+officesHtml(y)+'</p>'+(officesInYear(y).length>1?'<p class="small">'+tr('The government changed during this year. The official list gives only the year, so we do not say which government issued a document.','இந்த ஆண்டில் ஆட்சி மாறியது. அரசுப் பட்டியலில் ஆண்டு மட்டுமே உள்ளதால், எந்த ஆட்சி எந்த ஆவணத்தை வெளியிட்டது என்று நாங்கள் குறிப்பிடவில்லை.')+'</p>':'')
    +(groups.length?'<p class="small">'+policyCount(d.results.length,groups.length)+'</p><div class="policylist">'+groups.map(([name,docs,d])=>'<section class="panel">'+deptPicture(d)+'<div><h2>'+esc(name)+'</h2><ul class="links">'+docs.map(r=>'<li><a href="/record/'+encodeURIComponent(r.id)+'" data-record="'+esc(r.id)+'" data-kind="go">'+esc(r.title)+'</a> <a class="outline" target="_blank" rel="noopener" href="'+href(r.source)+'" aria-label="'+esc(tr('Official PDF: ','அதிகாரப்பூர்வ PDF: ')+r.title)+'">'+tr('Official PDF ↗','அதிகாரப்பூர்வ PDF ↗')+'</a></li>').join('')+'</ul></div></section>').join('')+'</div><p class="note">'+tr('The department pictures are illustrations made with AI. They do not show real people, places or events.','துறைப் படங்கள் செயற்கை நுண்ணறிவால் (AI) வரையப்பட்ட விளக்கப்படங்கள். அவை உண்மையான நபர்களையோ இடங்களையோ நிகழ்வுகளையோ காட்டவில்லை.')+'</p>'
      :'<div class="empty">'+tr('No policy document is listed for this year.','இந்த ஆண்டுக்குக் கொள்கை ஆவணம் பட்டியலில் இல்லை.')+'</div>');
  $('#policySwitch').onchange=e=>openPolicies(Number(e.target.value))}
