# Temporary: which page says what, in one public document. Nothing is saved.
import subprocess, urllib.request, tempfile, re
u='https://civilengghub.in/wp-content/uploads/2026/11/SOR_2026-2027_Volume_I_Corrected.pdf'
f=tempfile.mktemp('.pdf'); open(f,'wb').write(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'TamilNaduDataWatch/1.0'}),timeout=60).read())
for p in '1234':
    t=subprocess.run(['pdftotext','-f',p,'-l',p,'-layout',f,'-'],capture_output=True,text=True).stdout
    print('OUT| page',p,'|',re.sub(r'\s+',' ',t)[:600])
