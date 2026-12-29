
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
  if(!n){box.innerHTML='<div class="placegrid">'+placeList().map(([v,name])=>'<a class="outline" href="'+placeUrl(v)+'" data-place="'+esc(v)+'">'+esc(name)+'</a>').join('')+'</div>';return}
  const parts=placeParts(n),link=location.origin+placeUrl(n),said=placeLabel(n)+': '+tr('tenders, awards and government orders','ஒப்பந்தப்புள்ளிகள், முடிவுகள், அரசாணைகள்');
  box.innerHTML='<p class="placeactions"><a class="outline" target="_blank" rel="noopener" href="https://wa.me/?text='+esc(encodeURIComponent(said+'\n'+link))+'">WhatsApp</a><button type="button" class="outline" id="placeCopy">'+tr('Copy link','இணைப்பை நகலெடு')+'</button><a class="outline" href="/district" data-place="">'+tr('Other districts','பிற மாவட்டங்கள்')+'</a></p>'
  +parts.map(([k,name,,,view])=>'<div class="sectionheading"><h2>'+esc(name)+'</h2><button type="button" class="outline" data-placelist="'+view+'">'+tr('Search more','மேலும் தேடுக')+'</button></div><div class="records" id="place-'+k+'">'+loading(tenderView(view))+'</div>').join('')
  +'<p class="note">'+tr('The tender portal has no district field. A tender is listed here by the office that invited it, so works of state-wide offices can be missing. The lists show the latest entries only; they are not totals.','ஒப்பந்தப்புள்ளித் தளத்தில் மாவட்டத் தகவல் தனியாக இல்லை. ஏலம் கோரிய அலுவலகத்தின் அடிப்படையில் இங்கு பட்டியலிடப்படுகிறது; மாநில அளவிலான அலுவலகங்களின் பணிகள் விடுபடலாம். இவை அண்மைப் பதிவுகள் மட்டுமே; மொத்த எண்ணிக்கை அல்ல.')+'</p>';
  $('#placeCopy').onclick=()=>copyText(link);
  await Promise.all(parts.map(async([k,,url,pick])=>{let html;try{const list=pick((await api(url)).results||[]).slice(0,5);html=list.length?list.map(row).join(''):'<div class="empty">'+tr('Nothing found in the latest entries.','அண்மைப் பதிவுகளில் எதுவும் இல்லை.')+'</div>'}catch{html='<div class="empty">'+tr('This list could not be loaded. Try again in a minute.','இப்பட்டியலை ஏற்ற முடியவில்லை. சிறிது நேரத்தில் முயலவும்.')+'</div>'}
    const at=$('#place-'+k);if(at&&currentPage==='districts'&&currentPlace===n)at.innerHTML=html}))}
function openPlace(n,save=true){currentPlace=n||null;if(n)keepPlace(n);choose('districts',save)}
