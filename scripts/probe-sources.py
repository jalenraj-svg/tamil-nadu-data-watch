import re, urllib.request
UA = {'User-Agent': 'TamilNaduDataWatch/1.0 (+https://tamil-nadu-data-watch.tndatawatch.workers.dev)'}
for d, path in (('chennai', 'category/press-release/'), ('erode', 'notice_category/announcements/'), ('coimbatore', 'category/press-release/')):
    try:
        with urllib.request.urlopen(urllib.request.Request(f'https://{d}.nic.in/{path}', headers=UA), timeout=40) as r: b = r.read(1500000).decode('utf-8', 'replace')
    except Exception as e: print(d, 'ERR', e); continue
    i = b.find('Published on') if 'category/press' in path else b.find('<tr', b.find('<tbody'))
    for line in b[max(0, i - 900):i + 2200].splitlines():
        if line.strip(): print('RAW|', line.strip()[:400])
    print('RAW| ==== pages:', sorted(set(re.findall(r'href="([^"]*/page/\d+/)"', b)))[:4])
