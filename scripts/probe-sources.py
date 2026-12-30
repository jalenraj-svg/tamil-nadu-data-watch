import time,sys
from playwright.sync_api import sync_playwright
B='https://tamil-nadu-data-watch.tndatawatch.workers.dev'
with sync_playwright() as p:
    g=p.chromium.launch().new_page(viewport={'width':1280,'height':800})
    g.goto(B+'/?view=gos');g.wait_for_timeout(2000)
    g.click('#lang') if g.query_selector('#lang') else g.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()=='தமிழ்').click()")
    g.wait_for_timeout(4000)
    print('RESULT|width',g.evaluate('[document.documentElement.scrollWidth,innerWidth,document.documentElement.clientWidth]'))
    for x in g.evaluate("""(()=>{const w=document.documentElement.clientWidth,out=[];for(const e of document.querySelectorAll('body *')){const r=e.getBoundingClientRect(),s=getComputedStyle(e);if(!r.width)continue;const right=r.left+Math.max(r.width,s.overflowX==='visible'?e.scrollWidth:0);if(right>w+1)out.push([e.tagName,e.id,e.className,Math.round(r.left),Math.round(r.width),e.scrollWidth,s.position,(e.textContent||'').trim().slice(0,40)].join(' ; '))}return out.slice(-10)})()"""):print('RESULT|over',x)
    sys.exit(0)
    for i in range(2):
        t=time.time();r=g.request.get(B+'/api/tender/2026_DSCOC_740613_1',timeout=90000)
        print('RESULT|tender',r.status,round(time.time()-t,1),r.text()[:200])
    g.goto(B+'/record/tender/2026_DSCOC_740613_1');g.wait_for_timeout(40000)
    print('RESULT|page',g.evaluate("document.querySelector('#detail').innerText.slice(0,300).replace(/\\n/g,' / ')"))
