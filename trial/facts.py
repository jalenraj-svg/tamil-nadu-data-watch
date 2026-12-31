import urllib.request,subprocess,hashlib,time,os,re,html,base64
os.makedirs('trial/pdf',exist_ok=True)
C='https://cms.tn.gov.in/cms_migrated/document/GO/'
F={'464':'hfw_e_464_MS_2026.pdf','463':'hfw_e_463_MS_2026.pdf','114':'cfcp_e_114_2026_ms.pdf','41':'G%20O%20(4D)%20No%2041%20Date%2015%2012%202026.pdf','92':'hmp_e_ms_92_2026.pdf','454':'hfw_e_454_MS_2026.pdf','458':'hfw_e_458_MS_2026.pdf','270':'fin_e_270_2026.pdf','447':'hfw_e_447_MS_2026.pdf','441':'441.pdf','28':'wda_e_28_2026.pdf'}
def get(u,t=60):return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'TamilNaduDataWatch/1.0 (public records)'}),timeout=t).read()
fails=0
for k,f in F.items():
    try:
        b=get(C+f);open('trial/pdf/%s.pdf'%k,'wb').write(b)
        n=subprocess.run(['pdfinfo','trial/pdf/%s.pdf'%k],capture_output=True,text=True).stdout
        print('OK',k,len(b),hashlib.sha256(b).hexdigest()[:16],re.findall(r'Pages:\s+(\d+)',n),flush=True)
    except Exception as e:
        print('FAIL',k,e,flush=True);fails+=1
        if fails>=3 and not os.listdir('trial/pdf'):break
    time.sleep(2)
try:
    h=get('https://www.tn.gov.in/go.php?dep_id=MTE=&year=MjAyNg==').decode('utf-8','replace')
    t=re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',h)))
    for m in re.finditer(r'No\.?\)?\s*46[34]\b',t):print('INDEX',t[max(0,m.start()-60):m.end()+330])
except Exception as e:print('INDEX FAIL',e)
