import urllib.request,subprocess,hashlib,time,os,re,html,base64
os.makedirs('trial/pdf',exist_ok=True)
C='https://tamil-nadu-data-watch.tndatawatch.workers.dev/api/priority/'
F={'464': 'go-hfw-e-464-ms-2026.pdf', '463': 'go-hfw-e-463-ms-2026.pdf', '114': 'go-cfcp-e-114-2026-ms.pdf', '41': 'go-g-o-4d-no-41-date-15-12-2026.pdf', '92': 'go-hmp-e-ms-92-2026.pdf', '454': 'go-hfw-e-454-ms-2026.pdf', '458': 'go-hfw-e-458-ms-2026.pdf', '270': 'go-fin-e-270-2026.pdf', '447': 'go-hfw-e-447-ms-2026.pdf', '441': 'go-441.pdf', '28': 'go-wda-e-28-2026.pdf'}
def get(u,t=60):return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'TamilNaduDataWatch/1.0 (public records)'}),timeout=t).read()
fails=0
for k,f in F.items():
    try:
        b=get(C+f);open('trial/pdf/%s.pdf'%k,'wb').write(b)
        n=subprocess.run(['pdfinfo','trial/pdf/%s.pdf'%k],capture_output=True,text=True).stdout
        print('OK',k,len(b),hashlib.sha256(b).hexdigest()[:16],re.findall(r'Pages:\s+(\d+)',n),flush=True)
    except Exception as e:
        print('FAIL',k,e,flush=True);fails+=1
        pass
    time.sleep(2)
