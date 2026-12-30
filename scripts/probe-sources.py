# Temporary: the list of documents Civil Engineering Hub links to, after its robots.txt. Only titles and addresses are printed.
import re, html, urllib.request, urllib.robotparser, urllib.parse
UA = {'User-Agent': 'TamilNaduDataWatch/1.0 (+https://tamil-nadu-data-watch.tndatawatch.workers.dev)'}
B = 'https://civilengghub.in/'
def get(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40) as r: return r.read(3000000).decode('utf-8', 'replace')
rp = urllib.robotparser.RobotFileParser()
try: t = get(B + 'robots.txt'); rp.parse(t.splitlines()); print('OUT| robots', t[:400].replace('\n', ' / '))
except Exception as e:
    print('OUT| robots', e); rp.parse([])
    if getattr(e, 'code', None) != 404: raise SystemExit
if not rp.can_fetch(UA['User-Agent'], B): raise SystemExit('OUT| closed')
b = get(B)
for m in re.finditer(r'<h[1-4][^>]*>(.*?)</h[1-4]>|<a\b[^>]*href=["\']([^"\']+)["\'][^>]*>(.*?)</a>', b, re.S | re.I):
    c = lambda s: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s or ''))).strip()
    if m[1]: print('OUT| ##', c(m[1])[:90])
    elif not re.match(r'#|tel:|mailto:|javascript', m[2]): print('OUT|', c(m[3])[:130], '->', urllib.parse.urljoin(B, m[2])[:170])
