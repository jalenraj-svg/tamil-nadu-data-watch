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

random.seed(11);vals=list(allr.values())
combos=collections.Counter((r['_g'],r.get('date','')[:4],r.get('department','')) for r in vals)
keys=[d for d in combos if d[1] and d[2]];random.shuffle(keys)
for g,y,dep in keys[:25]:
    d=J('/api/records?group=%s&dept=%s&from=%s-01-01&to=%s-12-31&limit=50'%(g,q(dep),y,y));time.sleep(.4)
    if not d:continue
    wrong=[r['id'] for r in d['results'] if not r.get('date','').startswith(y)]
    if wrong:fail('filter year '+g+y+dep,str(wrong[:3]))
    mine={r['id'] for r in vals if r['_g']==g and r.get('date','').startswith(y) and r.get('department')==dep}
    got={r['id'] for r in d['results']}
    if d['count']<len(mine) or (len(mine)<=50 and mine-got):fail('filter '+g+' '+y+' '+dep,'count %s export %s missing %s'%(d['count'],len(mine),list(mine-got)[:3]))
d=J('/api/tenders');ts=d['results'];print('tender keys',list(ts[0])[:12])
for x in random.sample(ts,8):
    i=str(x.get('tender_id') or x.get('id'))
    for p in ['/api/tender/'+i,'/record/tender/'+i,'/card/tender/'+i+'.svg','/card/tender/'+i+'.svg?lang=ta']:
        s,b,h,t=get(p)
        if s!=200:fail(p,'status %s %s'%(s,b[:80]))
    time.sleep(1)
srcs=random.sample([r for r in vals if r.get('source','').startswith('http')],150);res=collections.Counter();brk=[];dead=set()
for r in srcs:
    host=urllib.parse.urlsplit(r['source']).netloc
    if host in dead:res['skipped, host not answering here']+=1;continue
    try:
        x=urllib.request.urlopen(urllib.request.Request(r['source'],headers={'User-Agent':'TamilNaduDataWatch/1.0'}),timeout=25);x.read(200);res[x.status]+=1
    except urllib.error.HTTPError as e:res[e.code]+=1;brk.append((r['id'],e.code,r['source']))
    except Exception as e:
        res['no answer']+=1
        if res['no answer']>6:dead.add(host)
    time.sleep(.5)
print('links',dict(res))
for b_ in brk:print('BROKEN',b_)
print('requests',n,'failures',len(bad))
for x in bad[:120]:print('FAIL',x)
