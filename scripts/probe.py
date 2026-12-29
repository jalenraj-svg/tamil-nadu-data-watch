import concurrent.futures as c, json, re, ssl, time, urllib.request, urllib.robotparser
H='ariyalur chengalpattu chennai coimbatore cuddalore dharmapuri dindigul erode kallakurichi kancheepuram kanniyakumari karur krishnagiri madurai mayiladuthurai nagapattinam namakkal nilgiris perambalur pudukkottai ramanathapuram ranipet salem sivaganga tenkasi thanjavur theni thoothukudi tiruchirappalli tirunelveli tirupathur tiruppur tiruvallur tiruvannamalai tiruvarur vellore viluppuram virudhunagar'.split()
def get(u):
    try:
        with urllib.request.urlopen(urllib.request.Request(u,headers={'user-agent':'TamilNaduDataWatch/1.0 (public-interest records; +https://tamil-nadu-data-watch.tndatawatch.workers.dev)'}),timeout=40) as r: return r.status, r.geturl(), r.read(3000000).decode('utf8','replace')
    except Exception as e: return getattr(e,'code',0), str(e)[:120], ''
def one(h):
    s,u,t=get(f'https://{h}.nic.in/notice_category/tenders/'); rows=re.findall(r'<tr[^>]*>.*?</tr>',t,re.S); return h,s,u,len(t),rows
with c.ThreadPoolExecutor(6) as p: R=list(p.map(one,H))
for h,s,u,n,rows in R: print(h,s,u,n,'rows',len(rows))
print(get('https://cuddalore.nic.in/robots.txt'))
for h,s,u,n,rows in R:
    if len(rows)>1: print('==',h); [print(re.sub(r'\s+',' ',r)[:900]) for r in rows[:3]]
json.dump([[h,s,u,rows] for h,s,u,n,rows in R],open('probe.json','w'),ensure_ascii=False)
