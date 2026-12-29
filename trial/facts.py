import json,re,subprocess,urllib.request,os,hashlib
UA={'User-Agent':'TamilNaduDataWatch/1.0 (+https://tamil-nadu-data-watch.tndatawatch.workers.dev)'}
def get(u,t=120):
    return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=t).read()
os.makedirs('trial/out',exist_ok=True)
L={'cyber2026':'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU251_hTDkTd.pdf','cyber2026mha':'https://www.mha.gov.in/MHA1/Par2017/pdfs/par2026-pdfs/LS21072026/251.pdf','cyberdisposal':'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU1417_TIBonD.pdf','ncrpfraud':'https://www.mha.gov.in/MHA1/Par2017/pdfs/par2025-pdfs/RS12032025/1513.pdf','ncrpincidents':'https://www.mha.gov.in/MHA1/Par2017/pdfs/par2025-pdfs/RS30072025/1200.pdf','roads1':'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU1939_spQtse.pdf','roads2':'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU914_XKgSoy.pdf','roads3':'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AS169_sFb4zW.pdf','morth2025':'https://morth.gov.in/backend/documents/uploaded/Road%20Accidents%20in%20India%202025.pdf','ncrp2023':'https://www.mha.gov.in/MHA1/Par2017/pdfs/par2024-pdfs/LS06022024/636.pdf','ncw':'https://rsdebate.nic.in/bitstream/123456789/746354/1/PQ_262_06122023_U480_p597_p625.pdf'}
try:
    d=json.loads(get('https://data.opencity.in/api/3/action/package_show?id=crime-in-india-2024'))['result']
    print('opencity licence',d.get('license_title'),d.get('url'))
    for r in d['resources']:
        print(r['name'],r['url'],r.get('description'))
        L['oc-'+re.sub(r'[^a-z0-9]+','-',r['name'].lower())[:60]]=r['url']
except Exception as e: print('opencity',e)
for q in ['accidental deaths','prison statistics','road accidents tamil nadu','NCRB']:
    try:
        d=json.loads(get('https://data.opencity.in/api/3/action/package_search?rows=15&q='+q.replace(' ','+')))['result']
        print('##',q,[(x['name'],x['metadata_modified'][:10]) for x in d['results']])
    except Exception as e: print(q,e)
for k,u in L.items():
    try: b=get(u,300)
    except Exception as e: print('FAIL',k,u,e); continue
    print('ok',k,len(b),b[:5],hashlib.sha256(b).hexdigest()[:12])
    if b[:4]==b'%PDF':
        open('/tmp/x.pdf','wb').write(b); subprocess.run(['pdftotext','-layout','/tmp/x.pdf','/tmp/x.txt']); t=open('/tmp/x.txt',errors='replace').read()
        P=t.split('\f'); print('pages',len(P))
        if len(P)<40: open(f'trial/out/{k}.txt','w').write(t)
        else:
            with open(f'trial/out/{k}.txt','w') as f:
                for i,p in enumerate(P,1):
                    if re.search(r'tamil\s*nadu',p,re.I) and re.search(r'TABLE',p[:900],re.I): f.write(f'=====PAGE {i}\n'+'\n'.join(p.split('\n')[:16])+'\n...\n'+'\n'.join(l for l in p.split('\n') if re.search(r'tamil\s*nadu|total \(all|^\s*note|source',l,re.I))+'\n')
    elif len(b)<3e6: open(f'trial/out/{k}'+('.xlsx' if b[:2]==b'PK' else '.bin'),'wb').write(b)
for u in ['https://ncrb.mha.gov.in/','https://www.ncrb.gov.in/','https://morth.gov.in/','https://ncwapps.nic.in/frmComp_stat_Overview.aspx','https://cybercrime.gov.in/','https://i4c.mha.gov.in/','https://api.data.gov.in/']:
    try: b=get(u,40); print('reach',u,len(b))
    except Exception as e: print('no',u,e)
