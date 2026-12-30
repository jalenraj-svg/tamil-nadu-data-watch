import urllib.parse,json,subprocess,os,time,urllib.request
from playwright.sync_api import sync_playwright
from PIL import Image
B='https://tamil-nadu-data-watch.tndatawatch.workers.dev'
def j(p):
    t=time.time()
    try:
        r=urllib.request.urlopen(urllib.request.Request(B+p,headers={'User-Agent':'audit'}),timeout=90);x=json.load(r);return r.status,round(time.time()-t,2),x
    except Exception as e: return 0,round(time.time()-t,2),str(e)[:100]
for p in ['/api/tenders?status=live&limit=3','/api/tenders?status=awarded&limit=3&q=madurai','/api/tenders?status=live&q='+urllib.parse.quote('குடிநீர்'),'/api/deep?group=orders&q='+urllib.parse.quote('drinking watr salem'),'/api/records?group=orders&limit=3&q='+urllib.parse.quote('water'),'/api/records?group=orders&limit=3&q=32','/api/records?group=orders&limit=3&q='+urllib.parse.quote('G.O. (Ms) No. 32 Information Technology')]:
    s,t,x=j(p)
    print('RESULT|',p[:70],s,t,(x.get('count'),x.get('warning'),x.get('mode'),[str(r.get('ref'))+' '+str(r.get('title'))[:40] for r in (x.get('results') or [])[:2]]) if isinstance(x,dict) else x)
pages=['/','/?view=tenders','/?view=insights','/?view=numbers','/?view=policies','/district/madurai','/?view=coverage','/record/go-pdsi-e-3-2017']
os.makedirs('shots',exist_ok=True)
with sync_playwright() as p:
    br=p.chromium.launch();files=[]
    for lang in ['en','ta']:
        row=[]
        for i,u in enumerate(pages):
            g=br.new_page(viewport={'width':390,'height':844});g.goto(B+u,timeout=60000);g.wait_for_timeout(2500)
            if lang=='ta':
                g.evaluate("[...document.querySelectorAll('button,a')].find(b=>b.textContent.trim()==='தமிழ்')?.click()");g.wait_for_timeout(2500)
            f=f'shots/{lang}{i}.png';g.screenshot(path=f);row.append(f);g.close()
        sh=Image.new('RGB',(390*4+30,844*2+10),'black')
        for k,f in enumerate(row): sh.paste(Image.open(f),((k%4)*400,(k//4)*854))
        sh.resize((1180,1275)).save(f'audit-{lang}.jpg',quality=80)
subprocess.run("git config user.email bot@example.com; git config user.name probe; git checkout -q --orphan audit-shots; git rm -rfq . ; git add -f audit-en.jpg audit-ta.jpg; git commit -qm shots; git push -qf origin audit-shots",shell=True)
