# World Bank contract awards (CC BY 4.0) for projects of Tamil Nadu. At most 9 requests. Names of individual consultants are not kept.
import urllib.request,urllib.parse,json,time
UA='TamilNaduDataWatch/1.0 (public-interest records explorer)'
P='P079708 P143382 P090768 P143751 P050649 P075058 P010476 P118981 P157702 P083780 P168590 P050637 P158522 P107668 P166373 P179189 P129119 P176404 P175221 P150395'.split()
left=9;log=open('out/wb-log.tsv','w')
def get(ds,rs,flt,skip):
    global left;left-=1;time.sleep(1.5)
    u='https://datacatalogapi.worldbank.org/dexapps/fone/api/apiservice?'+urllib.parse.urlencode(dict(datasetId=ds,resourceId=rs,top=1000,skip=skip,type='json',filter=flt),quote_via=urllib.parse.quote)
    try:
        d=json.loads(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':UA}),timeout=90).read());log.write(f'{ds}\t{skip}\t{d.get("count")}\t{len(d.get("data")or[])}\n');return d
    except Exception as e:log.write(f'{ds}\t{skip}\t{str(e)[:150]}\t{u}\n');return None
flt="project_id in ("+','.join("'"+p+"'" for p in P)+")"
for ds,rs in(('DS00005','RS00005'),('DS01004','RS00975')):
    rows=[];skip=0
    while left>0:
        d=get(ds,rs,flt,skip)
        if not d or not d.get('data'):break
        rows+=d['data'];skip+=len(d['data'])
        if skip>=int(d.get('count')or 0):break
        if ds=='DS00005' and left<=2:break
    for r in rows:
        if any('individual' in str(v).lower() for v in r.values()):r['supplier']=None;r['supplier_id']=None;r['individual']=True
    json.dump(rows,open('out/'+ds+'.json','w'),indent=0)
log.close()
