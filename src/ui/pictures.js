async function copyText(value){try{await navigator.clipboard.writeText(value);toast(tr('Copied','நகலெடுக்கப்பட்டது'))}catch{let x=document.createElement('textarea');x.value=value;document.body.append(x);x.select();document.execCommand('copy');x.remove();toast(tr('Copied','நகலெடுக்கப்பட்டது'))}}
// Pictures: a shared topic illustration or one made for this record, plus the infographic drawn from the record's fields.
let imageList=null;const imagesReady=()=>imageList??=fetch('/images/index.json').then(r=>r.ok?r.json():{}).catch(()=>({}));
const cardSvg=(r,art)=>infographic({...r,departmentTa:DEPT_TA[r.department]},lang==='ta',art);
async function artFor(r){const x=(await imagesReady()).topics?.[topicOf(r)[0]];if(!x?.path)return '';try{const b=await (await fetch(x.path)).blob();if(b.size>400000)return '';return await new Promise(f=>{const q=new FileReader();q.onload=()=>f(q.result);q.onerror=()=>f('');q.readAsDataURL(b)})}catch{return ''}}
async function cardPng(r){const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(cardSvg(r,await artFor(r)));await img.decode();const c=document.createElement('canvas');c.width=1080;c.height=1350;c.getContext('2d').drawImage(img,0,0,1080,1350);return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error('No image')),'image/png'))}
async function showPictures(r){
  const box=$('#infographic');box.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(cardSvg(r,''));
  const list=await imagesReady(),own=list.records?.[rid(r)],topic=list.topics?.[topicOf(r)[0]],pic=own?.path&&(!own.rev||own.rev===(r.rev||revision(r)))?own:topic;if(currentRecord!==r)return;
  if(pic?.path&&$('#art'))$('#art').innerHTML='<figure><img src="'+esc(pic.path)+'" width="'+(+pic.width||1200)+'" height="'+(+pic.height||675)+'" loading="lazy" alt="'+esc((lang==='ta'?pic.alt_ta:pic.alt_en)||'')+'"><figcaption>'+tr('Illustration, not a photograph of the work','விளக்கப்படம்; பணியின் புகைப்படம் அல்ல')+'</figcaption></figure>';
  if(topic?.path){const art=await artFor(r);if(art&&currentRecord===r)box.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(cardSvg(r,art))}}
