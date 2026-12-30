# Temporary: one freely licensed photograph, small, to check a drawing against. Printed, not saved.
import urllib.request, urllib.parse, json, base64
UA={'User-Agent':'TamilNaduDataWatch/1.0 (+https://tamil-nadu-data-watch.tndatawatch.workers.dev)'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=60).read()
q=urllib.parse.urlencode({'action':'query','generator':'search','gsrsearch':'Chennai Marina lighthouse filetype:bitmap','gsrnamespace':6,'gsrlimit':8,'prop':'imageinfo','iiprop':'url|extmetadata','iiurlwidth':330,'format':'json'})
p=sorted(json.loads(get('https://commons.wikimedia.org/w/api.php?'+q))['query']['pages'].values(),key=lambda x:x.get('index',0))
n=0
for x in p:
    i=x['imageinfo'][0]; t=x['title']
    if 'lighthouse' not in t.lower() and 'light house' not in t.lower(): continue
    print('OUT|T',n,t,i['extmetadata'].get('LicenseShortName',{}).get('value'))
    try: b=base64.b64encode(get(i['thumburl'])).decode()
    except Exception as e: print('OUT|E',str(e)[:80]); continue
    for k in range(0,len(b),3000): print('OUT|B',n,b[k:k+3000])
    n+=1
    if n==3: break
