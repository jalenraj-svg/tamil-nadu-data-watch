# Paced, one-at-a-time check of official Gazette file links. Reads only; a refusal is recorded and never worked around.
import json,sys,time,urllib.request,urllib.error,urllib.parse,collections,os,datetime
SITE='https://tamil-nadu-data-watch.tndatawatch.workers.dev'
UA={'User-Agent':'TamilNaduDataWatch-LinkAudit/1.0 (+'+SITE+')'}
GAP=1.0
def now():return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')
def links():
    out=set();after=0
    for _ in range(100):
        d=json.load(urllib.request.urlopen(urllib.request.Request(SITE+'/api/records?export=1&limit=500&group=gazette&after=%s'%after,headers=UA),timeout=90))
        if not d['results']:break
        for r in d['results']:
            u=r.get('source') or ''
            if u.startswith('https://stationeryprinting.tn.gov.in/') and '.php' not in u:out.add(u)
        after=d['after'];time.sleep(.5)
    return sorted(out)
def once(u,method):
    try:
        with urllib.request.urlopen(urllib.request.Request(u,method=method,headers=UA),timeout=40) as r:
            head=r.read(5) if method=='GET' else b''
            return r.status,r.headers.get('content-type',''),head,None
    except urllib.error.HTTPError as e:return e.code,'',b'',e.headers.get('Retry-After')
    except Exception as e:return 0,type(e).__name__+' '+str(e)[:60],b'',None
def check(u,method='HEAD'):
    s,t,h,wait=once(u,method)
    if s in(405,501) and method=='HEAD':time.sleep(GAP);s,t,h,wait=once(u,'GET')
    if s==200:return ('ok' if 'pdf' in t.lower() or h==b'%PDF-' else 'not-a-pdf'),s,wait
    if s in(404,410):return 'missing',s,wait
    if s in(401,403,429):return 'refused',s,wait
    if s>=500:return 'server-error',s,wait
    return ('no-answer' if s==0 else 'other'),s,wait
def run(urls,path,method='HEAD'):
    res={};streak=0;pauses=0
    for i,u in enumerate(urls):
        o,s,wait=check(u,method);res[u]=[o,s,now()]
        streak=streak+1 if o in('refused','server-error','no-answer') else 0
        if streak>=20 or s==429:
            pauses+=1;streak=0
            if pauses>3:print('stopped: the server keeps refusing or not answering',flush=True);break
            d=int(wait) if (wait or '').isdigit() else 600
            print('pausing',d,'seconds',flush=True);time.sleep(min(d,1800))
        if i%250==0:
            json.dump(res,open(path,'w'));print(i,len(urls),dict(collections.Counter(v[0] for v in res.values())),flush=True)
        time.sleep(GAP)
    json.dump(res,open(path,'w'))
    print('done',len(res),'of',len(urls),dict(collections.Counter(v[0] for v in res.values())))
    return res
N=4
if sys.argv[1]=='part':
    i=int(sys.argv[2])
    if i==0:json.dump(links(),open('audit/links.json','w'))
    urls=json.load(open('audit/links.json'));print('unique links',len(urls))
    run(urls[i::N],'audit/part%d.json'%i)
else:
    # Second look, later: a link is broken only if it answers 404 or 410 both times.
    urls=json.load(open('audit/links.json'));first={}
    for i in range(N):
        if os.path.exists('audit/part%d.json'%i):first.update(json.load(open('audit/part%d.json'%i)))
    again=sorted(u for u,v in first.items() if v[0]!='ok')
    print('second look at',len(again))
    second=run(again,'audit/second.json','GET') if len(again)<4000 else {}
    broken={};unsure={};count=collections.Counter()
    for u in urls:
        a=first.get(u);b=second.get(u)
        if not a:count['not checked']+=1;continue
        if a[0]=='ok' or (b and b[0]=='ok'):count['working']+=1
        elif a[0]=='missing' and b and b[0]=='missing':count['broken (404/410 twice)']+=1;broken[u]=[b[1],a[2],b[2]]
        else:
            count['inconclusive']+=1;unsure[u]=[a[0],a[1],b[0] if b else None,b[1] if b else None]
    json.dump({'checked_at':now(),'total':len(urls),'counts':count,'broken':broken,'inconclusive':unsure},open('audit/result.json','w'),indent=0)
    print('RESULT',dict(count))
