// Where the reader was. Each entry of the browser's history has a number of its own; its place on the page is kept under that number for this tab
// only, so that Back, Forward and a refresh return to the same line. A list also keeps its loaded records, and returns without asking again.
const KEPT='tndw-places',PLACES_MAX=60,LISTS_MAX=8,LIST_AGE=15*60000;
let places={},restoring=null,left=false,entry={k:0,d:0,v:null,l:null},placeTimer=0,entryUrl=location.href;const lists=new Map();
try{history.scrollRestoration='manual'}catch{}
try{const x=JSON.parse(sessionStorage.getItem(KEPT)||'{}');if(x&&typeof x==='object'&&!Array.isArray(x))places=x}catch{}
const newKey=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
// The first record in view, with its distance from the top: text above it may have another height when it is drawn again.
function readPlace(){
  const y=Math.round(window.scrollY),p={y};
  if(y>0){const seen={};for(const a of $('#main').querySelectorAll('[data-record]')){const id=a.dataset.record,n=seen[id]=(seen[id]||0)+1,b=a.getBoundingClientRect();if(b.height&&b.top>=60){p.r=id;p.n=n;p.o=Math.round(b.top);break}}
    const open=[...$('#main').querySelectorAll('details')].map((d,i)=>d.open&&d.offsetParent?i:-1).filter(i=>i>=0);if(open.length)p.s=open.slice(0,30)}
  return p;
}
function storePlaces(){const keys=Object.keys(places);for(const k of keys.slice(0,Math.max(0,keys.length-PLACES_MAX)))delete places[k];try{sessionStorage.setItem(KEPT,JSON.stringify(places))}catch{}}
function savePlace(store=true){clearTimeout(placeTimer);placeTimer=0;if(restoring||left||!entry.k)return;const p=readPlace();delete places[entry.k];places[entry.k]=p;if(store)storePlaces()}
// Before the page changes, while the old one still stands.
function leavePage(){
  if(left||restoring)return;savePlace();
  if(browseViews.includes(entry.v)&&entry.v===currentPage&&!$('#browse').hidden&&$('#records').querySelector('[data-record]')&&!$('#records').querySelector('.skeleton')){
    lists.delete(entry.k);lists.set(entry.k,{at:Date.now(),lang,view:entry.v,url:entryUrl,records:$('#records').innerHTML,count:$('#resultCount').innerHTML,state:$('#resultState').innerHTML,pages:$('#pagination').innerHTML,shown,resultTotal,pageSize,cursors:{...cursors},cursorFor});
    if(lists.size>LISTS_MAX)lists.delete(lists.keys().next().value)}
  left=true;setTimeout(()=>{left=false});
}
// A new page in the history. "l" is the last page before a record, where the record's own Back button goes.
function visit(url){
  leavePage();const from=entry,record=currentPage==='detail';
  entry={k:newKey(),d:from.d+1,v:currentPage,p:from.v,l:record?(from.v==='detail'?from.l:{d:from.d,v:from.v}):null};
  history.pushState(entry,'',url);entryUrl=location.href;
}
// The list as it was left, for the entry being returned to.
function keptList(view){const x=restoring&&lists.get(entry.k);return x&&x.view===view&&x.lang===lang&&x.url===location.href&&Date.now()-x.at<LIST_AGE?x:null}
function stopRestoring(){restoring=null}
function restorePlace(p){
  const run=restoring={},began=performance.now();let calm=0,opened=false,last=-1;if(!p){p={y:0};opened=true}
  const step=()=>{
    if(restoring!==run)return;const main=$('#main'),waiting=[...main.querySelectorAll('.skeleton')].some(x=>x.offsetParent);
    if(!opened&&!waiting&&p.s){const all=main.querySelectorAll('details');for(const i of p.s)if(all[i]&&!all[i].open)all[i].open=true}if(!waiting)opened=true;
    let y=p.y;if(p.r&&y){let n=0;for(const a of main.querySelectorAll('[data-record]'))if(a.dataset.record===p.r&&++n===p.n){const b=a.getBoundingClientRect();if(b.height)y=Math.round(b.top+window.scrollY-p.o);break}}
    const most=Math.max(0,document.documentElement.scrollHeight-window.innerHeight),to=Math.min(Math.max(0,y),most);
    if(Math.abs(window.scrollY-to)>1)window.scrollTo({top:to,behavior:'instant'});
    calm=!waiting&&(y<=most+1||performance.now()-began>3000)&&to===last?calm+1:0;last=to;
    if(calm>20||performance.now()-began>12000){restoring=null;savePlace();return}
    requestAnimationFrame(step)};
  requestAnimationFrame(step);
}
// The entry the browser has gone to. An address opened for the first time gets its number here.
function enter(state,first=false){
  if(state?.k){entry=state;restorePlace(places[state.k])}
  else{stopRestoring();entry={k:newKey(),d:first?0:entry.d+1,v:null,p:first?null:entry.v,l:null};history.replaceState(entry,'',location.href)}
  entryUrl=location.href;
}
// The view is known only once the address has been read.
function named(view){if(entry.v!==view){entry={...entry,v:view};history.replaceState(entry,'',location.href)}}
// The page's own Back button goes back in the browser's history when the page it names is there, and so keeps Forward working.
function goBack(view){
  const steps=currentPage==='detail'?entry.l?.v===view&&entry.l.d-entry.d:entry.p===view&&-1;
  if(!(steps<0))return false;history.go(steps);return true;
}
for(const kind of ['wheel','touchstart','pointerdown','keydown'])window.addEventListener(kind,stopRestoring,{passive:true,capture:true});
window.addEventListener('scroll',()=>{if(!restoring&&!placeTimer)placeTimer=setTimeout(savePlace,200)},{passive:true});
window.addEventListener('pagehide',()=>savePlace());
