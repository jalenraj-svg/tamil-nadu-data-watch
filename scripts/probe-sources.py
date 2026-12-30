import json,time,re,urllib.request,urllib.parse,urllib.error
B='https://tamil-nadu-data-watch.tndatawatch.workers.dev'
def get(p,h={}):
    t=time.time()
    try:
        r=urllib.request.urlopen(urllib.request.Request(B+p,headers={'User-Agent':'audit',**h}),timeout=60);b=r.read();s=r.status;hd=dict(r.headers)
    except urllib.error.HTTPError as e: b=e.read();s=e.code;hd=dict(e.headers)
    except Exception as e: return 0,str(e).encode(),{},0
    return s,b,hd,round(time.time()-t,2)
def out(*a): print('RESULT|',*a)
s,b,h,t=get('/');out('home headers',{k:v[:200] for k,v in h.items() if k.lower() in('content-security-policy','strict-transport-security','x-content-type-options','referrer-policy','x-frame-options','cache-control','content-encoding','permissions-policy')},len(b),t)
for p in ['/robots.txt','/sitemap.xml','/sitemap-1.xml','/api/health','/api/home','/feed.xml','/rss.xml','/api/export?group=orders&q=school','/api/coverage','/district/madurai','/record/go-pdsi-e-3-2017']:
    s,b,h,t=get(p);txt=b.decode('utf-8','replace')
    extra=re.findall(r'<title>(.*?)</title>|rel="canonical"[^>]*|hreflang="[^"]*"|<html lang="[^"]*"',txt[:4000]) if 'html' in h.get('Content-Type','') else txt[:160]
    out(p,s,len(b),t,h.get('Content-Type','')[:30],extra)
for q in ['school','பள்ளி','drinking water','குடிநீர்','G.O. 32','metro','hospital Madurai','drinking watr salem','anna university','road','zzzqqq']:
    s,b,h,t=get('/api/records?group=orders&limit=5&q='+urllib.parse.quote(q))
    try: j=json.loads(b);out('search',q,s,t,j.get('count'),[r['title'][:60] for r in j.get('results',[])[:2]])
    except Exception: out('search',q,s,t,b[:100])
for p in ['/api/records?dept=Law&limit=1','/api/records?dept=LAW&limit=1','/api/records?dept=Finance&limit=1','/api/records?limit=1','/api/search?status=live&limit=2','/api/awards?limit=2','/api/records?group=orders&q='+urllib.parse.quote('அ'*20),'/api/search?status=live&q='+urllib.parse.quote('குடிநீர் வழங்கல் திட்டப் பணிகள்')]:
    s,b,h,t=get(p);j=b.decode('utf-8','replace');out(p[:60],s,t,len(b),j[:120])
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    br=p.chromium.launch()
    for path in ['/','/?view=gos','/?view=tenders','/?view=districts','/record/go-pdsi-e-3-2017']:
        g=br.new_page(viewport={'width':390,'height':844},is_mobile=True)
        c=g.context.new_cdp_session(g);c.send('Network.enable');c.send('Network.emulateNetworkConditions',{'offline':False,'latency':150,'downloadThroughput':200000,'uploadThroughput':94000});c.send('Emulation.setCPUThrottlingRate',{'rate':4})
        n=[]
        c.on('Network.loadingFinished',lambda e:n.append(e['encodedDataLength']))
        t=time.time();g.goto(B+path,wait_until='load',timeout=90000);g.wait_for_timeout(5000)
        m=g.evaluate("""()=>new Promise(r=>{let l=0,s=0;new PerformanceObserver(e=>e.getEntries().forEach(x=>l=x.startTime)).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(e=>e.getEntries().forEach(x=>{if(!x.hadRecentInput)s+=x.value})).observe({type:'layout-shift',buffered:true});setTimeout(()=>r([Math.round(l),+s.toFixed(3),Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd)]),300)})""")
        out('slow phone',path,'LCPms,CLS,DCLms',m,'requests',len(n),'KB',sum(n)//1000);g.close()
    g=br.new_page(viewport={'width':1280,'height':800});g.goto(B+'/',timeout=60000);g.wait_for_timeout(2000)
    g.keyboard.press('Tab');out('first tab focus',g.evaluate('document.activeElement.outerHTML.slice(0,100)'))
    out('lang attr',g.evaluate('document.documentElement.lang'))
