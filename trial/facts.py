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

allr={}
for g in ['gazette','orders','documents']:
    after=0
    for _ in range(200):
        d=J('/api/records?export=1&limit=500&after=%s&group=%s'%(after,g))
        if not d or not d['results']:break
        for r in d['results']:r['_g']=g;allr[r['id']]=r
        after=d['after']
print('exported',len(allr))
# sitemap holds exactly the exported records, and every district page opens
s,b,h,t=get('/sitemap.xml');parts=re.findall(r'<loc>([^<]+)</loc>',b.decode());locs=[]
for u in parts:
    s,b,h,t=get(u.replace(S,''));
    if s!=200:fail(u,'status %s'%s)
    locs+=re.findall(r'<loc>([^<]+)</loc>',b.decode())
ids={urllib.parse.unquote(u.split('/record/')[1]) for u in locs if '/record/' in u};dp=[u for u in locs if '/district' in u]
print('sitemap records',len(ids),'district urls',len(dp),'missing',len(set(allr)-ids),'extra',len(ids-set(allr)),list(ids-set(allr))[:5])
for u in dp:
    s,b,h,t=get(u.replace(S,''))
    if s!=200:fail(u,'status %s'%s)
random.seed(11)
# filters agree with the export
vals=list(allr.values())
combos=collections.Counter((r['_g'],r.get('date','')[:4],r.get('department','')) for r in vals)
keys=list(d for d in combos if d[1] and d[2]);random.shuffle(keys)
for g,y,dep in keys[:12]:
    d=J('/api/records?group=%s&year=%s&department=%s&limit=50'%(g,y,q(dep)));time.sleep(.5)
    if not d:continue
    want=combos[(g,y,dep)]
    if d['count']!=want and not d.get('more'):print('filter',g,y,dep,'count',d['count'],'export',want)
    wrong=[r['id'] for r in d['results'] if not r.get('date','').startswith(y)]
    if wrong:fail('filter year '+y,str(wrong[:3]))
# can a record be found by its own title words, and by its number
miss=[];tried=0
for r in random.sample(vals,40):
    words=[w for w in re.findall(r'[A-Za-z]{4,}',r.get('title',''))][:5]
    if len(words)<3:continue
    tried+=1;d=J('/api/records?q='+q(' '.join(words))+'&limit=50&year='+r.get('date','')[:4]);time.sleep(2.2)
    if d and r['id'] not in [x['id'] for x in d['results']] and d['count']<=50:miss.append((r['id'],' '.join(words),d['count']))
print('title search tried',tried,'missed',len(miss),miss[:10])
miss=[];tried=0
for r in random.sample([r for r in vals if r['_g']=='orders' and r.get('ref')],25):
    tried+=1;d=J('/api/records?q='+q(r['ref'])+'&limit=50');time.sleep(2.2)
    if d and r['id'] not in [x['id'] for x in d['results']]:miss.append((r['id'],r['ref'],d['count']))
print('number search tried',tried,'missed',len(miss),miss[:10])
# Tamil words find something
for w in ['குடிநீர்','சாலை','பள்ளி','மருத்துவமனை','பேருந்து','விவசாயி','சென்னை','மதுரை']:
    d=J('/api/records?q='+q(w));time.sleep(2.2)
    print('tamil',w,d and d['count'])
# tenders
d=J('/api/tenders')
ts=(d or {}).get('results') or []
print('tenders',len(ts),list(d.keys()) if d else None)
for x in random.sample(ts,min(6,len(ts))):
    i=str(x.get('id'))
    for p in ['/api/tender/'+i,'/record/tender/'+i,'/card/tender/'+i+'.svg']:
        s,b,h,t=get(p)
        if s!=200:fail(p,'status %s'%s)
dl=J('/api/deadlines');print('deadlines',str(dl)[:400])
for w in ['road','school','water']:
    for _ in range(3):
        s,b,h,t=get('/api/tenders?q='+w);print('tender search',w,s,'%.1fs'%t,b[:80]);time.sleep(2)
        break
# original links: a sample of 60
srcs=random.sample([r for r in vals if r.get('source','').startswith('http')],60);res=collections.Counter();brk=[]
for r in srcs:
    try:
        x=urllib.request.urlopen(urllib.request.Request(r['source'],headers={'User-Agent':'TamilNaduDataWatch/1.0'}),timeout=40);x.read(200);res[x.status]+=1
    except urllib.error.HTTPError as e:res[e.code]+=1;brk.append((r['id'],e.code,r['source']))
    except Exception as e:res['no answer']+=1;brk.append((r['id'],str(e)[:60],r['source']))
    time.sleep(.5)
print('links',dict(res),brk[:12])
print('requests',n,'failures',len(bad))
for x in bad[:120]:print('FAIL',x)
