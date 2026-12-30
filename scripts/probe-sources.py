# Temporary: document titles and links on one public page, within its robots rules. Printed, not saved.
import urllib.request, urllib.robotparser, re, html, json, urllib.parse
UA={'User-Agent':'TamilNaduDataWatch/1.0 (+https://tamil-nadu-data-watch.tndatawatch.workers.dev)'}
B='https://civilengghub.in/'
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=60).read().decode('utf8','replace')
rp=urllib.robotparser.RobotFileParser(); rp.parse(get(B+'robots.txt').splitlines())
P=B+'services-2/'; assert rp.can_fetch(UA['User-Agent'],P); s=get(P)
for m in re.finditer(r'<h([1-6])[^>]*>(.*?)</h\1>|<a[^>]+href=["\']([^"\']+\.pdf)["\'][^>]*>(.*?)</a>',s,re.I|re.S):
    clean=lambda x:re.sub(r'\s+',' ',html.unescape(re.sub('<[^>]+>',' ',x or ''))).strip()
    if m.group(3): print('OUT|'+json.dumps(['a',clean(m.group(4)),urllib.parse.urljoin(P,m.group(3))]))
    else: print('OUT|'+json.dumps(['h',clean(m.group(2))]))
