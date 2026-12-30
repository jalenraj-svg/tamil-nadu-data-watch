from playwright.sync_api import sync_playwright
B='https://tamil-nadu-data-watch.tndatawatch.workers.dev'
with sync_playwright() as p:
    b=p.chromium.launch()
    g=b.new_page(viewport={'width':360,'height':780},is_mobile=True,has_touch=True)
    g.add_init_script("localStorage.setItem('tndw-lang','ta')")
    for u in ['/?view=gos','/district/madurai','/?view=all&q=water','/no-such-page']:
        r=g.goto(B+u+('&' if '?' in u else '?')+'v=171',wait_until='networkidle',timeout=60000); g.wait_for_timeout(3000)
        print('OUT|',u,r.status,'width',g.evaluate('document.documentElement.scrollWidth'))
