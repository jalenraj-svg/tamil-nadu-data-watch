import re,subprocess,urllib.request,urllib.parse,os,html
UA={'User-Agent':'TamilNaduDataWatch/1.0 (+https://tamil-nadu-data-watch.tndatawatch.workers.dev)'}
def get(u,t=120): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=t).read()
os.makedirs('trial/out',exist_ok=True)
B='https://ncrb.mha.gov.in/'; pdfs=[]
for k,u in {'cii':'crime-in-india-year-wise.html?year=2024&keyword=','adsi':'accidental-deaths-suicides-in-india-year-wise.html?year=2024&keyword=','psi':'prison-statistics-india-year-wise.html?year=2024','cii-tables':'crime-in-india-additional-table.html?year=2024&category=','sitemap':'sitemap.html'}.items():
    try:
        t=get(B+u).decode('utf8','replace')
        L=[(html.unescape(re.sub(r'<[^>]+>',' ',b)).strip(),urllib.parse.urljoin(B,html.unescape(a))) for a,b in re.findall(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>',t,re.S)]
        print('##',k,len(t))
        for n,a in L:
            if re.search(r'\.(pdf|xlsx?)',a,re.I) or k=='sitemap': print('  ',re.sub(r'\s+',' ',n)[:90],a)
            if k in('cii','adsi','psi') and re.search(r'\.pdf',a,re.I) and re.search('2024|uploads/files',a) and not re.search('Newsletter|Training|AIBE|ICC|Hackathon|Internship',a): pdfs.append((k,a))
    except Exception as e: print('NO',k,e)
seen=set()
for k,a in pdfs:
    a=a.replace('www.ncrb.gov.in','ncrb.mha.gov.in')
    if a in seen: continue
    seen.add(a)
    try: b=get(a,600)
    except Exception as e: print('FAIL',a,e); continue
    n=k+'-'+re.sub(r'\W+','_',a.split('/')[-1])[:50]; print('ok',n,len(b),a)
    open('/tmp/x.pdf','wb').write(b); subprocess.run(['pdftotext','-layout','/tmp/x.pdf','/tmp/x.txt']); P=open('/tmp/x.txt',errors='replace').read().split('\f'); print('  pages',len(P))
    with open(f'trial/out/{n}.txt','w') as f:
        for i,p in enumerate(P,1):
            if re.search(r'tamil\s*nadu',p,re.I): f.write(f'=====PAGE {i}\n'+'\n'.join(p.split('\n')[:14])+'\n...\n'+'\n'.join(l for l in p.split('\n')[14:] if re.search(r'tamil\s*nadu|total \(all|total all|^\W*note|source|chennai|coimbatore',l,re.I))+'\n')
