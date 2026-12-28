# India Code, one request at a time. Nothing is read unless robots.txt really answers and allows it: a server error is not permission.
import urllib.request,urllib.error,urllib.robotparser,time,json,re,os
B='https://indiacode.gov.in';UA='TamilNaduDataWatch/1.0 (public-interest records explorer)';O='run/out/ic2/';os.makedirs(O,exist_ok=True);log=open(O+'log.tsv','w')
def get(p,save=None):
    time.sleep(1.5)
    try:
        r=urllib.request.urlopen(urllib.request.Request(B+p,headers={'User-Agent':UA}),timeout=60);s,b,t=r.status,r.read(),r.headers.get('content-type','')
    except urllib.error.HTTPError as e:s,b,t=e.code,e.read(),e.headers.get('content-type','')
    except Exception as e:s,b,t=0,str(e).encode(),''
    log.write(f'{s}\t{len(b)}\t{t}\t{p}\n');log.flush()
    if save:open(O+save,'wb').write(b)
    return s,b.decode('utf8','replace'),t
rp=None
for i in range(4):
    s,b,t=get('/robots.txt','robots.txt')
    if s==200 and '<html' not in b.lower():rp=urllib.robotparser.RobotFileParser();rp.parse(b.splitlines());break
    if s in(404,410):rp='none';break
    if s in(401,403,429):break
    time.sleep(60)
ok=lambda p:rp=='none' or rp is not None and rp.can_fetch(UA,B+p)
S='/server/api/discover/search/objects?dsoType=item&f.identifier_collection=ACT,equals&size=100&sort=dc.date.accessioned,ASC'
if not ok('/') or not ok(S):log.write('STOP robots.txt did not answer or does not allow this\n')
else:
    _,root,_=get('/');m=re.search(r'main\.[a-z0-9]+\.js',root);r=re.search(r'runtime\.[a-z0-9]+\.js',root)
    _,main,_=get('/'+m[0]);_,rt,_=get('/'+r[0],'runtime.js');get('/assets/i18n/en.json','en.json')
    ids=set()
    for x in re.finditer(r'path:"info"|INFO_MODULE_PATH|api-access|copyright-policy',main):ids|=set(re.findall(r'n\.e\((\d+)\)',main[x.start():x.start()+500]))
    for i in sorted(ids)[:8]:
        h=re.search(r'\b'+i+r':"([0-9a-f]{8,})"',rt)
        if h:
            _,c,_=get(f'/{i}.{h[1]}.js')
            if re.search('copyright|reproduc|api-access',c,re.I):open(O+f'chunk-{i}.js','w').write(c)
    p=0
    while p<40:
        s,b,_=get(S+f'&query=dc.identifier.state_name:%22Tamil%20Nadu%22&page={p}',f'acts-{p}.json')
        if s!=200:break
        g=json.loads(b)['_embedded']['searchResult']['page'];p+=1
        if p>=g['totalPages']:break
