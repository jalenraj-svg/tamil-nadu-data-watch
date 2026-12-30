# Temporary: which official pages may the collector open? robots.txt is read first and obeyed. Nothing is saved.
import re, urllib.request, urllib.robotparser, urllib.parse
UA = 'TamilNaduDataWatch/1.0 (+https://tamil-nadu-data-watch.tndatawatch.workers.dev)'
PAGES = ['https://dipr.tn.gov.in/ords/r/dipr/info-prdept103/press-release1', 'https://www.tn.gov.in/', 'https://cms.tn.gov.in/',
  'https://assembly.tn.gov.in/', 'https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=6',
  'https://chennai.nic.in/past-notices/press-release/', 'https://madurai.nic.in/past-notices/press-release/', 'https://coimbatore.nic.in/notice_category/announcements/feed/']
def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=40) as r:
        return r.status, r.read(1500000).decode('utf-8', 'replace')
for url in PAGES:
    p = urllib.parse.urlsplit(url); rp = urllib.robotparser.RobotFileParser()
    try:
        s, txt = get(f'{p.scheme}://{p.netloc}/robots.txt'); rp.parse(txt.splitlines()); robots = 'read'
    except Exception as e:
        code = getattr(e, 'code', None); rp.parse([]); robots = f'none ({code or type(e).__name__})'
        if code != 404: print(url, '| robots', robots, '| skipped', flush=True); continue
    if not rp.can_fetch(UA, url): print(url, '| closed by robots.txt', flush=True); continue
    try:
        s, body = get(url)
        links = re.findall(r'href=["\']([^"\']+)', body)
        print(url, '| robots', robots, '|', s, len(body), '| pdf', sum('.pdf' in l.lower() for l in links), '|', ' '.join(re.findall(r'<title>\s*([^<]{0,60})', body)[:4]), flush=True)
        for l in [l for l in links if re.search(r'press|release|announce|question|assurance|\.pdf|feed|rss', l, re.I)][:10]: print('     ', l[:150])
    except Exception as e:
        print(url, '| robots', robots, '| failed', getattr(e, 'code', None) or str(e)[:80], flush=True)
