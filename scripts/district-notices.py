"""Tender notices on the districts' own official websites. Small works, auctions and calls that a district office advertises there and in newspapers
are not always on the e-tender portal. python scripts/district-notices.py [output file]
One page for each district, read twice a day and one after another. Only what the list itself says is kept: title, description, dates and the link.
Nothing seen before is ever removed. Telephone numbers and e-mail addresses are taken out. No AI and no database."""
import html, json, os, re, sys, time, urllib.request
from datetime import date, datetime, timedelta, timezone
# Chennai and Virudhunagar have no list of tenders on their sites (checked 29 December 2026).
SITES = {'Ariyalur': 'ariyalur', 'Chengalpattu': 'chengalpattu', 'Coimbatore': 'coimbatore', 'Cuddalore': 'cuddalore', 'Dharmapuri': 'dharmapuri', 'Dindigul': 'dindigul', 'Erode': 'erode', 'Kallakurichi': 'kallakurichi', 'Kancheepuram': 'kancheepuram', 'Kanniyakumari': 'kanniyakumari', 'Karur': 'karur', 'Krishnagiri': 'krishnagiri', 'Madurai': 'madurai', 'Mayiladuthurai': 'mayiladuthurai', 'Nagapattinam': 'nagapattinam', 'Namakkal': 'namakkal', 'The Nilgiris': 'nilgiris', 'Perambalur': 'perambalur', 'Pudukkottai': 'pudukkottai', 'Ramanathapuram': 'ramanathapuram', 'Ranipet': 'ranipet', 'Salem': 'salem', 'Sivagangai': 'sivaganga', 'Tenkasi': 'tenkasi', 'Thanjavur': 'thanjavur', 'Theni': 'theni', 'Thoothukudi': 'thoothukudi', 'Tiruchirappalli': 'tiruchirappalli', 'Tirunelveli': 'tirunelveli', 'Tirupathur': 'tirupathur', 'Tiruppur': 'tiruppur', 'Tiruvallur': 'tiruvallur', 'Tiruvannamalai': 'tiruvannamalai', 'Tiruvarur': 'tiruvarur', 'Vellore': 'vellore', 'Villupuram': 'viluppuram'}
page_of = lambda d: f"https://{SITES[d]}.nic.in/notice_category/{'tender' if d == 'Tiruvannamalai' else 'tenders'}/"
AGENT = {'user-agent': 'TamilNaduDataWatch/1.0 (public-interest records; +https://tamil-nadu-data-watch.tndatawatch.workers.dev)'}
FILE = re.compile(r'https://(?:cdn\.s3waas\.gov\.in|[a-z-]+\.nic\.in)/[^\s"<>]+')
def plain(s, most):
    s = html.unescape(re.sub(r'<[^>]+>', ' ', s)); s = re.sub(r'[\w.+-]+@[\w-]+\.[\w.]+|(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)|(?<!\d)0\d{2,4}[\s-]\d{6,8}(?!\d)', '', s); s = re.sub(r'\s+', ' ', s).strip()
    return s if len(s) <= most else s[:most - 1].rsplit(' ', 1)[0] + '…'
def iso(s):
    m = re.search(r'(\d{2})/(\d{2})/(20\d\d)', s)
    try: return date(int(m[3]), int(m[2]), int(m[1])).isoformat() if m else None
    except ValueError: return None
def parse(district, text):
    """The rows of the list, or None when the page is not the page we know: then the site has changed and nothing is concluded from it."""
    if 'notice_category' not in text or not re.search(r'<h1[^>]*>\s*Tenders?\s*</h1>|Sorry, no notice matched', text, re.I): return None
    out = []
    for row in re.findall(r'<tr[^>]*>(.*?)</tr>', text, re.S):
        c = re.findall(r'<td[^>]*>(.*?)</td>', row, re.S)
        if len(c) < 5: continue
        title, about, link = plain(c[0], 300), plain(c[1], 600), FILE.search(html.unescape(c[4]))
        if len(title) < 5: continue
        n = {'d': district, 'title': title, 'from': iso(c[2]), 'to': iso(c[3]), 'url': link[0] if link else page_of(district)}
        if about and re.sub(r'\W+', '', about.lower()) != re.sub(r'\W+', '', title.lower()): n['about'] = about
        if re.search(r'tntenders\.gov\.in', c[1]): n['portal'] = 1
        out.append(n)
    if not out and not re.search(r'Sorry, no notice matched', text, re.I): return None
    return out
key = lambda n: n['d'] + '|' + (n['url'] if FILE.match(n['url']) and '/uploads/' in n['url'] else n['title'] + '|' + str(n['from']))
def merge(old, new, today):
    """Known notices keep the day they were first seen; dates and wording follow the site. Nothing is removed."""
    have = {key(n): dict(n) for n in old}
    for n in new: k = key(n); have[k] = {**n, 'seen': have[k]['seen'] if k in have else today}
    return sorted(have.values(), key=lambda n: (n['from'] or n['seen'], n['d'], n['title']), reverse=True)

def main(target):
    try: old = json.load(open(target))
    except FileNotFoundError: old = {'notices': []}
    today = (datetime.now(timezone.utc) + timedelta(hours=5, minutes=30)).date().isoformat(); new, failed = [], []
    for d in SITES:
        try:
            with urllib.request.urlopen(urllib.request.Request(page_of(d), headers=AGENT), timeout=40) as r: got = parse(d, r.read(3000000).decode('utf8', 'replace'))
        except Exception as e: got = None; print(d, str(e)[:100])
        failed.append(d) if got is None else new.extend(got); time.sleep(1)
    notices = merge(old['notices'], new, today); print(len(new), 'on the sites,', len(notices), 'kept,', 'not read:', failed or 'none')
    previous = old.get('coverage', {})
    coverage = {d: {'ok': d not in failed, 'last': previous.get(d, {}).get('last') if d in failed else today} for d in SITES}
    if notices != old['notices'] or coverage != previous:
        os.makedirs(os.path.dirname(target) or '.', exist_ok=True)
        with open(target, 'w') as out:
            out.write('{"coverage":' + json.dumps(coverage, separators=(',', ':')) + ',"notices":[\n')
            out.write(',\n'.join(json.dumps(n, ensure_ascii=False, separators=(',', ':')) for n in notices) + '\n]}\n')
    if len(failed) > len(SITES) / 3: raise SystemExit('More than a third of the sites could not be read')

if __name__ == '__main__':
    if sys.argv[1:] == ['parse']: x = json.load(sys.stdin); print(json.dumps([parse('Salem', x['page']), merge(x['old'], x['new'], '2026-12-30')], ensure_ascii=False))
    else: main(sys.argv[1] if len(sys.argv) > 1 else 'public/data/notices/districts.json')
