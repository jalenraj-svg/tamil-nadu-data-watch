import re, urllib.request
def get(u):
    try:
        with urllib.request.urlopen(urllib.request.Request(u,headers={'user-agent':'TamilNaduDataWatch/1.0 (public-interest records; +https://tamil-nadu-data-watch.tndatawatch.workers.dev)'}),timeout=60) as r: return r.status, r.geturl(), r.read(4000000).decode('utf8','replace')
    except Exception as e: return getattr(e,'code',0), str(e)[:200], ''
print(get('https://cag.gov.in/robots.txt'))
for u in ('https://cag.gov.in/en/audit-report?state%5B0%5D=88','https://cag.gov.in/en/audit-report?state%5B0%5D=88&page=12'):
    s,w,t=get(u); print('=====',s,w,len(t)); i=t.find('showing'); b=t[max(0,i-200):]; b=re.sub(r'<(script|style|svg)\b.*?</\1>','',b,flags=re.S); print(re.sub(r'\s+',' ',b)[:9000])
