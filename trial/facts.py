import urllib.request,urllib.error,time,json
for u in ['https://stationeryprinting.tn.gov.in/robots.txt','https://www.stationeryprinting.tn.gov.in/robots.txt']:
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'TamilNaduDataWatch/1.0'}),timeout=30);print(u,r.status,r.headers.get('content-type'),r.read(600))
    except Exception as e:print(u,e)
for p in ['extraordinary/2015/89-EX-I-1.pdf','extraordinary/2023/387_Ex_V_4_2023.pdf','extraordinary/2014/267-Ex-II-2.pdf']:
    for m in ['HEAD','GET']:
        try:
            t=time.time();r=urllib.request.urlopen(urllib.request.Request('https://stationeryprinting.tn.gov.in/'+p,method=m,headers={'User-Agent':'TamilNaduDataWatch/1.0'}),timeout=30);print(m,p,r.status,r.headers.get('content-type'),r.read(5),round(time.time()-t,2))
        except Exception as e:print(m,p,e)
        time.sleep(2)
