import urllib.request,subprocess,hashlib,time,os,re,html,base64
os.makedirs('trial/pdf',exist_ok=True)
C='https://cms.tn.gov.in/cms_migrated/document/GO/'
F={'82':'hmp_e_82_2026.pdf','464': 'hfw_e_464_MS_2026.pdf', '463': 'hfw_e_463_MS_2026.pdf', '114': 'cfcp_e_114_2026_ms.pdf', '41': 'G%20O%20(4D)%20No%2041%20Date%2015%2012%202026.pdf', '92': 'hmp_e_ms_92_2026.pdf', '454': 'hfw_e_454_MS_2026.pdf', '458': 'hfw_e_458_MS_2026.pdf', '270': 'fin_e_270_2026.pdf', '447': 'hfw_e_447_MS_2026.pdf', '441': '441.pdf', '28': 'wda_e_28_2026.pdf'}
def get(u,t=60):return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'TamilNaduDataWatch/1.0 (public records)'}),timeout=t).read()
for round in range(3):
    for k,f in F.items():
        p='trial/pdf/%s.pdf'%k
        if os.path.exists(p):continue
        r=subprocess.run(['node','-e',"fetch(process.argv[1],{signal:AbortSignal.timeout(45000)}).then(async r=>{if(!r.ok)throw Error('HTTP '+r.status);require('fs').writeFileSync(process.argv[2],Buffer.from(await r.arrayBuffer()))}).catch(e=>{console.log(e.message+' '+(e.cause&&e.cause.code||''));process.exit(1)})",C+f,p],capture_output=True,text=True)
        if r.returncode:print('FAIL',round,k,r.stdout.strip(),flush=True)
        else:
            b=open(p,'rb').read();i=subprocess.run(['pdfinfo',p],capture_output=True,text=True).stdout
            print('OK',k,len(b),hashlib.sha256(b).hexdigest()[:16],re.findall(r'Pages:\s+(\d+)',i),flush=True)
        time.sleep(2)
    if all(os.path.exists('trial/pdf/%s.pdf'%k) for k in F):break
    if not any(os.path.exists('trial/pdf/%s.pdf'%k) for k in F) and round==0:break

# retry 04:08
