async function copyText(value){try{await navigator.clipboard.writeText(value);toast(tr('Copied','நகலெடுக்கப்பட்டது'))}catch{let x=document.createElement('textarea');x.value=value;document.body.append(x);x.select();document.execCommand('copy');x.remove();toast(tr('Copied','நகலெடுக்கப்பட்டது'))}}
// Pictures: a shared topic illustration or one made for this record, plus the infographic drawn from the record's fields.
// The list is read before a record page is drawn, so that room is kept only for a picture that exists.
let imageList=null,pictures=null;const imagesReady=()=>imageList??=fetch('/images/index.json').then(r=>r.ok?r.json():{}).catch(()=>({})).then(x=>pictures=x);
const pictureOf=r=>cardIllustration(pictures,r);
// Shown where no scene fits the subject: a plain sheet of paper says nothing that could be wrong.
const DOCUMENT_ICON='<svg class="docicon" viewBox="0 0 64 80" width="64" height="80" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"><path d="M6 4h36l16 16v56H6z"/><path d="M42 4v16h16M16 36h32M16 48h32M16 60h20"/></svg>';
const cardSvg=(r,art)=>infographic({...r,...(r.documentRecord?{date:null}:{}),...(hasDept(r)?{}:{department:''}),departmentTa:DEPT_TA[r.department]},lang==='ta',art);
let cardArtWait=null;const cardArtReady=()=>cardArtWait??=new Promise((ok,no)=>{const s=document.createElement('script');s.src='/card-art.js';s.onload=ok;s.onerror=()=>{cardArtWait=null;s.remove();no(Error('Card art did not load'))};document.head.append(s)});
async function artFor(r){const x=cardIllustration(await imagesReady(),r);if(!x?.path)return '';try{const res=await fetch(x.path);if(!res.ok)return '';const b=await res.blob();if(b.size>400000||!/^image\/(?:png|jpeg|webp)$/.test(b.type))return '';return await new Promise(f=>{const q=new FileReader();q.onload=()=>f(q.result);q.onerror=()=>f('');q.readAsDataURL(b)})}catch{return ''}}
async function cardPng(r){await cardArtReady();const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(cardSvg(r,await artFor(r)));await img.decode();const c=document.createElement('canvas');c.width=1080;c.height=1350;const g=c.getContext('2d'),h=img.naturalHeight||1350,k=Math.min(1,1350/h);g.fillStyle='#0e4a35';g.fillRect(0,0,1080,1350);g.drawImage(img,(1080-1080*k)/2,0,1080*k,h*k);return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error('No image')),'image/png'))}
async function showPictures(r){
  const box=$('#infographic');await cardArtReady().catch(()=>{});if(currentRecord!==r||!box.isConnected)return;box.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(cardSvg(r,''));
  const list=await imagesReady(),topic=cardIllustration(list,r),pic=pictureOf(r);if(currentRecord!==r)return;
  if(pic&&$('#art')){$('#art').hidden=false;$('#art').innerHTML='<figure><img src="'+esc(pic.path)+'" width="'+(+pic.width||1200)+'" height="'+(+pic.height||675)+'" loading="lazy" alt="'+esc((lang==='ta'?pic.alt_ta:pic.alt_en)||'')+'"><figcaption>'+tr('Illustration, not a photograph of the work','வரையப்பட்ட படம்; பணியின் புகைப்படம் அல்ல')+'</figcaption></figure>'}
  else if(!r.tender_id&&$('#art')){$('#art').hidden=false;$('#art').innerHTML=DOCUMENT_ICON}
  if(topic?.path){const art=await artFor(r);if(art&&currentRecord===r)box.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(cardSvg(r,art))}}
