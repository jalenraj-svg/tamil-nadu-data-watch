"""Press releases and announcements on the districts' own official websites. python scripts/district-releases.py
Only the title, the site's own short description, its dates and the link are kept, one file for each district in public/data/releases/.
Nothing seen before is ever removed. Telephone numbers and e-mail addresses are taken out, and lists about named private people are skipped. No AI and no database."""
import html, importlib.util, json, os, re, sys, time, urllib.request
from datetime import datetime, timedelta, timezone
spec = importlib.util.spec_from_file_location('n', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'district-notices.py')); n = importlib.util.module_from_spec(spec); spec.loader.exec_module(n)
SITES = {**n.SITES, 'Chennai': 'chennai', 'Virudhunagar': 'virudhunagar'}
LISTS = {'press': 'category/press-release/', 'notice': 'notice_category/announcements/'}
PRIVATE = re.compile(r'adopt|missing|abandon|foundling|unclaimed|orphan|merit list|selected candidates|selection list|name list|rank list|\u0b95\u0bbe\u0ba3\u0bb5\u0bbf\u0bb2\u0bcd\u0bb2\u0bc8', re.I)
# A district whose list sits at another address on its own site.
MOVED = {('Kanniyakumari', 'press'): 'category/uncategorized/press-releases-2-en/'}
slug = lambda d: re.sub(r'[^a-z]+', '-', re.sub(r'^the ', '', d.lower()))

def parse(district, kind, text):
    """None when the page is not the list we know; then nothing is concluded from it."""
    out, site = [], f'https://{SITES[district]}.nic.in/'
    if kind == 'press':
        if 'pressRelese' not in text and 'Sorry, no posts matched' not in text: return None
        for card in text.split('class="pressRelese"')[1:]:
            title = re.search(r'<h2[^>]*>(.*?)</h2>', card, re.S); day = re.search(r'Published on:\s*</strong>\s*(\d\d/\d\d/20\d\d)', card)
            link = re.search(r'href="(' + re.escape(site) + r'[^"]+)"[^>]*aria-label="[^"]*View Details', card)
            about = re.search(r'<p>(.*?)</p>', card, re.S)
            if title and day and link: out.append({'title': n.plain(title[1], 300), 'about': n.plain(re.sub(r'\(PDF[^)]*\)', '', about[1] if about else ''), 400), 'date': n.iso(day[1]), 'url': link[1]})
    else:
        if 'Announcements' not in text: return None
        for row in re.findall(r'<tr[^>]*>(.*?)</tr>', text, re.S):
            c = re.findall(r'<td[^>]*>(.*?)</td>', row, re.S)
            if len(c) < 5: continue
            link = n.FILE.search(html.unescape(c[4]))
            out.append({'title': n.plain(c[0], 300), 'about': n.plain(c[1], 400), 'date': n.iso(c[2]), 'to': n.iso(c[3]), 'url': link[0] if link else site + LISTS[kind]})
    kept = []
    for x in out:
        if len(x['title']) < 5 or PRIVATE.search(x['title'] + ' ' + x['about']): continue
        if re.sub(r'\W+', '', x['about'].lower()) in re.sub(r'\W+', '', x['title'].lower()): x.pop('about')
        kept.append({'k': kind, **{k: v for k, v in x.items() if v}})
    return kept

key = lambda x: x['k'] + '|' + (x['url'] if '/uploads/' in x['url'] or x['k'] == 'press' else x['title'] + '|' + str(x.get('date')))
def merge(old, new, today):
    have = {key(x): x for x in old}
    for x in new: k = key(x); have[k] = {**x, 'seen': have[k]['seen'] if k in have else today}
    return sorted(have.values(), key=lambda x: (x.get('date') or x['seen'], x['title']), reverse=True)

def main(folder):
    today = (datetime.now(timezone.utc) + timedelta(hours=5, minutes=30)).date().isoformat(); failed, total = [], 0
    for d in SITES:
        path = f'{folder}/{slug(d)}.json'
        try: old = json.load(open(path))['items']
        except (OSError, ValueError): old = []
        new = []
        for kind, page in LISTS.items():
            page = MOVED.get((d, kind), page)
            try:
                with urllib.request.urlopen(urllib.request.Request(f'https://{SITES[d]}.nic.in/{page}', headers=n.AGENT), timeout=40) as r: got = parse(d, kind, r.read(3000000).decode('utf8', 'replace'))
            except Exception as e: got = None; print(d, kind, str(e)[:100])
            failed.append(f'{d} {kind}') if got is None else new.extend(got); time.sleep(1)
        items = merge(old, new, today); total += len(items)
        if items != old: os.makedirs(folder, exist_ok=True); open(path, 'w').write('{"items":[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in items) + '\n]}\n')
    print(total, 'kept; not read:', failed or 'none')
    if len(failed) > len(SITES): raise SystemExit('More than half of the lists could not be read')

if __name__ == '__main__':
    if sys.argv[1:] == ['parse']: x = json.load(sys.stdin); print(json.dumps(parse(x['d'], x['k'], x['page']), ensure_ascii=False))
    else: main(sys.argv[1] if len(sys.argv) > 1 else 'public/data/releases')
