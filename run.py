# Reads urls.tsv (name<TAB>address), one request a second, skips what robots.txt closes, stops asking a site after a refusal.
import urllib.request,urllib.error,urllib.robotparser,urllib.parse,time,os
UA='TamilNaduDataWatch/1.0 (public-interest records explorer)'
os.makedirs('out',exist_ok=True);log=open('out/log.tsv','a');robots={};refused=set()
def get(u):
    time.sleep(1)
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':UA}),timeout=60);return r.status,r.read(20000000)
    except urllib.error.HTTPError as e:return e.code,e.read(2000)
    except Exception as e:return 0,str(e)[:200].encode()
for line in open('urls.tsv'):
    if '\t' not in line:continue
    name,u=line.rstrip('\n').split('\t');h='/'.join(u.split('/')[:3])
    if h not in robots:
        s,b=get(h+'/robots.txt');p=urllib.robotparser.RobotFileParser();text=b.decode('utf8','replace') if s==200 and b'<html' not in b.lower() else ''
        p.parse(text.splitlines());robots[h]=p;open('out/robots-'+h.split('//')[1]+'.txt','w').write(str(s)+'\n'+text[:5000])
    if h in refused:s,b=-1,b'site refused earlier'
    elif not robots[h].can_fetch(UA,u):s,b=-2,b'closed by robots.txt'
    else:
        s,b=get(u)
        if s in(401,403,429):refused.add(h)
    open('out/'+name,'wb').write(b);log.write(f'{name}\t{s}\t{len(b)}\t{u}\n')
