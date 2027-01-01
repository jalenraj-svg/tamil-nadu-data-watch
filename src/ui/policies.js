// Policy notes and other policy documents: first the years, then the departments of one year in alphabetical order, each with its documents.
// The government's list gives only a year. A year in which the government changed therefore names both, and no document is given to either.
// One AI-made picture for each department, in public/departments/: file name, then what it shows in English and Tamil.
const DEPT_ART={
  'Agriculture - Farmers Welfare':['agriculture','A woman and a man farming in a paddy field','நெல் வயலில் வேலை செய்யும் பெண்ணும் ஆணும்'],
  'Animal Husbandry, Dairying, Fisheries and Fishermen Welfare':['animal-husbandry-fisheries','A woman feeding a cow and a fisher mending a net','பசுவுக்குத் தீவனம் அளிக்கும் பெண்ணும் வலை பின்னும் மீனவரும்'],
  'Artificial Intelligence, Information Technology and Digital Services':['it-digital','Staff with laptops and a tablet helping an elderly man','முதியவருக்கு உதவும் மடிக்கணினி, கைக்கணினியுடன் பணியாளர்கள்'],
  'BC, MBC & Minorities Welfare':['bc-mbc-minorities','College students walking together with books','புத்தகங்களுடன் சேர்ந்து நடக்கும் கல்லூரி மாணவர்கள்'],
  'Co-operation, Food and Consumer Protection':['cooperation-food','A family receiving rice and dal at a ration shop','நியாய விலைக் கடையில் அரிசி, பருப்பு பெறும் குடும்பம்'],
  'Commercial Taxes and Registration':['commercial-taxes-registration','A shopkeeper with a bill and an officer recording a document','ரசீது பார்க்கும் கடைக்காரரும் ஆவணம் பதியும் அலுவலரும்'],
  'Energy':['energy','Line work on a power pole, with solar panels and wind turbines','மின்கம்பப் பணி, சூரியத் தகடுகள், காற்றாலைகள்'],
  'Environment, Climate Change and Forests':['environment-forests','A forest guard, a person planting a sapling and an elephant','வனக் காவலர், மரக்கன்று நடுபவர், யானை'],
  'Finance':['finance','Two officers going through account books','கணக்குப் புத்தகங்களைப் பார்க்கும் இரு அலுவலர்கள்'],
  'Handlooms, Handicrafts, Textiles and Khadi':['handlooms-textiles','Weaving, spinning, silkworm rearing and pottery','நெசவு, நூற்பு, பட்டுப்புழு வளர்ப்பு, மண்பாண்டத் தொழில்'],
  'Health and Family Welfare':['health','A doctor examining a child held by the mother','தாயின் மடியில் உள்ள குழந்தையைப் பரிசோதிக்கும் மருத்துவர்'],
  'Higher Education':['higher-education','Students and a teacher in a laboratory','ஆய்வகத்தில் மாணவர்களும் ஆசிரியரும்'],
  'Highways and Minor Ports':['highways-ports','Road work near a bridge and a harbour','பாலம், துறைமுகம் அருகே சாலைப் பணி'],
  'Hindu Religious and Charitable Endowments':['hrce','Office staff checking account books while meals are served, with a temple beyond','கணக்குப் புத்தகங்களைப் பார்க்கும் பணியாளர்கள், உணவு பரிமாறுதல், பின்னால் கோயில்'],
  'Home, Prohibition and Excise':['home','Police helping at a road crossing, with a firefighter','சாலைக் கடவில் உதவும் காவலர்களும் தீயணைப்பு வீரரும்'],
  'Housing and Urban Development':['housing-urban','A family shown a plan in front of new apartments','புதிய குடியிருப்புகள் முன் வரைபடம் காணும் குடும்பம்'],
  'Human Resources Management':['human-resources','A staff training session and an interview','பணியாளர் பயிற்சியும் நேர்காணலும்'],
  'Industries, Investment Promotion & Commerce':['industries','Engineers and workers in a factory with robotic arms','இயந்திரக் கைகள் உள்ள தொழிற்சாலையில் பொறியாளர்களும் தொழிலாளர்களும்'],
  'Labour Welfare and Skill Development':['labour-skills','Training in electrical work, welding and tailoring','மின்பணி, பற்றவைப்பு, தையல் பயிற்சி'],
  'Law':['law','Lawyers with law books and the scales of justice','சட்டப் புத்தகங்கள், தராசுடன் வழக்கறிஞர்கள்'],
  'Micro, Small and Medium Enterprises':['msme','A small workshop making and packing goods','பொருட்கள் தயாரித்துப் பொதியும் சிறு தொழிற்கூடம்'],
  'Municipal Administration and Water Supply':['municipal-water','Sanitation workers cleaning a street','தெருவைத் தூய்மை செய்யும் தூய்மைப் பணியாளர்கள்'],
  'Natural Resources':['natural-resources','Geologists at a quarry, with a crusher and lorries behind','குவாரியில் புவியியலாளர்கள்; பின்னால் கல் உடைக்கும் இயந்திரம், லாரிகள்'],
  'Planning and Development':['planning','People around a table studying a map','மேசையைச் சுற்றி வரைபடம் ஆராயும் குழு'],
  'Public':['public','Staff helping visitors at an office help desk','அலுவலக உதவி மையத்தில் மக்களுக்கு உதவும் பணியாளர்கள்'],
  'Public (Elections)':['elections','A voter showing an inked finger near a polling queue','வாக்குச்சாவடி வரிசை அருகே மை வைத்த விரலைக் காட்டும் வாக்காளர்'],
  'Public Works':['public-works','Engineers with plans at a building under construction','கட்டுமானத் தளத்தில் வரைபடத்துடன் பொறியாளர்கள்'],
  'Revenue and Disaster Management':['revenue-disaster','Rescuers taking a family to safety by boat in a flood','வெள்ளத்தில் ஒரு குடும்பத்தைப் படகில் மீட்கும் குழு'],
  'Rural Development and Panchayat Raj':['rural-development','A village meeting under a banyan tree','ஆலமரத்தடியில் கிராமக் கூட்டம்'],
  'School Education':['school-education','A teacher with children in a classroom','வகுப்பறையில் மாணவர்களுடன் ஆசிரியர்'],
  'Social Justice':['social-justice','Students with books and a family at their home','புத்தகங்களுடன் மாணவர்களும் தங்கள் வீட்டு வாசலில் ஒரு குடும்பமும்'],
  'Social Welfare and Women Empowerment':['social-welfare','A women’s group making and packing goods','பொருட்கள் தயாரித்துப் பொதியும் மகளிர் குழு'],
  'Special Programme Implementation':['special-programmes','Officers talking with villagers and taking notes','கிராம மக்களிடம் பேசிக் குறிப்பெடுக்கும் அலுவலர்கள்'],
  'Tamil Development and Information':['tamil-information','A scholar with palm-leaf manuscripts, a reporter and a printing room','ஓலைச்சுவடிகளுடன் அறிஞர், செய்தியாளர், அச்சகம்'],
  'Tourism, Culture and Special Initiatives':['tourism-culture','Visitors watching a dancer, with a museum and an excavation behind','நடனம் காணும் சுற்றுலாப் பயணிகள்; பின்னால் அருங்காட்சியகமும் அகழாய்வும்'],
  'Transport':['transport','Passengers boarding a town bus','நகரப் பேருந்தில் ஏறும் பயணிகள்'],
  'Water Resources':['water-resources','Engineers checking a canal sluice beside fields','வயல்களுக்கு அருகே கால்வாய் மதகைப் பார்க்கும் பொறியாளர்கள்'],
  'Welfare of Differently Abled Persons':['disability-welfare','A woman using a wheelchair and a man with an artificial leg with their family at home','வீட்டு முற்றத்தில் சக்கர நாற்காலியில் பெண், செயற்கைக் காலுடன் ஆண், குடும்பத்தினர்'],
  'Youth Welfare and Sports Development':['youth-sports','Young people playing running, hockey, kabaddi, silambam and chess','ஓட்டம், ஹாக்கி, கபடி, சிலம்பம், சதுரங்கம் விளையாடும் இளைஞர்கள்']};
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
