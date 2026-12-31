import json,urllib.request,urllib.parse,urllib.error,time,re,random,xml.dom.minidom,collections
S='https://tamil-nadu-data-watch.tndatawatch.workers.dev'
bad=[];n=0
def get(p,method='GET',data=None,h=None):
    global n;n+=1
    for k in range(3):
        t=time.time()
        try:
            r=urllib.request.urlopen(urllib.request.Request(S+p,data=data,method=method,headers={'User-Agent':'TNDW-fulltest/1.0',**(h or {})}),timeout=60)
            return r.status,r.read(),dict((a.lower(),b) for a,b in r.headers.items()),time.time()-t
        except urllib.error.HTTPError as e:
            if e.code==429 and k<2: time.sleep(65);continue
            return e.code,e.read(),dict((a.lower(),b) for a,b in e.headers.items()),time.time()-t
        except Exception as e:
            if k==2:return 0,str(e).encode(),{},time.time()-t
def fail(p,why):bad.append(p[:140]+' :: '+why[:220])
def J(p,want=200):
    s,b,h,t=get(p)
    if s!=want:fail(p,'status %s want %s %s'%(s,want,b[:120]));return None
    if t>8:fail(p,'slow %.1fs'%t)
    try:return json.loads(b)
    except Exception:fail(p,'not JSON '+str(b[:80]));return None
q=urllib.parse.quote
# 1 basic endpoints
for p in ['/api/home','/api/priority','/api/coverage','/api/review','/api/sources','/api/documents-to-check','/api/policies','/api/policies?year=2025','/api/deadlines','/api/records','/api/tenders']:J(p)
# 2 odd inputs: never a server error
odd=["'",'"',';DROP TABLE records;--','<script>alert(1)</script>','%','_','*','(',')','AND','OR','NOT','NEAR','a'*600,'   ','சென்னை','குடிநீர்','G.O. 239','G.O.(Ms) No.239','2026-13-45','-1','😀',"O'Brien",'road:bridge','"unclosed','\\','\x00','12345678901234567890']
for i,x in enumerate(odd):
    for base in ['/api/records?q=','/api/deadlines?q=','/api/deep?q=','/api/tenders?q=']:
        if base in('/api/deep?q=','/api/tenders?q=') and i%4:continue
        s,b,h,t=get(base+q(x));time.sleep(1.2)
        if s>=500 or s==0:fail(base+repr(x[:30]),'status %s %s'%(s,b[:160]))
        elif t>10:fail(base+repr(x[:30]),'slow %.1fs'%t)
for p in ['/api/records?page=-1','/api/records?page=abc','/api/records?page=999999','/api/records?limit=100000','/api/records?year=abc','/api/records?from=bad&to=worse','/api/records?group=nope','/api/records?kind=nope','/api/records?dept=nope','/api/records?district=nope','/api/records?sort=nope','/api/records?export=1&limit=-5','/api/records?export=1&after=abc','/api/policies?year=abc','/api/deadlines?page=-3','/api/record/%E0%A4%A','/api/record/nope','/record/nope','/record/%','/card/nope.svg','/card/%E0%A4.svg','/api/tender/%3Cx%3E','/api/tender/999999999','/record/tender/999999999','/district/nope','/sitemap-999.xml','/nope','/api/nope','/api/priority/nope.pdf','/api/partner/nope','/index.html','/?record=abc']:
    s,b,h,t=get(p)
    if s>=500 or s==0:
        if not(p.startswith('/api/tender/') and s==503):fail(p,'status %s %s'%(s,b[:120]))
    if p in('/nope','/record/nope','/district/nope','/api/record/nope') and s!=404:fail(p,'expected 404 got %s'%s)
# 3 writes are refused (no valid submission is sent)
for p,m,d,want in [('/api/records','POST',b'{}',(405,)),('/api/records','DELETE',None,(405,403)),('/api/corrections','POST',b'{}',(403,)),('/api/gos','GET',None,(410,))]:
    s,*_=get(p,m,d)
    if s not in want:fail(m+' '+p,'status %s'%s)
# 4 export everything and reconcile
allr={}
for g in ['gazette','orders','documents']:
    after=0;c=0
    for _ in range(200):
        d=J('/api/records?export=1&limit=500&after=%s&group=%s'%(after,g))
        if not d:break
        rows=d.get('results') or d.get('records') or []
        for r in rows:
            if r['id'] in allr:fail('export '+g,'repeated id '+r['id'])
            allr[r['id']]=r
        c+=len(rows)
        nxt=d.get('after') if d.get('after')!=after else None
        if not rows or not nxt:break
        after=nxt
    print('export',g,c)
print('export keys',list(d.keys()) if d else None, list(next(iter(allr.values())).keys()) if allr else None)
print('total exported',len(allr))
kinds=collections.defaultdict(list)
for r in allr.values():
    kinds[r.get('kind') or r.get('type')].append(r)
    t=r.get('title') or ''
    if re.search(r'&amp;|&#\d+;|&quot;|\ufffd|<[a-z/]+>|â€',t):kinds['_odd'].append(r)
    for k in('date',):
        v=r.get(k) or ''
        if v and v>'2026-12-31':fail('record '+r['id'],'future date '+v)
odd_t=kinds.pop('_odd',[])
print('odd titles',len(odd_t),[(r['id'],r['title'][:120]) for r in odd_t[:12]])
# 5 sample pages and cards
random.seed(7)
for k,l in kinds.items():
    for r in random.sample(l,min(8,len(l))):
        i=q(r['id'],safe='')
        d=J('/api/record/'+i)
        s,b,h,t=get('/record/'+i)
        if s!=200:fail('/record/'+i,'status %s'%s)
        for lang in('','?lang=ta'):
            s,b,h,t=get('/card/'+i+'.svg'+lang)
            if s!=200:fail('/card/'+i+lang,'status %s'%s);continue
            try:xml.dom.minidom.parseString(b)
            except Exception as e:fail('/card/'+i+lang,'bad SVG '+str(e))
            txt=b.decode('utf8','replace')
            if re.search(r'>[^<]*(undefined|NaN|\[object )[^<]*<',txt):fail('/card/'+i+lang,'odd text in card')
# 6 every picture
idx=J('/images/index.json')
if idx:
    paths=set(re.findall(r'"(/?images/[^"]+\.(?:webp|png|jpe?g|svg))"',json.dumps(idx)))
    for p in sorted(paths):
        p='/'+p.lstrip('/')
        s,b,h,t=get(p,'HEAD')
        if s!=200 or not h.get('content-type','').startswith('image/'):fail(p,'picture %s %s'%(s,h.get('content-type')))
    print('pictures',len(paths))
    for e in idx.get('records',[]) if isinstance(idx.get('records'),list) else []:
        pass
# 7 districts, sitemap, links on the home page
s,b,h,t=get('/district');ds=sorted(set(re.findall(r'href="(/district/[^"#?]+)"',b.decode('utf8','replace'))));print('districts',len(ds))
for p in ds:
    s,*_=get(p)
    if s!=200:fail(p,'status %s'%s)
s,b,h,t=get('/sitemap.xml');locs=re.findall(r'<loc>([^<]+)</loc>',b.decode());print('sitemap entries',len(locs))
for u in locs[:5]+random.sample(locs,min(25,len(locs))):
    s,*_=get(u.replace(S,'').replace('&amp;','&'))
    if s!=200:fail(u,'sitemap link %s'%s)
s,b,h,t=get('/');html=b.decode()
for p in sorted(set(re.findall(r'(?:src|href)="(/[^"#]*)"',html))):
    s,*_=get(p)
    if s!=200:fail(p,'home asset %s'%s)
print('home headers',{k:h[k][:60] for k in h if k in('content-security-policy','strict-transport-security','x-content-type-options','referrer-policy','x-frame-options')})
s,b,h,t=get('/robots.txt');print('robots',s,b[:120])
cov=J('/api/coverage');print('coverage keys',list(cov)[:20] if cov else None,json.dumps(cov)[:900])
f=[r for r in allr.values() if re.search(r'/extraordinary/\d{4}/$',r.get('source',''))]
nf=[r for r in allr.values() if r.get('noFile')]
print('folder links left',len(f),'offered as list',len(nf))
for r in random.sample(nf,min(3,len(nf))):
    s,b,h,t=get('/record/'+q(r['id'],safe=''));assert s==200
    try:
        x=urllib.request.urlopen(urllib.request.Request(r['source'],headers={'User-Agent':'TamilNaduDataWatch/1.0'}),timeout=40);print('list page',x.status,r['source'])
    except Exception as e:print('list page',e,r['source'])
s,b,*_=get('/app.js');print('new notice live',b'gives no file for this entry' in b)
print('requests',n,'failures',len(bad))
for x in bad[:120]:print('FAIL',x)
