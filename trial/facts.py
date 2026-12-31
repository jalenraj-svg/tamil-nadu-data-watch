import urllib.request,urllib.parse,base64,json,time,collections
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'TamilNaduDataWatch/1.0 (public records)'}),timeout=60).read().decode('utf-8','replace')
d=json.loads(get('https://raw.githubusercontent.com/jalenraj-svg/tamil-nadu-data-watch/main/public/dead-links.json'))
years=collections.defaultdict(list)
for v in d.values():
    for p in v:
        a=p.split('/')
        if a[0]=='extraordinary':years[a[1]].append('/'.join(a[1:]))
for y,files in sorted(years.items()):
    u='https://stationeryprinting.tn.gov.in/extra_ordinary_lists.php?id='+urllib.parse.quote(base64.b64encode(y.encode()).decode())
    try:
        h=urllib.parse.unquote(get(u));n=sum(1 for f in files if urllib.parse.unquote(f) in h);print(y,'list opens; still lists',n,'of',len(files))
    except Exception as e:print(y,'FAIL',e)
    time.sleep(3)
