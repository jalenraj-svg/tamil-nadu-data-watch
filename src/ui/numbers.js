// Tamil Nadu in numbers: figures printed in national reports, typed once from the page named beside each one (public/data/numbers/tamil-nadu.json).
// No ranking, no other state, no party and no comparison between governments: the reports themselves warn against reading crime figures that way.
async function loadNumbers(){
  const box=$('#numbersBody');box.innerHTML=loading(false);let d;try{d=await api('/data/numbers/tamil-nadu.json')}catch(e){box.innerHTML='<div class="empty">'+esc(e.message)+'</div>';return}if(currentPage!=='numbers')return;
  const n=x=>Number(x).toLocaleString('en-IN');
  box.innerHTML=d.sections.map(s=>'<div class="panel numbers"><h2>'+esc(tr(s.en,s.ta))+'</h2><p class="small">'+esc(tr(s.note,s.noteTa))+'</p><div class="bidtable" tabindex="0" role="region" aria-label="'+esc(tr(s.en,s.ta))+'"><table><thead><tr><th scope="col">'+tr('Subject','பொருள்')+'</th>'+s.years.map(y=>'<th scope="col">'+y+'</th>').join('')+'</tr></thead><tbody>'
    +s.rows.map(r=>'<tr><th scope="row">'+esc(tr(r.en,r.ta))+'<br><a target="_blank" rel="noopener" href="'+href(r.url+'#page='+r.page)+'">'+esc((/^[0-9]/.test(r.table)?tr('Table ','அட்டவணை '):'')+r.table)+', '+tr('PDF page ','PDF பக்கம் ')+r.page+'</a></th>'+r.values.map(v=>'<td>'+n(v)+'</td>').join('')+'</tr>').join('')
    +'</tbody></table></div><p class="small">'+tr('Source: ','ஆதாரம்: ')+esc(tr(s.by,s.byTa))+'</p></div>').join('')
  +reportedHtml(d.reported)
  +'<p class="note">'+tr('Read from these sources on ','இந்த ஆதாரங்களிலிருந்து எடுத்த நாள்: ')+niceDate(d.checked)+'. '+tr('Found a mistake? Tell us on the Corrections page.','பிழை இருந்தால் திருத்தங்கள் பக்கத்தில் தெரிவிக்கவும்.')+'</p>'}
// Figures from news reports stand apart from the printed tables, each with its own label and links. A figure without a published source is never listed.
function reportedHtml(s){
  if(!s)return '';const crore=v=>v==null?null:'₹'+Number(v).toLocaleString('en-IN')+tr(' crore',' கோடி');
  return '<div class="panel numbers"><h2>'+esc(tr(s.en,s.ta))+'</h2><p class="small">'+esc(tr(s.note,s.noteTa))+'</p>'+s.items.map(x=>'<h3>'+esc(tr(x.en,x.ta))+'</h3><p>'+(x.kind==='official'?'<span class="tag">'+tr('Official document','அரசு ஆவணம்')+'</span>':'<span class="tag amber">'+tr('News report, not yet checked with the official table','செய்தி அறிக்கை; அரசு அட்டவணையுடன் இன்னும் சரிபார்க்கப்படவில்லை')+'</span>')+'</p><dl class="keyfacts">'
    +[[tr('Complaints','புகார்கள்'),tr(x.complaints,x.complaintsTa||x.complaints)],[tr('Money reported lost','இழந்ததாகக் கூறப்பட்ட பணம்'),crore(x.lost)],[tr('Frozen in bank accounts','வங்கிக் கணக்குகளில் முடக்கியது'),crore(x.frozen)],[tr('Returned to victims','உரியவருக்குத் திருப்பி அளித்தது'),crore(x.returned)]].filter(r=>r[1]).map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+esc(v)+'</dd></div>').join('')
    +'</dl><p class="small">'+tr('Source: ','ஆதாரம்: ')+esc(tr(x.by,x.byTa))+'. '+x.links.map(l=>'<a target="_blank" rel="noopener" href="'+href(l.url)+'">'+esc(l.name)+'</a>').join(' · ')+'</p>').join('')
  +'<p class="small">'+tr('The Home Ministry’s own table by state could not be opened at its source. When it can be checked, these figures will be confirmed or replaced.','உள்துறை அமைச்சகத்தின் மாநில வாரியான அட்டவணையை மூலத்தில் திறக்க முடியவில்லை. அதைச் சரிபார்க்க முடிந்ததும், இந்த எண்கள் உறுதிசெய்யப்படும் அல்லது மாற்றப்படும்.')+'</p></div>'}
