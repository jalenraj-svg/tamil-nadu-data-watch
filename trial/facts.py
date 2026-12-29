import re,subprocess,urllib.request,os
UA={'User-Agent':'TamilNaduDataWatch/1.0 (+https://tamil-nadu-data-watch.tndatawatch.workers.dev)'}
os.makedirs('trial/out',exist_ok=True)
N='https://ncrb.mha.gov.in/uploads/files/'
L={'cii1':N+'1CrimeinIndia2024-VolumeI.pdf','cii2':N+'2CrimeinIndia2024-VolumeII.pdf','cii2b':N+'2CrimeinIndia2024VolumeII.pdf','cii3':N+'3CrimeinIndia2024-VolumeIII.pdf','psi':N+'PSI-2024ason26022026.pdf',
'ndps':'https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3800_yxubTP.pdf','ncw2324':'https://cdn.ncw.gov.in/wp-content/uploads/2025/03/NCWAnnualReport20232024Eng.pdf','wcd2425':'https://wcd.gov.in/documents/uploaded/1752657934_S1PvBsDJDS.pdf'}
for k,u in L.items():
    try: b=urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=600).read()
    except Exception as e: print('FAIL',k,u,e); continue
    open('/tmp/x.pdf','wb').write(b); subprocess.run(['pdftotext','-layout','/tmp/x.pdf','/tmp/x.txt']); P=open('/tmp/x.txt',errors='replace').read().split('\f'); print('ok',k,len(b),'pages',len(P),u)
    with open(f'trial/out/{k}.txt','w') as f:
        for i,p in enumerate(P,1):
            if re.search(r'tamil\s*nadu',p,re.I): f.write(f'=====PAGE {i}\n'+'\n'.join(l[:230] for l in p.split('\n')[:16])+'\n...\n'+'\n'.join(l[:230] for l in p.split('\n')[16:] if re.search(r'tamil\s*nadu|total|^\W*note|source|^\W*\+|as per|clarification',l,re.I))+'\n')
