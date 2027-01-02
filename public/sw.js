// Keeps the last seen pages for reading without a connection. The network always comes first: a kept copy is used only when it cannot be reached,
// and the page then says how old it is. Nothing a reader sends is kept.
const NAME='tndw-1',MAX=80;
self.addEventListener('install',e=>{e.waitUntil(caches.open(NAME).then(c=>c.addAll(['/'])).catch(()=>{}));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(l=>Promise.all(l.filter(k=>k!==NAME).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
const keep=async(req,res)=>{const c=await caches.open(NAME),h=new Headers(res.headers);h.set('x-kept-at',new Date().toISOString());await c.put(req,new Response(await res.blob(),{status:200,headers:h}));const all=await c.keys();for(const k of all.slice(0,Math.max(0,all.length-MAX)))if(new URL(k.url).pathname!=='/')await c.delete(k)};
self.addEventListener('fetch',e=>{
  const req=e.request,u=new URL(req.url);if(req.method!=='GET'||u.origin!==self.location.origin||req.headers.has('range')||/^\/(card|sw\.js|api\/(corrections|partner|priority\/))/.test(u.pathname))return;
  const page=req.mode==='navigate',data=u.pathname.startsWith('/api/'),shell=/\.(js|css|webmanifest)$/.test(u.pathname)||u.pathname==='/logo.webp';if(!page&&!data&&!shell)return;
  e.respondWith((async()=>{
    try{const res=await fetch(req);if(res.ok&&res.type==='basic'&&!/no-store/.test(res.headers.get('cache-control')||''))e.waitUntil(keep(req,res.clone()).catch(()=>{}));return res}
    catch(err){const c=await caches.open(NAME),old=await c.match(req)||(shell?await c.match(req,{ignoreSearch:true}):null)||(page?await c.match('/'):null);if(old){const h=new Headers(old.headers);h.set('x-from-kept','1');return new Response(await old.blob(),{status:200,headers:h})}throw err}
  })());
});
