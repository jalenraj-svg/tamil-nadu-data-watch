from playwright.sync_api import sync_playwright
B='https://tamil-nadu-data-watch.tndatawatch.workers.dev'
with sync_playwright() as p:
    b=p.chromium.launch()
    g=b.new_page(viewport={'width':360,'height':780},is_mobile=True,has_touch=True)
    g.add_init_script("localStorage.setItem('tndw-lang','ta')")
    for u in ['/?view=gos','/district/madurai']:
        g.goto(B+u,wait_until='networkidle',timeout=60000); g.wait_for_timeout(2000)
        for r in g.evaluate("""()=>[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>361&&!e.closest('nav,.tablewrap')}).slice(0,25).map(e=>e.tagName+'.'+e.className+' w='+Math.round(e.getBoundingClientRect().width)+' right='+Math.round(e.getBoundingClientRect().right)+' '+(e.children.length?'':e.textContent.slice(0,90)))"""):
            print('OUT|',u,r)
