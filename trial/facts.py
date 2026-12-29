import re,json,subprocess,urllib.request,urllib.parse,urllib.robotparser,os,time,sqlite3,collections,html,random,traceback
A='TamilNaduDataWatch/1.0 (+https://tamil-nadu-data-watch.tndatawatch.workers.dev)';UA={'User-Agent':A};S='https://tamil-nadu-data-watch.tndatawatch.workers.dev'
def get(u,t=60): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=t).read()
def text(u,t=60): return get(u,t).decode('utf-8','replace')
os.makedirs('trial/out',exist_ok=True)
plain=lambda s:re.sub(r'\s+',' ',html.unescape(re.sub(r'<(script|style).*?</\1>|<[^>]+>',' ',s,flags=re.S))).strip()
def ours(q):
    out,after=[],0
    while True:
        d=json.loads(text(f'{S}/api/records?export=1&limit=500&after={after}&{q}')); out+=d['results']
        if len(d['results'])<500: return out
        after=d['after']; time.sleep(1)
def part(name):
    def w(f):
        print('\n=====',name,flush=True)
        try: f()
        except Exception: traceback.print_exc()
    return w

import base64,ssl
B=lambda s:base64.b64encode(s.encode()).decode(); D='https://stationeryprinting.tn.gov.in/'
@part('ISSUE 47')
def _():
    import datetime
    C=json.load(open('trial/cand.json')); dates={r['date'][:4]:r['date'] for r in C if r['issue']==47}
    dates.update({'2008':'2008-12-03','2009':'2009-12-02','2010':'2010-12-01'})
    o=ours('group=gazette&kind=ordinary'); nb={(int(re.search(r'Gazette (\d+)',r['ref'])[1]),r['date'][:4]):r['date'][:10] for r in o}
    for y in range(2008,2026):
        y=str(y); a,b=nb.get((46,y)),nb.get((48,y)); d=dates.get(y); tries=[d] if d else [str(datetime.date.fromisoformat(a)+datetime.timedelta(days=k)) for k in (7,6,8,5,9)] if a else []
        for t in tries:
            u=D+f'gazette_list_details.php?id={B("47")}&date={B(t)}'
            try: h=text(u)
            except Exception as e: print(y,t,e); continue
            n=len(re.findall(r'\.pdf',h,re.I)); print(y,'neighbours',a,b,'try',t,'bytes',len(h),'files',n,re.findall(r'Issue No\s*:.{0,40}',plain(h))[:1]); time.sleep(1.5)
            if n: open(f'trial/out/47-{y}.html','w').write(h); break
@part('VERIFY')
def _():
    C=json.load(open('trial/cand.json')); out=[]; M='JANUARY FEBRUARY MARCH APRIL MAY JUNE JULY AUGUST SEPTEMBER OCTOBER NOVEMBER DECEMBER'.split()
    stop=set('the and for from with under this that notification notifications general department departments government tamil nadu sup supplement etc issued heads secretariat section part gazette ordinary issue'.split())
    c=collections.Counter()
    for r in C:
        v={'id':r['id'],'source':r['source']}
        try:
            b=get(r['source'].replace(' ','%20'),60); v['bytes']=len(b); v['pdf']=b[:5]==b'%PDF-'
            open('/tmp/x.pdf','wb').write(b); subprocess.run(['pdftotext','-l','12','-layout','/tmp/x.pdf','/tmp/x.txt'],timeout=60); x=re.sub(r'\s+',' ',open('/tmp/x.txt',errors='replace').read()); up=x.upper()
            m=re.search(r'NO\.? ?(\d+) ?[-A-Z]? ?\]',up[:1500]); v['no']=int(m[1]) if m else None
            m=re.search(r'\b('+'|'.join(M)+r') ?(\d{1,2}),? ?(20\d\d)',up[:1500]); v['date']=f'{m[3]}-{M.index(m[1])+1:02d}-{int(m[2]):02d}' if m else None
            w={q for q in re.findall(r'[a-z]{4,}',r['title'].split(' · ',1)[-1].lower()) if q not in stop}; low=re.sub(r'- ','',x.lower()); v['words']=len(w); v['found']=sum(q in low for q in w); v['head']=x[:260]
        except Exception as e: v['error']=repr(e)[:90]
        out.append(v); c['error' if 'error' in v else 'number+date' if v['no']==r['issue'] and v['date']==r['date'] else 'number' if v['no']==r['issue'] else 'date' if v['date']==r['date'] else 'no header']+=1; time.sleep(1.1)
        if len(out)%100==0: print(len(out),dict(c),flush=True); json.dump(out,open('trial/out/verify.json','w'),ensure_ascii=False)
    json.dump(out,open('trial/out/verify.json','w'),ensure_ascii=False); print('DONE',len(out),dict(c))
