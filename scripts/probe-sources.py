# Temporary: document links on the sub-pages of one site, within its robots rules. Nothing is saved.
import urllib.request, urllib.robotparser, re, html, time, urllib.parse
UA={'User-Agent':'TamilNaduDataWatch/1.0 (+https://tamil-nadu-data-watch.tndatawatch.workers.dev)'}
B='https://civilengghub.in/'
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=60).read().decode('utf8','replace')
rp=urllib.robotparser.RobotFileParser(); rp.parse(get(B+'robots.txt').splitlines())
home=get(B); seen=set(re.findall(r'href=["\']([^"\']+\.pdf)',home,re.I))
pages={urllib.parse.urljoin(B,h) for h in re.findall(r'href=["\']([^"\'#]+)',home) if re.search(r'subcode|buildings|corporation|rural|subbutton|hrs|management|services',h,re.I)}
print('OUT| home pdfs',len(seen),'subpages',len(pages))
for p in sorted(pages):
    if not rp.can_fetch(UA['User-Agent'],p): print('OUT| refused',p); continue
    try: s=get(p)
    except Exception as e: print('OUT|',p,'ERR',str(e)[:80]); continue
    n=[(h,t) for h,t in re.findall(r'<a[^>]+href=["\']([^"\']+\.pdf)["\'][^>]*>(.*?)</a>',s,re.I|re.S) if h not in seen]
    print('OUT| PAGE',p,len(n))
    for h,t in n: seen.add(h); print('OUT|  ',re.sub(r'\s+',' ',html.unescape(re.sub('<[^>]+>',' ',t))).strip()[:90],'|',h.split('uploads/')[-1])
    time.sleep(1)
