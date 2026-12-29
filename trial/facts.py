import re,subprocess,urllib.request,os
UA={'User-Agent':'TamilNaduDataWatch/1.0 (+https://tamil-nadu-data-watch.tndatawatch.workers.dev)'}
os.makedirs('trial/out',exist_ok=True)
for y in ['2026_27','2025_26','2024_25','2023_24','2022_23']:
    u='https://cms.tn.gov.in/cms_migrated/document/docfiles/police_e_pn_%s.pdf'%y
    try: b=urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=300).read()
    except Exception as e: print('FAIL',y,e); continue
    open('/tmp/x.pdf','wb').write(b); subprocess.run(['pdftotext','-layout','/tmp/x.pdf','/tmp/x.txt']); P=open('/tmp/x.txt',errors='replace').read().split('\f'); print('ok',y,len(b),'pages',len(P),'chars',sum(map(len,P)))
    with open(f'trial/out/{y}.txt','w') as f:
        for i,p in enumerate(P,1):
            if re.search(r'cyber|NCRP|1930',p,re.I): f.write(f'=====PAGE {i}\n'+p+'\n')
