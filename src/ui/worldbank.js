// Contracts signed in World Bank projects named after Tamil Nadu (public/data/worldbank/contracts.json). Kept apart from tender awards and never added to them.
let worldBank=null,worldBankShown=50;
const usd=n=>'US$ '+Math.round(n).toLocaleString('en-IN');
const worldBankRow=c=>'<li><strong'+' lang="en">'+esc(c.title||c.ref||c.no)+'</strong><br><span lang="en">'+esc(c.by.join(' + '))+'</span><br><small>'+[tr('Signed ','கையெழுத்தானது ')+niceDate(c.d),usd(c.usd),tr('World Bank contract ','உலக வங்கி ஒப்பந்த எண் ')+c.no,c.ref].filter(Boolean).map(esc).join(' · ')+'</small></li>';
function drawWorldBank(){
  const words=$('#worldbankQuery').value.trim().toLowerCase().split(/\s+/).filter(Boolean),found=worldBank.contracts.filter(c=>{const text=(c.title+' '+c.by.join(' ')+' '+c.project+' '+c.ref+' '+c.no).toLowerCase();return words.every(w=>text.includes(w))});
  const sum={};for(const c of found)sum[c.project]=(sum[c.project]||0)+1;const top=Object.entries(sum).sort((a,b)=>b[1]-a[1]);
  $('#worldbankFound').innerHTML=found.length?(top.length<2?'':'<div class="panel ministries"><h2>'+tr('Contracts by project, in this list','இப்பட்டியலில் திட்டவாரியான ஒப்பந்தங்கள்')+'</h2><ul>'+top.map(([p,n])=>'<li><button type="button" data-project="'+esc(p)+'"><span lang="en">'+esc(p)+'</span><strong>'+n+'</strong>'+bar(n,top[0][1],'')+'</button></li>').join('')+'</ul></div>')+'<p class="small">'+found.length+' '+tr('contracts, newest first','ஒப்பந்தங்கள், புதியவை முதலில்')+'</p><ul class="links">'+found.slice(0,worldBankShown).map(worldBankRow).join('')+'</ul>'+(found.length>worldBankShown?'<button type="button" class="outline" id="worldbankMore">'+tr('Show more','மேலும் காட்டு')+'</button>':''):'<div class="empty">'+tr('No contract matches these words.','இச்சொற்களுக்குப் பொருந்தும் ஒப்பந்தம் இல்லை.')+'</div>';
  for(const b of $('#worldbankFound').querySelectorAll('[data-project]'))b.onclick=()=>{$('#worldbankQuery').value=b.dataset.project;worldBankShown=50;drawWorldBank();$('#worldbankQuery').focus()};
  const more=$('#worldbankMore');if(more)more.onclick=()=>{worldBankShown+=50;drawWorldBank()};
}
async function loadWorldBank(keep=false){
  document.title=t('worldbankhead')+' | Tamil Nadu Data Watch';
  const query=keep?$('#worldbankQuery')?.value||'':'';
  const box=$('#worldbankBody');box.innerHTML=loading(false);
  try{worldBank??=await api('/data/worldbank/contracts.json')}catch(e){box.innerHTML='<div class="empty">'+esc(e.message)+'</div>';return}
  if(currentPage!=='worldbank')return;if(!keep)worldBankShown=50;
  box.innerHTML='<p class="note">'+tr('Contracts with firms of at least US$ 100,000 in World Bank projects named after Tamil Nadu, signed from July 2019. The amount is the contract commitment in US dollars as the World Bank publishes it: it is not a rupee award value and not money spent. Some of these contracts may also appear among tender awards; the two are not added together. Borrowers enter these details and the World Bank does not guarantee them.','தமிழ்நாட்டின் பெயரிலுள்ள உலக வங்கித் திட்டங்களில் நிறுவனங்களுடன் 2019 ஜூலை முதல் கையெழுத்தான, குறைந்தது 1,00,000 அமெரிக்க டாலர் மதிப்புள்ள ஒப்பந்தங்கள். தொகை, உலக வங்கி வெளியிட்டபடி அமெரிக்க டாலரில் உள்ள ஒப்பந்த உறுதித் தொகை: அது ரூபாயில் வழங்கப்பட்ட ஒப்பந்த மதிப்போ செலவான பணமோ அல்ல. இவற்றில் சில, டெண்டர் ஒப்பந்த முடிவுகளிலும் இருக்கலாம்; இரண்டும் கூட்டப்படுவதில்லை. விவரங்களைக் கடன் பெறுவோர் பதிவிடுகின்றனர்; உலக வங்கி அவற்றுக்கு உத்தரவாதம் தருவதில்லை.')+'</p><p class="small">'+tr('Data of ','தரவு தேதி: ')+esc(niceDate(worldBank.asOf))+' · <a target="_blank" rel="noopener" href="https://financesone.worldbank.org/d/DS00005">'+tr('World Bank source','உலக வங்கி ஆதாரம்')+' ↗</a> · CC BY 4.0</p><p class="parliamentfind"><label for="worldbankQuery">'+tr('Search by work, firm or project','பணி, நிறுவனம் அல்லது திட்டம் மூலம் தேடுக')+'</label> <input id="worldbankQuery" type="search" maxlength="120"></p><div id="worldbankFound"></div>';
  $('#worldbankQuery').value=query;
  $('#worldbankQuery').oninput=()=>{worldBankShown=50;drawWorldBank()};drawWorldBank();
}
