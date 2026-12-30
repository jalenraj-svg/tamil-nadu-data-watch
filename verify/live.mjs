const S='https://tamil-nadu-data-watch.tndatawatch.workers.dev',out=x=>console.log('RESULT|'+x);
const a=await fetch(S+'/api/record/go-hhtk-134-e-2026?v=live'),j=await a.json();out('record '+a.status+' story by '+j.story?.by+' checked '+j.story?.checked?.on);
for(const id of ['go-go-ms-199']){const r=await (await fetch(S+'/api/record/'+id)).json();out(id+' story shown: '+!!r.story)}
let r=await fetch(S+'/api/deadlines?q='+encodeURIComponent('சென்னை மாநகராட்சி சாலை பணிகள்'));out('long Tamil deadline search '+r.status+' '+(await r.text()).slice(0,100));
for(let i=0;i<2;i++){r=await fetch(S+'/api/records?kind=go');out('records list '+r.status+' cache '+r.headers.get('cf-cache-status'))}
const codes={},began=Date.now();for(let k=0;k<15;k++){if(k)await new Promise(r=>setTimeout(r,3000));const l=await Promise.all(Array.from({length:30},(_,i)=>fetch(S+'/api/records?q=ww'+k+'x'+i).then(x=>x.status,()=>0)));for(const c of l)codes[c]=(codes[c]||0)+1}out('450 searches in '+Math.round((Date.now()-began)/1000)+'s '+JSON.stringify(codes));
