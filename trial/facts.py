import subprocess,urllib.request,re,os
os.makedirs('trial/out',exist_ok=True)
for n,u in [('187','https://stationeryprinting.tn.gov.in/extraordinary/2022/187_VI_1.pdf'),('471','https://web.archive.org/web/20200113225606id_/http://www.stationeryprinting.tn.gov.in:80/extraordinary/2019/471_Ex_II_1.pdf'),('328','https://web.archive.org/web/20220807125918id_/http://www.stationeryprinting.tn.gov.in/extraordinary/2012/328-Ex-III-1a.pdf')]:
    for k in range(3):
        try:
            b=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'TamilNaduDataWatch/1.0'}),timeout=100).read(); open('/tmp/x.pdf','wb').write(b); subprocess.run(['pdftotext','-layout','/tmp/x.pdf','/tmp/x.txt']); print(n,len(b),re.sub(r'\s+',' ',open('/tmp/x.txt',errors='replace').read())[:900]); break
        except Exception as e: print(n,e)
print(subprocess.run(['node','scripts/source-watch.mjs'],capture_output=True,text=True))
print(open('data/source-watch.json').read()[:9000])
