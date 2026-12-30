# Temporary: what do the districts' press release pages look like? robots.txt was read on the last run.
import re, urllib.request, urllib.robotparser, html
UA = {'User-Agent': 'TamilNaduDataWatch/1.0 (+https://tamil-nadu-data-watch.tndatawatch.workers.dev)'}
def get(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40) as r: return r.status, r.read(1500000).decode('utf-8', 'replace')
text = lambda s: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()
for d in ('madurai', 'chennai', 'salem', 'erode'):
    rp = urllib.robotparser.RobotFileParser()
    rp.parse(get(f'https://{d}.nic.in/robots.txt')[1].splitlines())
    for path in ('category/press-release/', 'past-notices/press-release/', 'notice_category/announcements/', 'documents/', 'document-category/press-release/'):
        u = f'https://{d}.nic.in/{path}'
        if not rp.can_fetch(UA['User-Agent'], u): print(u, '| closed'); continue
        try: s, b = get(u)
        except Exception as e: print(u, '| failed', getattr(e, 'code', e)); continue
        main = b[b.find('<h1'):b.find('<footer')]
        rows = re.findall(r'<tr[^>]*>(.*?)</tr>', main, re.S); arts = re.findall(r'<h2[^>]*>(.*?)</h2>', main, re.S)
        print(u, '|', s, '| rows', len(rows), '| headings', len(arts))
        for x in (rows[:4] or arts[:4]): print('      ', text(x)[:200])
        print('       body:', text(main)[:500])
