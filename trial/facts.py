import urllib.request,hashlib,subprocess
u='https://cms.tn.gov.in/cms_migrated/document/GO/GO(Ms)%20No%20240.pdf'
try:
    b=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'TamilNaduDataWatch/1.0 (public records)'}),timeout=60).read()
    open('trial/go240.pdf','wb').write(b);print('OK',len(b),hashlib.sha256(b).hexdigest()[:16])
except Exception as e: print('FAIL',e)
