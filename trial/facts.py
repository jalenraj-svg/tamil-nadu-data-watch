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
@part('PDFS')
def _():
    B='https://stationeryprinting.tn.gov.in/extraordinary/'
    W='https://web.archive.org/web/'; O='http://www.stationeryprinting.tn.gov.in:80/extraordinary/'
    for n,u in [('237-2010',B+'2010/237-Ex-VI-1.pdf'),('239-2011',B+'2011/239-Ex-VI-2.pdf'),('453-2011',B+'2011/453Ex-II-2.pdf'),('146-2018',B+'2018/146_Ex_II_1.pdf'),('471-2019',B+'2019/471_Ex_II_1.pdf'),('187-2022',B+'2022/187_Ex_VI_1.pdf'),
                ('97-2015',W+'20191113070002id_/'+O+'2015/97-EX-I-1.pdf'),('213-2015',W+'20191113054458id_/'+O+'2015/213-EX-P-1.pdf'),('328-2012',B+'2012/328-Ex-III-1a.pdf')]:
        for k in range(3):
            try:
                b=get(u,120); open('/tmp/x.pdf','wb').write(b); subprocess.run(['pdftotext','-layout','/tmp/x.pdf','/tmp/x.txt']); x=open('/tmp/x.txt',errors='replace').read()
                print('PDF',n,u,len(b),b[:5],'pages',x.count('\f'),repr(re.sub(r'\s+',' ',x)[:1500])); subprocess.run(['pdftoppm','-r','70','-l','1','-png','-singlefile','/tmp/x.pdf','trial/out/'+n]); break
            except Exception as e: print('PDF',n,'try',k,e); time.sleep(8)
            if 'web.archive' not in u: break
G=[]
@part('ORDINARY')
def _():
    subprocess.run(['git','clone','-q','--depth','1','https://github.com/DigitalIndiaArchiver/TNGazette.git','/tmp/g'],check=True)
    c=sqlite3.connect('/tmp/g/data/tngazette.db'); I=c.execute('select year,issue_no,issue_date,particulars,url from gazette_issues').fetchall()
    P=c.execute('select i.year,i.issue_no,i.issue_date,g.part,g.url,coalesce(g.content,\'\'),g.http_status from gazettes g left join gazette_issues i on i.id=g.issue_id').fetchall()
    o=ours('group=gazette&kind=ordinary'); p=ours('group=gazette&kind=part'); print('ours issues',len(o),'parts',len(p),'theirs',len(I),len(P))
    num=lambda r:int(re.search(r'Gazette (\d+)',r['ref'])[1])
    a={(i[1],i[2]) for i in I}; b={(num(r),r['date'][:10]) for r in o}
    print('issues both',len(a&b),'dup theirs',len(I)-len(a),'dup ours',len(o)-len(b)); print('only theirs',sorted(a-b,key=lambda x:x[1])); print('only ours',sorted(b-a,key=lambda x:x[1]))
    f=lambda u:re.sub(r'^https?://(www\.)?','',urllib.parse.unquote(u or '').lower().replace('\\','/')).replace(':80','')
    tp=collections.defaultdict(list)
    for x in P: tp[f(x[4])].append(x)
    op={f(r['source']) for r in p}; print('part files theirs',len(tp),'ours',len(op),'both',len(op&set(tp)),'only ours',len(op-set(tp)))
    miss=[tp[k][0] for k in tp if k not in op]; print('missing by part',collections.Counter(str(x[3]) for x in miss).most_common(40)); print('missing without content',sum(not x[5].strip() for x in miss))
    generic=re.compile(r'^(notifications?|orders?|appointments|service rules|statutory|judicial|or|of|\W)+',re.I)
    inter=[x for x in miss if x[5].strip() and not re.search(r'VI.*4|^I$|Part.I$',str(x[3]))]; print('missing with content, not Part I or VI-4',len(inter))
    json.dump(inter,open('trial/out/parts-missing.json','w'),ensure_ascii=False)
    for x in inter[:12]+random.sample(inter,min(25,len(inter))): print('  ',x[:4],x[4][-34:],x[6],x[5][:220].replace('\n',' '))
ORD=[]
@part('OUR ORDERS')
def _():
    global ORD
    ORD=ours('group=orders'); print(len(ORD),{k:str(v)[:80] for k,v in ORD[0].items()})
KIND=r'(ms|d|rt|1d|2d|3d|4d|p|நிலை)'
def key(ref,date):
    m=re.search(r'g\.?\s*o\.?\s*\(?\s*'+KIND+r'?\s*\.?\s*\)?\.?\s*(?:no)?\s*[.:\-]*\s*(\d{1,4})\b',ref,re.I) or re.search(r'அரசாணை.{0,14}?()(\d{1,4})\b',ref)
    return (int(m[2]),date) if m and date else None
def day(s):
    m=re.search(r'\b(\d{1,2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(20\d\d|19\d\d|\d\d)\b',s)
    if not m: return None
    y=int(m[3]); y=y+2000 if y<50 else y+1900 if y<100 else y
    return f'{y}-{int(m[2]):02d}-{int(m[1]):02d}' if 1<=int(m[2])<=12 and 1<=int(m[1])<=31 else None
def robots(base):
    rp=urllib.robotparser.RobotFileParser()
    try: x=text(base+'/robots.txt',30); rp.parse(x.splitlines()); print('ROBOTS',base,'|',re.sub(r'\s*\n\s*',' / ',x)[:350])
    except urllib.error.HTTPError as e: print('ROBOTS',base,e); rp.parse(['User-agent: *','Disallow: /'] if e.code in (401,403) else [])
    return rp
@part('OFFICE LISTS AND ASSOCIATIONS')
def _():
    have={k for r in ORD for k in [key(r['ref'],r['date'][:10])] if k}; files={urllib.parse.unquote(r['source']).split('/')[-1].lower() for r in ORD}
    print('our keys',len(have)); res={}
    def pages(name,urls,deep=0,limit=14):
        base=re.match(r'https?://[^/]+',urls[0])[0]
        try: rp=robots(base)
        except Exception as e: print('SITE',name,base,'not reachable',e); return
        seen,queue,rows,read=set(),list(urls),[],0; wait=max(3,rp.crawl_delay(A) or 0)
        while queue and read<limit:
            u=queue.pop(0)
            if u in seen: continue
            seen.add(u)
            if not rp.can_fetch(A,u): print('  closed by robots',u); continue
            try: h=text(u,45)
            except Exception as e: print('  FAIL',u,e); continue
            read+=1; time.sleep(wait)
            if read==1: print('  home',len(h),plain(h)[:300])
            if deep: 
                for l,t in re.findall(r'<a\b[^>]*href=["\']([^"\'#]+)["\'][^>]*>(.*?)</a>',h,re.S|re.I):
                    v=urllib.parse.urljoin(u,html.unescape(l).strip()); 
                    if v.startswith(base) and not re.search(r'\.(pdf|jpe?g|png|docx?|zip)$',v,re.I) and re.search(r'\bg\.?o\b|order|circular|letter|proceed|download|rules|அரசாணை|சுற்றறிக்கை|/go|gos\b',plain(t)+' '+v,re.I): queue.append(v)
            blocks=re.findall(r'<tr\b.*?</tr>|<li\b.*?</li>|<p\b.*?</p>',h,re.S|re.I)
            for b in blocks:
                t=plain(b); l=re.search(r'href=["\']([^"\']+\.pdf[^"\']*)["\']',b,re.I); k=key(t[:400],day(t[:400]))
                if l or k: rows.append({'t':t[:400],'k':k,'pdf':urllib.parse.urljoin(u,html.unescape(l[1])) if l else None,'page':u})
        uq={}; 
        for r in rows: uq.setdefault((r['k'],r['pdf']) if r['pdf'] else (r['k'],r['t'][:80]),r)
        rows=list(uq.values()); keyed=[r for r in rows if r['k']]; hit=[r for r in keyed if r['k'] in have]; miss=[r for r in keyed if r['k'] not in have]
        print('SITE',name,'pages',read,'rows',len(rows),'with number and day',len(keyed),'in our records',len(hit),'not in ours',len(miss),'with pdf',sum(bool(r['pdf']) for r in miss),'years',sorted(collections.Counter(r['k'][1][:4] for r in miss).items())[-12:]); res[name]=rows
        for r in miss[-6:]+[r for r in rows if not r['k']][:4]: print('    ',r['k'],r['t'][:170],r['pdf'])
    for a in [('Land Administration',['https://cla.tn.gov.in/government_order.html']),('Medical Recruitment Board',[f'https://mrb.tn.gov.in/go_{y}.html' for y in range(2012,2027)],0,15),('Technical Education',['https://dte.tn.gov.in/Govt_orders']),('Urban Tree',['https://www.tnurbantree.tn.gov.in/government-orders/']),
              ('Town Panchayats old site',['https://tn.gov.in/dtp/gorders/default.htm']),('RTI circulars',['https://tn.gov.in/rti/govt_orders.htm'],1,40),
              ('Municipal Engineers',['https://tnmea.in/'],1),('Medical Officers',['https://tnmoa.com/'],1),('TNEB Federation',['https://tnebfederation.org/'],1),('TNEB Employees',['https://tnebes.org/'],1),
              ('Kalvichudar',['https://www.kalvichudar.com/'],1,6),('Teachers Friendly',['https://crsttp.blogspot.com/'],1,6),('Teachers Mandram',['https://mandramnkl.blogspot.com/'],1,6),('Tamil Aruvi',['https://tamilaruvi.in/'],1,6),('Department News',['https://govtstaffs.blogspot.com/'],1,6),
              ('Arappor Iyakkam',['https://arappor.org/'],1,8),('CAG Chennai',['https://www.cag.org.in/'],1,8),('Differently Abled Federation',['https://www.tndfctrust.com/'],1,8),('Poovulagin Nanbargal',['https://poovulagu.org/'],1,8)]:
        try: pages(*a)
        except Exception as e: print('SITE',a[0],'failed',repr(e))
    json.dump(res,open('trial/out/sites.json','w'),ensure_ascii=False)
@part('ARAPPOR')
def _():
    from playwright.sync_api import sync_playwright
    API='https://api.reclaim.city/tenders/v1/tenders/'
    with sync_playwright() as p:
        b=p.chromium.launch(); g=b.new_page(user_agent=A); T={}
        for q in ['limit=100&page=3','limit=100&page=60','limit=100&page=400','limit=100&page=900','limit=100&page=1500','limit=100&page=2100']:
            try:
                g.goto('https://tntenders.arappor.org/?'+q,timeout=60000); g.wait_for_selector('a[href^="/tender/"] h3',timeout=60000); time.sleep(4)
                l=g.eval_on_selector_all('a[href^="/tender/"]','x=>x.filter(a=>a.querySelector("h3")).map(a=>{const c=a.parentElement.parentElement;return [a.getAttribute("href").split("/").pop(),a.querySelector("h3").textContent,c.innerText.slice(0,900)]})'); print('list',q,g.url,len(l),l[0][0] if l else ''); [T.setdefault(x[0],x) for x in l]
            except Exception as e: print('list',q,repr(e)[:200])
            time.sleep(10)
        ids=list(T); random.seed(1); pick=random.sample(ids,min(100,len(ids))); json.dump([T[i] for i in pick],open('trial/out/arappor.json','w'),ensure_ascii=False)
        c=collections.Counter(); show=[]
        for i in pick:
            try: d=json.loads(text(API+i,45)); c['in our archive']+=1; c['archive status '+str(d.get('status'))]+=1; show.append((i,d.get('status'),d))
            except urllib.error.HTTPError as e: c['HTTP %d'%e.code]+=1; print('  not found',i,e.code,T[i][1][:90],re.search(r'Published Date\s*(.{0,24})',T[i][2]) and re.search(r'Published Date\s*(.{0,24})',T[i][2])[1])
            except Exception as e: c['error']+=1; print('  ',i,repr(e)[:90])
            time.sleep(1.2)
        print('SAMPLE',len(pick),dict(c),'ids',len(ids)); print('fields',list(show[0][2]) if show else '')
        for i,s,d in [x for x in show if x[1]=='awarded'][:3]+[x for x in show if x[1]!='awarded'][:3]:
            g.goto('https://tntenders.arappor.org/tender/'+i,timeout=60000); time.sleep(9); print('DETAIL',i,s,'| ARAPPOR:',re.sub(r'\s+',' ',g.inner_text('main'))[:1800]); print('   OURS:',json.dumps(d,ensure_ascii=False)[:1300]); time.sleep(6)
