import json, time, urllib.request
for q in ['bitumen','%22financial+sanction%22']:
    t=time.time(); r=urllib.request.urlopen(urllib.request.Request('https://api.reclaim.city/tenders/v1/search/documents?limit=2&q='+q,headers={'user-agent':'TamilNaduDataWatch/1.0 (public-interest records explorer)'}),timeout=90)
    d=json.load(r); print(q, round(time.time()-t,1),'s', r.headers.get('cache-control'))
    print('top keys', list(d), d.get('count'), str(d.get('next'))[:100])
    for x in d.get('results',[]): print({k:(type(v).__name__, str(v)[:80] if k not in ('excerpt',) else len(str(v))) for k,v in x.items()})
    for x in d.get('results',[])[:1]: print('excerpt sample chars', ''.join('9' if c.isdigit() else c for c in str(x.get('excerpt'))[:200]))
