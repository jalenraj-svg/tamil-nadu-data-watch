import subprocess,urllib.request,hashlib
u='https://cms.tn.gov.in/cms_migrated/document/GO/GO(Ms)%20No%20240.pdf'
try:
    b=urllib.request.urlopen(urllib.request.Request(u,headers={'user-agent':'TamilNaduDataWatch/1.0 (public-interest records)'}),timeout=60).read()
    open('/tmp/g.pdf','wb').write(b); print('bytes',len(b),hashlib.sha256(b).hexdigest())
    subprocess.run('which pdftotext || (sudo apt-get update -qq && sudo apt-get install -y -qq poppler-utils) >/dev/null',shell=True)
    print(subprocess.run('pdftotext -layout /tmp/g.pdf -',shell=True,capture_output=True,text=True).stdout)
except Exception as e: print('FAILED',e)
