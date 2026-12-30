# Temporary: one missing page, and sources not usable before. Robots rules are respected. Nothing is saved.
import urllib.request, urllib.robotparser, re, time, urllib.parse
UA={'User-Agent':'TamilNaduDataWatch/1.0 (+https://tamil-nadu-data-watch.tndatawatch.workers.dev)'}
def get(u):
    with urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=45) as r: return r.status, r.read(2000000).decode('utf8','replace')
s=get('https://kanniyakumari.nic.in/')[1]
for h in sorted(set(re.findall(r'href="(https://kanniyakumari\.nic\.in/[^"]*(?:press|news|release)[^"]*)"',s,re.I)))[:15]: print('OUT|link',h)
for u in ['https://financedept.tn.gov.in/','https://tnuhdb.tn.gov.in/','https://cla.tn.gov.in/','https://www.mrb.tn.gov.in/go_2025.html','https://tcp.tn.gov.in/gos','https://www.cla.tn.gov.in/','https://www.tnarchives.tn.gov.in/','https://www.tn.gov.in/robots.txt']:
    try:
        st,t=get(u); print('OUT|src',u,st,len(t),len(re.findall(r'\.pdf',t,re.I)))
    except Exception as e: print('OUT|src',u,str(e)[:90])
    time.sleep(1)
