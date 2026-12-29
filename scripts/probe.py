import concurrent.futures as c, json, re, ssl, time, urllib.request, urllib.robotparser
H='ariyalur chengalpattu chennai coimbatore cuddalore dharmapuri dindigul erode kallakurichi kancheepuram kanniyakumari karur krishnagiri madurai mayiladuthurai nagapattinam namakkal nilgiris perambalur pudukkottai ramanathapuram ranipet salem sivaganga tenkasi thanjavur theni thoothukudi tiruchirappalli tirunelveli tirupathur tiruppur tiruvallur tiruvannamalai tiruvarur vellore viluppuram virudhunagar'.split()
def get(u):
    try:
        with urllib.request.urlopen(urllib.request.Request(u,headers={'user-agent':'TamilNaduDataWatch/1.0 (public-interest records; +https://tamil-nadu-data-watch.tndatawatch.workers.dev)'}),timeout=40) as r: return r.status, r.geturl(), r.read(3000000).decode('utf8','replace')
    except Exception as e: return getattr(e,'code',0), str(e)[:120], ''
for h in ('chennai','tiruvannamalai','virudhunagar'):
    s,u,t=get(f'https://{h}.nic.in/'); print(h,s,u,len(t)); print(sorted(set(re.findall(r'href="([^"]*(?:tender|notice)[^"]*)"',t,re.I)))[:15])
