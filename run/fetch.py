# urls.txt: name<TAB>url. Robots rules respected, one request at a time per site with a pause, two sites at a time, stop a site at a refusal.
import os,re,time,json,subprocess,urllib.robotparser
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit
UA='TamilNaduDataWatch/1.0 (public-interest records explorer)'
os.makedirs('run/pages',exist_ok=True)
def get(url,out,ms=45):
    r=subprocess.run(['curl','-sS','-L','-m',str(ms),'--max-filesize','30000000','-A',UA,'-o',out,'-w','%{http_code}\t%{size_download}\t%{content_type}\t%{url_effective}',url],capture_output=True,text=True)
    p=(r.stdout.split('\t')+['','','',''])[:4];return p,r.stderr.strip()[:160]
def site(item):
    host,rows=item;rp=urllib.robotparser.RobotFileParser();res=[];tmp='/tmp/robots-'+host
    p,e=get(f'{urlsplit(rows[0][1]).scheme}://{host}/robots.txt',tmp,20);fails=0
    if p[0]=='200':
        t=open(tmp,errors='replace').read()
        if '<html' not in t.lower():open('run/pages/'+host+'.robots','w').write(t);rp.parse(t.splitlines())
        else:rp.parse([])
    elif p[0] in('401','403','429'):return [[n,u,'robots '+p[0]] for n,u in rows]
    else:rp.parse([])
    for n,u in rows:
        if os.path.exists('run/pages/'+n) or os.path.exists('run/pages/'+n+'.txt'):continue
        if fails>1:res.append([n,u,'skipped']);continue
        if not rp.can_fetch(UA,u):res.append([n,u,'robots disallow']);continue
        time.sleep(1);f='/tmp/f-'+n;p,e=get(u,f);res.append([n,u,*p,e])
        if p[0] in('403','429','000'):fails+=1
        if p[0]=='403' or p[0]=='429':fails=9
        if p[0]!='200' or not os.path.exists(f):continue
        head=open(f,'rb').read(5)
        if head==b'%PDF-':subprocess.run(['pdftoppm','-r','170','-gray','-l','1','-png',f,'/tmp/o-'+n]);[subprocess.run(['tesseract','/tmp/'+x,'run/pages/'+n,'-l','eng+tam','--psm','4']) for x in sorted(os.listdir('/tmp')) if x.startswith('o-'+n)]
        elif int(os.path.getsize(f))<3000000:os.replace(f,'run/pages/'+n)
    return res
rows=[l.rstrip('\n').split('\t') for l in open('run/urls.txt') if '\t' in l];by={}
for r in rows:by.setdefault(urlsplit(r[1]).netloc,[]).append(r)
with ThreadPoolExecutor(2) as ex,open('run/result.tsv','a') as o:
    for res in ex.map(site,by.items()):
        for x in res:o.write('\t'.join(map(str,x))+'\n')
        o.flush()
