#!/usr/bin/env python3
"""Tamil Nadu Data Watch: small helper for contributors' assistants. Python 3.8 or later, nothing to install.
For PDFs it uses pdftotext and pdftoppm (Poppler) and tesseract (languages eng and tam) when they are there.

  Set the private code first:  export TNDW_CODE=...      (Windows PowerShell:  $env:TNDW_CODE="...")
  python tndw.py status                       what was sent and what is left
  python tndw.py next                         the whole work for orders: shows one order; after the plan is written,
  python tndw.py next work/plan.json          sends the plan and shows the next order, until no work is left
  python tndw.py work facts 10                take 10 orders to read; each is reserved for 3 hours
  python tndw.py work sites 1                 take one official site to collect from
  python tndw.py text <task or PDF address>   download one PDF politely and write its text to work/<name>.json
  python tndw.py known <site>                 list what the website already has from this official site (work/known-<site>.json)
  python tndw.py new <file.json>              keep only the records or addresses the website does not have (writes <file>.new.json)
  python tndw.py send-facts <file.json>       send the plan written into that file
  python tndw.py send-records <file.json>     send a list of records (any number; sent 200 at a time)
  python tndw.py done <task> "note"           finish a task that has nothing more to give
"""
import hashlib, json, os, re, shutil, subprocess, sys, tempfile, time, urllib.error, urllib.parse, urllib.request, urllib.robotparser
SITE = os.environ.get('TNDW_SITE', 'https://tamil-nadu-data-watch.tndatawatch.workers.dev')
AGENT = 'TamilNaduDataWatch/1.0 (public-interest records explorer; contributor)'
WORK, PAUSE, MOST_PAGES, MOST_BYTES = 'work', 2.0, 40, 60_000_000

def api(method, path, body=None):
    code = os.environ.get('TNDW_CODE', '')
    if not code: sys.exit('Set TNDW_CODE to the private code first.')
    req = urllib.request.Request(SITE + '/api/partner/' + path, method=method, data=None if body is None else json.dumps(body, ensure_ascii=False).encode(),
        headers={'authorization': 'Bearer ' + code, 'content-type': 'application/json', 'user-agent': AGENT})
    for wait in (5, 20, 60, 0):
        try:
            with urllib.request.urlopen(req, timeout=60) as r: return json.load(r)
        except urllib.error.HTTPError as e:
            text = e.read().decode('utf-8', 'replace')[:500]
            if e.code in (500, 502, 503) and wait: time.sleep(wait); continue
            sys.exit(f'The site answered {e.code}: {text}')
        except (urllib.error.URLError, TimeoutError) as e:
            if not wait: sys.exit(f'The site could not be reached: {e}')
            time.sleep(wait)

def turn(host):
    """One request at a time for each official site, two seconds apart, also when several assistants work side by side."""
    folder = os.path.join(tempfile.gettempdir(), 'tndw-' + re.sub(r'[^a-z0-9]+', '-', host)); lock = folder + '.lock'
    while True:
        try: os.mkdir(lock); break
        except FileExistsError:
            try:
                if time.time() - os.path.getmtime(lock) > 90: os.rmdir(lock)
            except OSError: pass
            time.sleep(.3)
    try: wait = PAUSE - (time.time() - os.path.getmtime(folder))
    except OSError: wait = 0
    if wait > 0: time.sleep(wait)
    return folder, lock

def key(url):
    """One spelling of an address, the same as the website uses."""
    p = urllib.parse.urlsplit(url); path = re.sub(r'\s+', ' ', urllib.parse.unquote(p.path)).rstrip('/')
    return re.sub(r'^www\.', '', (p.netloc or '').lower()) + path + ('?' + p.query if p.query else '')

KNOWN = {}
def known(host):
    host = re.sub(r'^www\.', '', host.lower()); path = os.path.join(WORK, 'known-' + host + '.json')
    if host not in KNOWN:
        try: fresh = time.time() - os.path.getmtime(path) < 6 * 3600
        except OSError: fresh = False
        if not fresh: save(path, api('GET', 'known?host=' + urllib.parse.quote(host)))
        KNOWN[host] = set(json.load(open(path, encoding='utf-8'))['links'])
    return KNOWN[host]

def only_new(rows):
    out = []
    for r in rows:
        url = r if isinstance(r, str) else r.get('source', ''); host = urllib.parse.urlsplit(url).hostname or ''
        if not re.search(r'(^|\.)(gov\.in|nic\.in)$', host) or key(url) not in known(host): out.append(r)
    return out

RULES = {}
def allowed(url):
    p = urllib.parse.urlsplit(url); base = p.scheme + '://' + p.netloc
    if base not in RULES:
        rp = urllib.robotparser.RobotFileParser()
        try:
            with urllib.request.urlopen(urllib.request.Request(base + '/robots.txt', headers={'user-agent': AGENT}), timeout=20) as r: rp.parse(r.read(200000).decode('utf-8', 'replace').splitlines())
        except urllib.error.HTTPError as e: rp.parse(['User-agent: *', 'Disallow: /'] if e.code in (401, 403) else [])
        except Exception: rp.parse([])
        RULES[base] = rp
    return RULES[base].can_fetch(AGENT, url)

def fetch(url):
    if not re.search(r'(^|\.)(gov\.in|nic\.in)$', urllib.parse.urlsplit(url).hostname or ''): sys.exit('Only official sites (gov.in, nic.in).')
    if not allowed(url): sys.exit('The site’s robots.txt does not allow this address. Leave it.')
    parts = urllib.parse.urlsplit(url); url = urllib.parse.urlunsplit(parts._replace(path=urllib.parse.quote(parts.path, safe='/%')))
    folder, lock = turn(parts.netloc)
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={'user-agent': AGENT}), timeout=90) as r: body = r.read(MOST_BYTES + 1)
    except Exception as e: sys.exit(f'Not opened: {e}')
    finally: open(folder, 'w').close(); os.rmdir(lock)
    if len(body) > MOST_BYTES: sys.exit('The file is too large.')
    return body

def clean(t):
    t = re.sub(r'[\w.+-]+@[\w-]+(?:\.[\w-]+)+', '[email removed]', t.replace('\f', ''))
    t = re.sub(r'(?<![\d,.])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\d,])', '[phone removed]', t); t = re.sub(r'(?<!\d)\d{4}[ -]\d{4}[ -]\d{4}(?!\d)', '[number removed]', t)
    return re.sub(r'\n{3,}', '\n\n', re.sub(r'[ \t]+', ' ', t)).strip()

def pages_of(body):
    if body[:5] != b'%PDF-': sys.exit('This is not a PDF.')
    if not shutil.which('pdftotext'): sys.exit('Install Poppler (pdftotext, pdftoppm) first.')
    run = lambda *a: subprocess.run(a, capture_output=True, timeout=180).stdout.decode('utf-8', 'replace'); out = []
    with tempfile.TemporaryDirectory() as d:
        pdf = os.path.join(d, 'd.pdf'); open(pdf, 'wb').write(body); total = int((re.search(r'Pages:\s+(\d+)', run('pdfinfo', pdf)) or [0, 1])[1])
        for n in range(1, min(total, MOST_PAGES) + 1):
            text, method = clean(run('pdftotext', '-layout', '-f', str(n), '-l', str(n), pdf, '-')), 'text'
            if len(re.sub(r'\s', '', text)) < 60 and shutil.which('tesseract'):
                img = os.path.join(d, 'p%d' % n); run('pdftoppm', '-r', '300', '-gray', '-png', '-singlefile', '-f', str(n), '-l', str(n), pdf, img)
                text, method = clean(run('tesseract', img + '.png', 'stdout', '-l', 'eng+tam', '--psm', '4')), 'ocr'
            if text: out.append({'page': n, 'method': method, 'text': text})
    return total, out

def tasks(): 
    try: return json.load(open(os.path.join(WORK, 'tasks.json'), encoding='utf-8'))
    except (OSError, ValueError): return {}
def save(path, x): os.makedirs(os.path.dirname(path) or '.', exist_ok=True); open(path, 'w', encoding='utf-8').write(json.dumps(x, ensure_ascii=False, indent=1))
def show(x): print(json.dumps(x, ensure_ascii=False, indent=1))

LONGEST = 16000
def shown(pages):
    """The part of an order worth reading: up to the signature, and later pages with a total."""
    out, signed, left = [], False, LONGEST
    for p in pages:
        text = p['text']
        if signed and not re.search(r'total|மொத்தம்', text, re.I): continue
        if not signed and re.search(r'by\s+order\s+of\s+the\s+governor', text, re.I): signed = True
        if left < 300: break
        out.append(f"--- page {p['page']} ---\n{text[:left]}"); left -= len(text)
    return '\n'.join(out)
def read_json(name, other):
    try: return json.load(open(os.path.join(WORK, name), encoding='utf-8'))
    except (OSError, ValueError): return other
STEP = """
NOW: write the plan for this order as JSON to work/plan.json (UTF-8), then run
  python tndw.py next work/plan.json
That sends it and shows the next order. Do not stop, report or ask in between."""
def next_order(plan_file=None):
    if not shutil.which('pdftotext'): sys.exit('Install Poppler (pdftotext, pdftoppm) first.')
    now, tally = read_json('current.json', None), read_json('tally.json', {'accepted': 0, 'refused': 0, 'not_opened': 0, 'tables': 0})
    if plan_file and now:
        try: plan = json.load(open(plan_file, encoding='utf-8-sig'))
        except (OSError, ValueError) as e: sys.exit(f'The plan is not valid JSON: {e}. Correct work/plan.json and run the same command again.')
        got = api('POST', 'facts', {'id': now['id'], 'source': now['source'], 'model': os.environ.get('TNDW_MODEL', 'AI assistant'), 'plan': plan.get('plan', plan), 'pages': now['pages']})
        if got.get('accepted'):
            tally['accepted'] += 1; tally['tables'] += 1 if got['kept']['tables'] else 0; print('ACCEPTED', now['ref'], got['kept'])
        elif not now.get('again'):
            save(os.path.join(WORK, 'current.json'), {**now, 'again': True}); print('REFUSED', now['ref'], '- correct the plan once:'); show(got.get('problems')); print(STEP); return
        else:
            tally['refused'] += 1; api('POST', 'done', {'task': now['task'], 'note': 'Refused twice: ' + '; '.join(got.get('problems') or [])[:300]}); print('REFUSED twice, left out:', now['ref'])
        save(os.path.join(WORK, 'tally.json'), tally); os.remove(os.path.join(WORK, 'current.json')); os.replace(plan_file, os.path.join(WORK, 'last-plan.json')); now = None
    elif plan_file: print('No order is open; here is the next one.')
    missed = 0
    while not now:
        queue = [t for t in read_json('queue.json', []) if t['until'] > time.time()]
        if not queue: queue = [{**t, 'until': time.time() + 2.5 * 3600} for t in api('GET', 'work?kind=facts&limit=1')['tasks']]
        if not queue: print('No work is left. Finished:', tally); return
        t = queue.pop(0); save(os.path.join(WORK, 'queue.json'), queue)
        try: total, pages = pages_of(fetch(t['source']))
        except (SystemExit, Exception) as e:
            # It stays reserved and is given out again later: an address that does not open now may open tomorrow.
            tally['not_opened'] += 1; missed += 1; save(os.path.join(WORK, 'tally.json'), tally); print('Not opened, left for later:', t['ref'], '-', str(e)[:120])
            if missed >= 4: sys.exit('Four files in a row did not open. The government site is probably slow: wait 10 minutes, then run "python tndw.py next" again.')
            continue
        if sum(len(p['text']) for p in pages) < 300:
            tally['not_opened'] += 1; save(os.path.join(WORK, 'tally.json'), tally); api('POST', 'done', {'task': t['task'], 'note': 'No readable text in the PDF.'}); continue
        now = {k: t[k] for k in ('task', 'id', 'ref', 'dept', 'title', 'date', 'source')}; now.update(pages=pages, total=total); save(os.path.join(WORK, 'current.json'), now)
    print('SO FAR', tally); print(f"\nORDER {now['ref']} | {now['dept']} | {now['date']}\nSUBJECT {now['title']}\n\n{shown(now['pages'])}\n{STEP}")

def main(a):
    for f in (sys.stdout, sys.stderr):
        try: f.reconfigure(encoding='utf-8', errors='replace')
        except AttributeError: pass
    if not a or a[0] in ('-h', '--help', 'help'): print(__doc__); return
    if a[0] == 'next': next_order(a[1] if len(a) > 1 else None)
    elif a[0] == 'status': show(api('GET', 'status'))
    elif a[0] == 'work':
        got = api('GET', 'work?kind=%s&limit=%s' % (a[1], a[2] if len(a) > 2 else '10'))
        for t in got['tasks']: save(os.path.join(WORK, 'task-' + hashlib.sha256(t['task'].encode()).hexdigest()[:12] + '.json'), t)
        show(got)
    elif a[0] == 'known': print(len(known(a[1])), 'documents of this site are already on the website')
    elif a[0] == 'new':
        d = json.load(open(a[1], encoding='utf-8')); rows = d['records'] if isinstance(d, dict) else d; left = only_new(rows); target = re.sub(r'\.json$', '', a[1]) + '.new.json'
        save(target, left); print(f'{len(rows) - len(left)} already known, {len(left)} new: {target}')
    elif a[0] == 'text':
        t = {'source': a[1]}
        if not a[1].startswith('http'): t = json.load(open(os.path.join(WORK, 'task-' + hashlib.sha256(a[1].encode()).hexdigest()[:12] + '.json'), encoding='utf-8'))
        total, pages = pages_of(fetch(t['source'])); path = os.path.join(WORK, 'text-' + hashlib.sha256(t['source'].encode()).hexdigest()[:12] + '.json')
        save(path, {**{k: t[k] for k in ('id', 'task', 'ref', 'title', 'date') if k in t}, 'source': t['source'], 'total_pages': total, 'model': '', 'plan': None, 'pages': pages}); print(path, f'{len(pages)} of {total} pages')
    elif a[0] == 'send-facts':
        d = json.load(open(a[1], encoding='utf-8')); show(api('POST', 'facts', {k: d.get(k) for k in ('id', 'source', 'model', 'plan', 'pages')}))
    elif a[0] == 'send-records':
        d = json.load(open(a[1], encoding='utf-8')); every = d['records'] if isinstance(d, dict) else d; rows = only_new(every); total = {'not_sent_already_known': len(every) - len(rows), 'received': 0, 'added': 0, 'updated': 0, 'already_known': 0}; refused = []
        for i in range(0, len(rows), 200):
            r = api('POST', 'records', {'records': rows[i:i + 200]}); refused += [{**x, 'index': x['index'] + i} for x in r['refused']]
            for k in ('received', 'added', 'updated', 'already_known'): total[k] += r[k]
            time.sleep(1)
        show({**total, 'refused': refused[:50], 'refused_total': len(refused)})
    elif a[0] == 'done': show(api('POST', 'done', {'task': a[1], 'note': ' '.join(a[2:])}))
    else: print(__doc__)
if __name__ == '__main__': main(sys.argv[1:])
