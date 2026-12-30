// Questions in Parliament that mention Tamil Nadu (public/data/parliament/questions.json). Subject, ministry, date and the official PDF only.
let parliamentList=null,parliamentShown=50;
const parliamentRow=q=>'<li><a target="_blank" rel="noopener" href="'+href(q.url)+'">'+esc(q.title)+' ↗</a><br><small>'+[niceDate(q.d),q.h==='RS'?tr('Rajya Sabha','மாநிலங்களவை'):tr('Lok Sabha','மக்களவை'),(q.t==='S'?tr('Starred question ','நட்சத்திரக் குறியிட்ட வினா '):tr('Unstarred question ','நட்சத்திரக் குறியிடாத வினா '))+q.no,q.min].filter(Boolean).map(esc).join(' · ')+'</small></li>';
function drawParliament(){
  const words=$('#parliamentQuery').value.trim().toLowerCase().split(/\s+/).filter(Boolean),found=parliamentList.filter(q=>{const text=(q.title+' '+q.min).toLowerCase();return words.every(w=>text.includes(w))});
  $('#parliamentFound').innerHTML=found.length?'<p class="small">'+found.length+' '+tr('questions, newest first','வினாக்கள், புதியவை முதலில்')+'</p><ul class="links">'+found.slice(0,parliamentShown).map(parliamentRow).join('')+'</ul>'+(found.length>parliamentShown?'<button type="button" class="outline" id="parliamentMore">'+tr('Show more','மேலும் காட்டு')+'</button>':''):'<div class="empty">'+tr('No question matches these words.','இச்சொற்களுக்குப் பொருந்தும் வினா இல்லை.')+'</div>';
  const more=$('#parliamentMore');if(more)more.onclick=()=>{parliamentShown+=50;drawParliament()};
}
async function loadParliament(){
  const box=$('#parliamentBody');box.innerHTML=loading(false);
  try{parliamentList??=(await api('/data/parliament/questions.json')).questions}catch(e){box.innerHTML='<div class="empty">'+esc(e.message)+'</div>';return}
  if(currentPage!=='parliament')return;parliamentShown=50;
  box.innerHTML='<p class="note">'+tr('Questions that mention Tamil Nadu or its places, with the Union government’s answers. Rajya Sabha from 2025 and Lok Sabha from 2026, so far. Earlier Lok Sabha questions are still being read, and an answer that only lists Tamil Nadu in a table may be missing. Subjects are in English, as Parliament publishes them.','தமிழ்நாடு அல்லது அதன் ஊர்களைக் குறிப்பிடும் வினாக்களும் ஒன்றிய அரசின் பதில்களும். தற்போது மாநிலங்களவை 2025 முதல், மக்களவை 2026 முதல். முந்தைய மக்களவை வினாக்கள் இன்னும் படிக்கப்பட்டு வருகின்றன; அட்டவணையில் மட்டும் தமிழ்நாடு வரும் பதில்கள் விடுபடலாம். தலைப்புகள் நாடாளுமன்றம் வெளியிட்டபடி ஆங்கிலத்தில் உள்ளன.')+'</p><p class="parliamentfind"><label for="parliamentQuery">'+tr('Search by subject or ministry','தலைப்பு அல்லது அமைச்சகம் மூலம் தேடுக')+'</label> <input id="parliamentQuery" type="search" maxlength="80"></p><div id="parliamentFound"></div>';
  $('#parliamentQuery').oninput=()=>{parliamentShown=50;drawParliament()};drawParliament();
}
