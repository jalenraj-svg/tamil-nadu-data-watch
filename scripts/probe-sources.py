import os,base64,io
from playwright.sync_api import sync_playwright
B='https://tamil-nadu-data-watch.tndatawatch.workers.dev'
P={'home':'/','orders':'/?view=gos','record':'/record/go-pdsi-e-3-2017','tenders':'/?view=deadlines','district':'/district/madurai','policies':'/?view=policies','numbers':'/?view=numbers','coverage':'/?view=coverage','priority':'/?view=priority','menu':'/'}
os.makedirs('shots',exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch()
    for lang in ['en','ta']:
        g=b.new_page(viewport={'width':360,'height':780},device_scale_factor=1,is_mobile=True,has_touch=True)
        g.add_init_script("localStorage.setItem('tndw-lang','%s')"%lang)
        for n,u in P.items():
            try:
                g.goto(B+u,wait_until='networkidle',timeout=60000)
            except Exception as e: print('OUT|',n,lang,str(e)[:150])
            g.wait_for_timeout(1500)
            if n=='menu':
                try: g.get_by_role('button',name='Menu' if lang=='en' else 'பட்டி').first.click(timeout=5000)
                except Exception:
                    try: g.click('#menuButton,[aria-controls="nav"],.menubutton',timeout=5000)
                    except Exception as e: print('OUT| menu',str(e)[:100])
                g.wait_for_timeout(500)
            h=g.evaluate('document.documentElement.scrollHeight')
            g.screenshot(path=f'shots/{n}-{lang}.jpg',type='jpeg',quality=60,full_page=True,clip={'x':0,'y':0,'width':360,'height':min(h,2400)})
            print('OUT|',n,lang,h,g.evaluate('document.documentElement.scrollWidth'))
