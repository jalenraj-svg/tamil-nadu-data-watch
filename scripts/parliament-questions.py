"""Questions in the Rajya Sabha and Lok Sabha that mention Tamil Nadu, from Parliament's own lists. python scripts/parliament-questions.py
Only the subject, ministry, date, number and the link to the official PDF are kept; no names, no figures, no summaries. A question is kept when its
subject or its wording names Tamil Nadu or one of its places; an answer that only lists all states in a table is not. One entry for each house,
session, kind and number. Nothing is removed. No AI and no database."""
import hashlib, json, os, re, subprocess, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
AGENT = {'user-agent': 'TamilNaduDataWatch/1.0 (public-interest records; +https://tamil-nadu-data-watch.tndatawatch.workers.dev)'}
TARGET, DONE = 'public/data/parliament/questions.json', 'data/parliament-checked.json'
RS = 'https://rsdoc.nic.in/Question/Search_Questions?whereclause='
LS = 'https://sansad.in/api_ls/question/qetFilteredQuestionsAns?loksabhaNo=18&locale=en&pageSize=100&sessionNumber=%d&pageNo=%d'
FIRST_RS, FIRST_LS = 267, 7  # the first sessions read: from 2025 in the Rajya Sabha, from 2026 in the Lok Sabha
MOST = int(os.environ.get('MOST_PDFS', '1800'))  # Lok Sabha PDFs opened in one run; the rest follows in the next run
MINUTES = int(os.environ.get('MINUTES', '40'))  # no PDF is opened after this, so that what was read is always saved
PLACES = re.compile(r'\b(tamil\s*nadu|chennai|coimbatore|madurai|tiruchirappalli|tiruchi|trichy|salem|tirunelveli|tiruppur|erode|vellore|thoothukudi|tuticorin|thanjavur|dindigul|kanch(?:ee|i)puram|kann?[iy]akumari|krishnagiri|dharmapuri|namakkal|nilgiris|cuddalore|nagapattinam|ramanathapuram|rameswaram|sivaganga[i]?|virudhunagar|theni|tenkasi|ranipet|tirupathur|tiruvallur|tiruvannamalai|tiruvarur|vill?upuram|kallakurichi|chengalpattu|mayiladuthurai|perambalur|ariyalur|pudukkottai|karur|hosur|ennore|kattupalli|kudankulam|kalpakkam|sriperumbudur)(?![a-z])', re.I)
key = lambda q: f"{q['h']}|{q['s']}|{q['t']}|{q['no']}"
def mentions(text): return bool(PLACES.search(re.sub(r'<[^>]+>', ' ', text or '')))
def fetch(url, most=20_000_000):
    url = urllib.parse.quote(url, safe=':/?&=%')
    for attempt in (1, 2):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=90) as r: return r.read(most)
        except Exception:
            if attempt == 2: raise
            time.sleep(5)
def question(house, session, no, starred, day, title, ministry, url):
    d = re.match(r'(\d{2})\.(\d{2})\.(20\d\d)$', str(day or '').strip())
    if not (d and no and title and str(url).startswith('https://sansad.in/')): return None
    return {'h': house, 's': session, 'no': int(no), 't': 'S' if starred else 'U', 'd': f'{d[3]}-{d[2]}-{d[1]}', 'title': ' '.join(str(title).split())[:300], 'min': ' '.join(str(ministry or '').split()).title()[:120], 'url': url}
def from_rs(session, rows):
    out = [question('RS', session, x.get('qno'), str(x.get('qtype')).strip() == 'STARRED', x.get('ans_date'), x.get('qtitle'), x.get('min_name'), x.get('files')) for x in rows if mentions(f"{x.get('qtitle')} {x.get('qn_text')}")]
    return [q for q in out if q]
def from_ls(session, x): return question('LS', session, x.get('quesNo'), x.get('type') == 'STARRED', x.get('date'), x.get('subjects'), x.get('ministry'), x.get('questionsFilePath'))
def asked(text):
    """The question itself: what stands before the heading of the answer. Without that heading, only the first page's worth."""
    at = re.search(r'\n\s*ANSWER\b', text)
    return text[:at.start()] if at and at.start() < 8000 else text[:3000]
def pdf_text(url):
    r = subprocess.run(['pdftotext', '-f', '1', '-l', '3', '-', '-'], input=fetch(url), capture_output=True, timeout=60)
    if r.returncode: raise ValueError('not a readable PDF')
    return r.stdout.decode('utf8', 'replace')
def merge(old, new, today):
    """Known questions keep the day they were first seen; a changed subject or link is followed and the earlier one is kept. Nothing is removed."""
    have = {key(q): dict(q) for q in old}
    for q in new:
        was = have.get(key(q))
        if not was: have[key(q)] = {**q, 'seen': today}; continue
        changed = {f: was[f] for f in ('title', 'url', 'd', 'min') if was[f] != q[f]}
        if changed: have[key(q)] = {**was, **q, 'was': [*was.get('was', []), {**changed, 'until': today}]}
    return sorted(have.values(), key=lambda q: (q['d'], q['h'], q['t'], q['no']), reverse=True)
def load(path, empty):
    try: return json.load(open(path))
    except FileNotFoundError: return empty
def main():
    old, done = load(TARGET, {'questions': []})['questions'], load(DONE, {})
    today = (datetime.now(timezone.utc) + timedelta(hours=5, minutes=30)).date().isoformat(); new, failed = [], []
    # Rajya Sabha: the list carries the wording of each question. Sessions already read are not read again, except the two latest.
    s, latest = FIRST_RS, max([q['s'] for q in old if q['h'] == 'RS'], default=0)
    while True:
        if s >= latest - 1 or f'RS{s}' not in done:
            try: rows = json.loads(fetch(RS + 'ses_no%3D' + str(s)))
            except Exception as e: failed.append(f'RS {s}: {str(e)[:80]}'); break
            if not rows: break
            new += from_rs(s, rows); done[f'RS{s}'] = 1; time.sleep(1)
        s += 1
    # Lok Sabha: the list has only the subject, so the question in each PDF is read, once.
    sessions, s = [], FIRST_LS
    while True:
        try: first = json.loads(fetch(LS % (s, 1)))[0]
        except Exception as e: failed.append(f'LS {s}: {str(e)[:80]}'); break
        if not first['listOfQuestions']: break
        sessions.append((s, first)); s += 1
    opened, stop = 0, time.monotonic() + MINUTES * 60
    def fingerprint(q):
        return hashlib.sha256(json.dumps(q, sort_keys=True).encode()).hexdigest()[:24]
    def read(q):
        if time.monotonic() > stop: return q, None, None
        try:
            text = asked(pdf_text(q['url']))
            if not text.strip(): raise ValueError('empty question text')
            return q, mentions(text), None
        except Exception as e: return q, None, str(e)[:60]
    for s, first in reversed(sessions):
        # Old checkpoints held only IDs. Revisit those gradually under the same PDF budget.
        seen = done.get(f'LS{s}', {})
        if not isinstance(seen, dict): seen = {}
        page, rows, total = 1, first['listOfQuestions'], int(first.get('totalRecordSize') or 0)
        while rows:
            unread = []
            for x in rows:
                q = from_ls(s, x)
                if not q: continue
                mark = f"{q['t']}{q['no']}"
                if mentions(q['title']): new.append(q); seen[mark] = fingerprint(q)
                elif seen.get(mark) != fingerprint(q) and opened + len(unread) < MOST and time.monotonic() < stop: unread.append(q)
            # Three at a time: the site answers slowly.
            with ThreadPoolExecutor(3) as pool:
                for q, hit, error in pool.map(read, unread):
                    mark = f"{q['t']}{q['no']}"
                    if error: failed.append(f'LS {s} {mark}: {error}')
                    opened += 1
                    if hit is None: continue
                    seen[mark] = fingerprint(q)
                    if hit: new.append(q)
            if page * 100 >= total: break
            page += 1
            try: rows = json.loads(fetch(LS % (s, page)))[0]['listOfQuestions']
            except Exception as e: failed.append(f'LS {s} page {page}: {str(e)[:80]}'); break
        done[f'LS{s}'] = dict(sorted(seen.items()))
    kept = merge(old, new, today)
    print(len(new), 'found,', len(kept), 'kept,', opened, 'PDFs opened,', len(failed), 'not read', failed[:10])
    os.makedirs(os.path.dirname(TARGET), exist_ok=True)
    if kept != old: open(TARGET, 'w').write('{"questions":[\n' + ',\n'.join(json.dumps(q, ensure_ascii=False, separators=(',', ':')) for q in kept) + '\n]}\n')
    open(DONE, 'w').write(json.dumps(done, separators=(',', ':')) + '\n')
    if failed and not new: sys.exit(1)
if __name__ == '__main__': main()
