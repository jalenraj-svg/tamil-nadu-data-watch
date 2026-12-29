
// One page for each district: tenders that close soon, the newest ones, recent awards, orders and Gazette notices that name it.
let currentPlace=null;
const PLACE_KEY='tndw-district',placeLabel=n=>tr(n,DISTRICT_NAMES.find(d=>d[0]===n)?.[1]||n),placeUrl=n=>'/district'+(n?'/'+placeSlug(n):'');
const keepPlace=n=>{try{localStorage.setItem(PLACE_KEY,n)}catch{}},keptPlace=()=>{try{const n=localStorage.getItem(PLACE_KEY);return DISTRICTS.some(d=>d[0]===n)?n:null}catch{return null}};
const placeList=()=>DISTRICT_NAMES.map(([en,ta])=>[en,tr(en,ta)]).sort((a,b)=>a[1].replace(/^The /,'').localeCompare(b[1].replace(/^The /,''),lang));
function fillPlaces(){const s=$('#placeChoice');s.innerHTML='<option value="">'+tr('Choose a district','மாவட்டத்தைத் தேர்ந்தெடுக்கவும்')+'</option>'+placeList().map(([v,n])=>'<option value="'+esc(v)+'">'+esc(n)+'</option>').join('');s.value=keptPlace()||''}
// Each part loads by itself, so that a slow archive does not hold back the rest.
function placeParts(n){const d=encodeURIComponent(n),mine=l=>l.filter(r=>ofDistrict(r,n)&&!dateConflict(r));return [
  ['soon',tr('Closing soon','விரைவில் முடிபவை'),'/api/tenders?status=live&sort=closing_asc&limit=50&district='+d,l=>mine(l).filter(r=>closesIn(r.closing_at)!==tr('Closed','முடிந்தது')),'tenders'],
  ['new',tr('Newest tenders','புதிய ஒப்பந்தப்புள்ளிகள்'),'/api/tenders?status=live&limit=50&district='+d,mine,'tenders'],
  ['awards',tr('Recent contract awards','அண்மை ஒப்பந்த முடிவுகள்'),'/api/tenders?status=awarded&recent=1&limit=10&district='+d,mine,'awards'],
  ['orders',tr('Government orders','அரசாணைகள்'),'/api/records?group=orders&limit=5&district='+d,l=>l,'gos'],
  ['gazette',tr('Gazette notices','அரசிதழ் அறிவிப்புகள்'),'/api/records?group=gazette&limit=5&district='+d,l=>l,'gazette']]}
async function loadDistrict(){
  const n=currentPlace,box=$('#districtBody');
  $('#districtTitle').textContent=n?placeLabel(n):tr('Records by district','மாவட்ட வாரியாகப் பதிவுகள்');
  $('#districtIntro').textContent=n?tr('Tenders and awards whose inviting office is in this district, and orders and Gazette notices that name it.','இம்மாவட்ட அலுவலகங்கள் கோரிய ஒப்பந்தப்புள்ளிகள், முடிவுகள்; மாவட்டத்தின் பெயரைக் குறிப்பிடும் அரசாணைகள், அரசிதழ் அறிவிப்புகள்.'):tr('Choose one of the 38 districts.','38 மாவட்டங்களில் ஒன்றைத் தேர்ந்தெடுக்கவும்.');
  document.title=(n?placeLabel(n):tr('Districts','மாவட்டங்கள்'))+' | Tamil Nadu Data Watch';
  if(!n){box.innerHTML='<div class="placegrid">'+placeList().map(([v,name])=>'<a class="outline" href="'+placeUrl(v)+'" data-place="'+esc(v)+'">'+esc(name)+'</a>').join('')+'</div><div id="placeLocal"></div>';const h=await localHtml(null),at=$('#placeLocal');if(at&&currentPage==='districts'&&!currentPlace)at.innerHTML=h;return}
  const parts=placeParts(n),link=location.origin+placeUrl(n),said=placeLabel(n)+': '+tr('tenders, awards and government orders','ஒப்பந்தப்புள்ளிகள், முடிவுகள், அரசாணைகள்');
  box.innerHTML='<p class="placeactions"><a class="outline" target="_blank" rel="noopener" href="https://wa.me/?text='+esc(encodeURIComponent(said+'\n'+link))+'">WhatsApp</a><button type="button" class="outline" id="placeCopy">'+tr('Copy link','இணைப்பை நகலெடு')+'</button><a class="outline" href="/district" data-place="">'+tr('Other districts','பிற மாவட்டங்கள்')+'</a></p>'
  +parts.map(([k,name,,,view])=>'<div class="sectionheading"><h2>'+esc(name)+'</h2><button type="button" class="outline" data-placelist="'+view+'">'+tr('Search more','மேலும் தேடுக')+'</button></div><div class="records" id="place-'+k+'">'+loading(tenderView(view))+'</div>').join('')
  +'<div id="placeLocal"></div><p class="note">'+tr('The tender portal has no district field. A tender is listed here by the office that invited it, so works of state-wide offices can be missing. The lists show the latest entries only; they are not totals.','ஒப்பந்தப்புள்ளித் தளத்தில் மாவட்டத் தகவல் தனியாக இல்லை. ஏலம் கோரிய அலுவலகத்தின் அடிப்படையில் இங்கு பட்டியலிடப்படுகிறது; மாநில அளவிலான அலுவலகங்களின் பணிகள் விடுபடலாம். இவை அண்மைப் பதிவுகள் மட்டுமே; மொத்த எண்ணிக்கை அல்ல.')+'</p>';
  $('#placeCopy').onclick=()=>copyText(link);
  localHtml(n).then(h=>{const at=$('#placeLocal');if(at&&currentPage==='districts'&&currentPlace===n)at.innerHTML=h});
  await Promise.all(parts.map(async([k,,url,pick])=>{let html;try{const list=pick((await api(url)).results||[]).slice(0,5);html=list.length?list.map(row).join(''):'<div class="empty">'+tr('Nothing found in the latest entries.','அண்மைப் பதிவுகளில் எதுவும் இல்லை.')+'</div>'}catch{html='<div class="empty">'+tr('This list could not be loaded. Try again in a minute.','இப்பட்டியலை ஏற்ற முடியவில்லை. சிறிது நேரத்தில் முயலவும்.')+'</div>'}
    const at=$('#place-'+k);if(at&&currentPage==='districts'&&currentPlace===n)at.innerHTML=html}))}
// Notices on the districts' own websites (scripts/district-notices.py, twice a day, one static file). Small works advertised there and in newspapers
// are not always on the e-tender portal.
let localNotices=null;
const localList=()=>localNotices??=api('/data/notices/districts.json').then(d=>{if(!Array.isArray(d.notices))throw Error('No notices');return d.notices}).catch(e=>{localNotices=null;throw e});
const indiaDay=()=>new Date(Date.now()+19800000).toISOString().slice(0,10),openNotice=n=>!n.to||n.to>=indiaDay();
const localRow=(n,all)=>'<li>'+(n.seen>=new Date(Date.now()+19800000-2*86400000).toISOString().slice(0,10)&&n.from&&n.from>=new Date(Date.now()+19800000-2*86400000).toISOString().slice(0,10)?'<span class="tag new">'+tr('New','புதியது')+'</span> ':'')+'<strong>'+esc(n.title)+'</strong>'+(n.about&&n.about.length<260?'<br><small>'+esc(n.about)+'</small>':'')+'<br><small>'+[all?placeLabel(n.d):'',n.from?tr('Published ','வெளியீடு ')+niceDate(n.from):'',n.to?tr('Closes ','கடைசி நாள் ')+niceDate(n.to):tr('No closing date given','கடைசி நாள் குறிப்பிடப்படவில்லை'),n.portal?tr('Bids on the e-tender portal','ஏலம் மின்-ஒப்பந்தப்புள்ளித் தளத்தில்'):''].filter(Boolean).map(esc).join(' · ')+'</small><br><a target="_blank" rel="noopener" href="'+href(n.url)+'">'+tr('Open the notice','அறிவிப்பைத் திறக்க')+'</a></li>';
async function localHtml(name){let list;try{list=(await localList()).filter(n=>openNotice(n)&&(!name||n.d===name))}catch{return ''}
  return '<div class="panel"><h2>'+tr('On the district websites','மாவட்ட இணையதளங்களில்')+'</h2>'+(list.length?'<ol class="notices">'+list.map(n=>localRow(n,!name)).join('')+'</ol>':'<p>'+tr('No open tender notice on this district’s website.','இம்மாவட்ட இணையதளத்தில் திறந்த ஒப்பந்தப்புள்ளி அறிவிப்பு இல்லை.')+'</p>')
  +'<p class="small">'+tr('Open notices from the official websites of 36 districts, read twice a day. Such small works are often advertised in newspapers and may not be on the e-tender portal. Titles are as the office wrote them.','36 மாவட்டங்களின் அதிகாரப்பூர்வ இணையதளங்களில் உள்ள திறந்த அறிவிப்புகள்; நாளுக்கு இருமுறை படிக்கப்படுகின்றன. இத்தகைய சிறு பணிகள் செய்தித்தாள்களில் விளம்பரப்படுத்தப்படலாம்; மின்-ஒப்பந்தப்புள்ளித் தளத்தில் இல்லாமல் இருக்கலாம்.')+'</p>'
  +'<p><strong>'+tr('Saw a tender in a newspaper that is missing here?','செய்தித்தாளில் பார்த்த ஒப்பந்தப்புள்ளி இங்கு இல்லையா?')+'</strong> '+tr('Send us the office, the tender number, the closing date and the newspaper’s name and date. We look for the official notice before listing it.','அலுவலகம், ஒப்பந்தப்புள்ளி எண், கடைசி நாள், செய்தித்தாளின் பெயர், தேதி ஆகியவற்றை அனுப்பவும். அதிகாரப்பூர்வ அறிவிப்பைக் கண்டறிந்த பின்னரே பட்டியலிடுவோம்.')+'</p><p><button type="button" class="outline" data-view="corrections">'+tr('Tell us about it','எங்களுக்குத் தெரிவிக்க')+'</button></p></div>'}
function openPlace(n,save=true){currentPlace=n||null;if(n)keepPlace(n);choose('districts',save)}
