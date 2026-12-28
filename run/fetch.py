# Reads each address of run/urls.tsv (name, address) once: robots.txt first, one request a second per site, two sites at a time.
# A site that refuses or does not answer is not asked again in this run.
import urllib.request,urllib.error,urllib.robotparser,time,os,re,collections
from urllib.parse import urlsplit,quote
from concurrent.futures import ThreadPoolExecutor
UA='TamilNaduDataWatch/1.0 (public-interest records explorer)';os.makedirs('run/pages',exist_ok=True)
def get(u,ms=25):
    t=time.time();r=None
    try:
        with urllib.request.urlopen(urllib.request.Request(quote(u,safe=":/?&=%#+,;@()'~!$*"),headers={'User-Agent':UA}),timeout=ms) as r:return r.status,r.read(6000000),r.headers.get('content-type',''),r.url,time.time()-t,''
    except urllib.error.HTTPError as e:return e.code,b'',str(e.headers.get('content-type','')),u,time.time()-t,str(e.reason)
    except Exception as e:return 0,b'','',u,time.time()-t,re.sub(r'\s+',' ',str(e))[:120]
def host(item):
    h,rows=item;out=[];rob=None
    s,b,ct,u,t,e=get(rows[0][1].split(h)[0]+h+'/robots.txt',20)
    if s==0:return [(n,0,0,'',a,round(t,1),'robots: '+e) for n,a in rows]
    if s in(401,403):return [(n,s,0,'',a,round(t,1),'robots.txt refused') for n,a in rows]
    if s==200 and b'<html' not in b[:3000].lower():
        rob=urllib.robotparser.RobotFileParser();rob.parse(b.decode('utf8','replace').splitlines());open('run/pages/'+h+'.robots','wb').write(b[:5000])
    fails=0
    for n,a in rows:
        if fails:out.append((n,0,0,'',a,0,'not asked: site failed'));continue
        if rob and not rob.can_fetch(UA,a):out.append((n,0,0,'',a,0,'robots.txt disallows'));continue
        time.sleep(max(1.1,(rob and rob.crawl_delay('*')) or 0));s,b,ct,u,t,e=get(a)
        out.append((n,s,len(b),ct,u,round(t,1),e))
        if s==200:open('run/pages/'+n,'wb').write(b)
        if s in(0,401,403,429,503):fails=1
    return out
g=collections.OrderedDict()
for l in open('run/urls.tsv'):
    if l.strip():
        n,a=l.rstrip('\n').split('\t');g.setdefault(urlsplit(a).netloc,[]).append((n,a))
with ThreadPoolExecutor(2) as p,open('run/result.tsv','w') as f:
    for rows in p.map(host,g.items()):
        for r in rows:f.write('\t'.join(map(str,r))+'\n')
        f.flush()
