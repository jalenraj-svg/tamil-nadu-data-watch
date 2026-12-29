import re,json,subprocess,urllib.request,urllib.parse,urllib.robotparser,os,time,sqlite3,collections,html
A='TamilNaduDataWatch/1.0 (+https://tamil-nadu-data-watch.tndatawatch.workers.dev)';UA={'User-Agent':A};S='https://tamil-nadu-data-watch.tndatawatch.workers.dev'
def get(u,t=90): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=t).read()
def text(u): return get(u).decode('utf-8','replace')
os.makedirs('trial/out',exist_ok=True)
def ours(q):
    out,after=[],0
    while True:
        d=json.loads(text(f'{S}/api/records?export=1&limit=500&after={after}&{q}')); out+=d['results']
        if len(d['results'])<500: return out
        after=d['after']; time.sleep(1)
W=lambda s:re.sub(r'[^0-9a-z\u0b80-\u0bff]','',(s or '').lower())
# 1 Gazette
try:
    G=ours('group=gazette&kind=extraordinary'); print('ours extraordinary',len(G),'fields',list(G[0])); print(json.dumps(G[0],ensure_ascii=False)[:900])
    json.dump(G[:3],open('trial/out/sample.json','w'),ensure_ascii=False)
    subprocess.run(['git','clone','-q','--depth','1','https://github.com/DigitalIndiaArchiver/TNGazette.git','/tmp/g'],check=True)
    c=sqlite3.connect('/tmp/g/data/tngazette.db'); T=c.execute("select issue_no,issue_date,gazette_number,department,coalesce(subject,''),coalesce(notification_no,''),url,http_status,wayback_url from extraordinary").fetchall()
    path=lambda u:re.sub(r'^https?://(www\.)?','',(u or '').lower()).split('?')[0]
    def issue(r): 
        m=re.search(r'Gazette (\d+)',r['ref']); return int(m[1]) if m else r.get('issue')
    OI=collections.defaultdict(list); 
    for r in G: OI[(r['date'][:10],issue(r))].append(r)
    full=[t for t in T if t[4].strip() or t[5].strip()]; blank=[t for t in T if not(t[4].strip() or t[5].strip())]
    oy={(k[0][:4],k[1]) for k in OI}; ofiles={path(r['source']) for r in G}
    TI=collections.defaultdict(list)
    for t in full: TI[(t[1],t[0])].append(t)
    print('archive rows',len(T),'with text',len(full),'without text',len(blank))
    print('blank rows whose issue we hold',sum((t[1][:4],t[0]) in oy for t in blank),'issue unknown to us',[t[:4]+t[6:] for t in blank if (t[1][:4],t[0]) not in oy])
    matched=0; res=collections.Counter(); left=[]; extra=[]
    for k in sorted(set(TI)|set(OI)):
        a=[(W(t[4])[:70],W(t[5])[:45],t) for t in TI.get(k,[])]; b=[(W(r.get('title'))[:70],W(r.get('goReference') or r.get('go_ref') or '')[:45],r) for r in OI.get(k,[])]
        for full_key in (lambda x:(x[0],x[1]),lambda x:x[0] or None,lambda x:x[1] or None):
            for x in a[:]:
                kx=full_key(x)
                y=next((y for y in b if kx and full_key(y)==kx),None)
                if y: a.remove(x); b.remove(y); matched+=1
        for x in a: left.append((k,x[2]))
        for y in b: extra.append((k,y[2]))
    print('matched one to one',matched,'only in archive',len(left),'only ours',len(extra))
    for k,t in left: print(' ARCHIVE',k,t[2],'|',t[4][:80],'|',t[5][:60],'|',t[6][-40:],t[7],'| issue ours under other date',[q for q in OI if q[1]==k[1] and q[0][:4]==k[0][:4]][:2],'same text repeated there',sum(1 for z in full if z[:1]+z[4:6]==t[:1]+t[4:6]))
    for k,r in extra: print(' OURS',k,r['ref'][-40:],'|',(r.get('title') or '')[:80],'|',(r.get('goReference') or r.get('go_ref') or '')[:60],'|',r['source'][-40:],'| archive same issue',[q for q in TI if q[1]==k[1] and q[0][:4]==k[0][:4]][:2])
    # the seven
    for t in blank:
        if (t[1][:4],t[0]) not in oy:
            for u in (t[6],t[8]):
                if not u: continue
                try:
                    b=get(u.replace('http://www.stat','https://www.stat')); open('/tmp/x.pdf','wb').write(b); subprocess.run(['pdftotext','-layout','/tmp/x.pdf','/tmp/x.txt']); x=open('/tmp/x.txt',errors='replace').read(); print('SEVEN',t[0],t[1],u,len(b),b[:5],repr(re.sub(r'\s+',' ',x)[:700]))
                except Exception as e: print('SEVEN',t[0],t[1],u,'FAIL',e)
                time.sleep(2)
except Exception as e: import traceback; traceback.print_exc()
# 2 Tamil Nadu Data
def allowed(base,u):
    rp=urllib.robotparser.RobotFileParser()
    try: x=text(base+'/robots.txt'); print('ROBOTS',base,x[:600]); rp.parse(x.splitlines())
    except Exception as e: print('ROBOTS',base,e); rp.parse([])
    return rp.can_fetch(A,u)
try:
    B='https://www.tamilnadudata.org'; u=B+'/government/government-orders/'
    if allowed(B,u):
        h=text(u); open('trial/out/tnd.html','w').write(h[:60000]); rows=re.findall(r'<tr\b.*?</tr>',h,re.S); print('TND rows',len(rows)); print(rows[1][:1200] if len(rows)>1 else h[:500])
        O=ours('group=orders&from=2026-05-10&to=2026-12-31'); files={path(r['source']).split('/')[-1] for r in O}; miss=[]
        links=sorted(set(re.findall(r'href="(https?://[^"]+\.pdf)"',h))); print('TND pdf links',len(links),'ours since 10 May',len(O))
        for l in links:
            f=path(urllib.parse.unquote(html.unescape(l))).split('/')[-1]
            if f not in files: miss.append(l)
        print('TND links not in ours',len(miss)); [print('  ',m) for m in miss[:80]]
        tl={path(urllib.parse.unquote(html.unescape(l))).split('/')[-1] for l in links}; o2=[r for r in O if path(r['source']).split('/')[-1] not in tl]; print('ours not in TND',len(o2)); [print('  ',r['date'],r['ref'],r['source'][-40:]) for r in o2[:60]]
except Exception as e: import traceback; traceback.print_exc()
# 3 Arappor
try:
    B='https://tntenders.arappor.org'
    if allowed(B,B+'/'):
        h=text(B+'/'); print('ARAPPOR home',len(h)); open('trial/out/arappor.html','w').write(h[:40000]); print(re.sub(r'\s+',' ',re.sub(r'<(script|style).*?</\1>|<[^>]+>',' ',h,flags=re.S))[:1500]); print(sorted(set(re.findall(r'(?:href|src|action)="([^"]+)"',h)))[:60])
except Exception as e: import traceback; traceback.print_exc()
