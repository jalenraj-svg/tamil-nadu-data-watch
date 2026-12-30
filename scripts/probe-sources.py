import re,urllib.request,html
B='https://www.tn.gov.in/'
def get(u):
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'TamilNaduDataWatch/1.0 (public-interest records explorer)'}),timeout=60)
        return r.status,r.read().decode('utf-8','replace')
    except Exception as e: return 0,str(e)[:150]
text=lambda h:re.sub(r'\s+',' ',html.unescape(re.sub(r'<script[\s\S]*?</script>|<style[\s\S]*?</style>|<!--[\s\S]*?-->|<[^>]+>',' ',h)))
for p in ['termsofuse.php','privacy.php','copyright.php','robots.txt']:
    s,h=get(B+p);t=text(h)
    hits=[t[max(0,m.start()-150):m.start()+350] for m in re.finditer(r'reproduc|copyright|automat|scrap',t,re.I)][:3]
    print('RESULT|',p,s,len(t),hits)
s,h=get(B+'circular_notifications_dept_list.php')
links=sorted(set(html.unescape(x) for x in re.findall(r'href=["\'](circular_and_notifications\.php\?[^"\']+)',h)))
print('RESULT| directory',s,links)
for l in links:
    s,h=get(B+l.replace(' ','%20'))
    years=sorted(set(html.unescape(x) for x in re.findall(r'href=["\']([^"\']*circular_and_notifications\.php\?dep_id=[^"\']+year=[^"\']+)',h)))
    docs=len(re.findall(r'department_doc\.png',h))
    print('RESULT| list',l,s,'docs',docs,'none' if 'No Data Found' in h else '','years',len(years),years[:40])
