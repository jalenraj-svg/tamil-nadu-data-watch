"""Letters of award found among the papers of awarded tenders, read by fixed rules from the published text files of the Reclaim Chennai tender archive.
python scripts/award-letters.py <folder with the files> [output folder]
No AI and no database. Only the kind of paper, its own number and date, the period of the contract and an amount that can be proved are kept: never an
address, a telephone number or the text itself. An amount counts only when it is the award value the portal gives, or, where the portal gives none,
when the letter itself says it is the contract price and it is near the estimate."""
import hashlib, importlib.util, json, os, re, sys
from datetime import date
SHARDS = 64
shard = lambda i: sum(map(ord, i)) % SHARDS
gap = r'[\s\-_.]*'
KINDS = [('loa', rf'letter{gap}of{gap}(?:acceptance|accept|award|intent)|\bLOA\b|ஏற்புக்?\s*கடித'), ('work', rf'work{gap}order|பணி\s*(?:ஆணை|உத்தரவு)|வேலை\s*(?:ஆணை|உத்தரவு)'), ('supply', rf'(?:supply|purchase){gap}order|வழங்கல்\s*ஆணை'),
         ('award', rf'award{gap}of{gap}(?:the{gap})?(?:contract|work|tender)|(?:work|contract|tender)\s+(?:is|has\s+been|was)\s+(?:hereby\s+)?awarded|awarded\s+to\s+m')]
def header(text):
    """The part of a letter above its subject and references: only there are a number and a date the letter's own."""
    m = re.search(r'(?:^|\n)\W{0,4}(?:Sub(?:ject)?|Ref(?:erence)?|பொருள்|பார்வை)\b\W{0,4}', text[:1500], re.I); return text[:m.start()] if m and m.start() > 40 else text[:600]
def kind_of(name, text):
    """What the paper calls itself: its file name first, then whichever name stands first in its opening lines. Bid comparisons and minutes are not letters."""
    head, n = text[:1500], re.sub(r'[\d_\-.]+', ' ', name.lower()); sheet = re.search(r'comparative|BOQ\s*Summary|Bid\s*Rank', text[:700], re.I)
    if sheet or re.search(r'compar|\bboq\b|minutes|evaluation', n): return 'comparison'
    if re.search(r'\bloa\b|acceptance', n): return 'loa'
    if re.search(r'work ?order', n): return 'work'
    if re.search(r'(supply|purchase) ?order', n): return 'supply'
    if re.search(r'minutes\s+of|tender\s+(?:scrutiny|evaluation|award)\s+committee|evaluation\s+report|தீர்மான', text[:900], re.I): return 'other'
    found = sorted((m.start(), k) for k, p in KINDS if (m := re.search(p, head, re.I))); return found[0][1] if found else 'other'
MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split()
def dates(text):
    for m in re.finditer(r'(?<!\d)(\d{1,2})\s*[./\-]\s*(\d{1,2})\s*[./\-]\s*(20\d\d)(?!\d)|(?<!\d)(\d{1,2})(?:st|nd|rd|th)?[\s\-]+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s,\-]+(20\d\d)(?!\d)', text, re.I):
        if re.search(r'(?:from|to|upto|until|till)\W*$', text[max(0, m.start() - 12):m.start()], re.I): continue
        try: yield date(int(m[3]), int(m[2]), int(m[1])) if m[3] else date(int(m[6]), MONTHS.index(m[5].lower()) + 1, int(m[4]))
        except ValueError: pass
def letter_date(text, closing, awarded):
    """The first date above the subject line that comes after the bid deadline and no later than 90 days after the award was entered."""
    for d in dates(header(text)):
        if closing < d and (not awarded or (d - awarded).days <= 90) and (d - closing).days <= 400: return d.isoformat()
def amounts(text):
    for m in re.finditer(r'(?<![\d,.])(\d{1,3}(?:,\d{2,3})+|\d{4,12})(?:\.(\d{1,2}))?(?![\d,])', text): yield float(m[1].replace(',', '') + '.' + (m[2] or '0'))
def amount(text, known, est):
    if known: return (known, 'same') if any(abs(a - known) < 1 for a in amounts(text)) else (None, None)
    m = re.search(r'(?:contract\s+(?:price|value|amount)|for\s+an?\s+amount|accepted\s+(?:value|amount|rate)|value\s+of\s+(?:the\s+)?contract|work\s+order\s+amount)[^\d]{0,60}((?:\d{1,3}(?:,\d{2,3})+|\d{4,12})(?:\.\d{1,2})?)', text, re.I)
    if m and est:
        a = float(m[1].replace(',', ''))
        if .5 * est <= a <= 1.3 * est: return a, 'letter'
    return None, None
def period(text):
    m = re.search(r'(?:contract|completion|work)\s+period|period\s+(?:of|for)\s+(?:completion|contract|work)|time\s+(?:of|for)\s+completion', text, re.I)
    n = m and re.match(r'[^\d]{0,40}(\d{1,3})\s*(?:\([^)]{0,25}\)\s*)?(days?|months?)\b', text[m.end():], re.I)
    return n[1] + (' d' if n[2].lower().startswith('d') else ' m') if n and 0 < int(n[1]) <= 730 else None
def number(text):
    m = re.search(r'\b((?:TRP|Roc|R\.?\s?C|Rc|Lr|Letter|L\.?A|Na\.?\s?Ka|Proc|W\.?\s?O|LOA)\.?\s*No\.?\s*[:.\-]?\s*[A-Za-z0-9][A-Za-z0-9./\-]{3,34}\d)(?=\s*(?:,|;|\n|$|dt|dated?\b))', header(text), re.I)
    v = m and re.sub(r'\s+', ' ', m[1]); return v if v and '/' in v and not re.search(r'\d{9}', v) else None
def read(name, text, method, t):
    """One paper as the page shows it, or None when it is not a letter of award."""
    k = kind_of(name, text)
    if k in ('comparison', 'other'): return None
    a, by = amount(text, t['known'], t['est']); clean = 'ocr' not in str(method).lower(); out = {'k': k, 'on': letter_date(text, t['closing'], t['awarded']), 'amt': a, 'by': by, 'for': period(text), 'no': number(text) if clean else None}
    return {k: v for k, v in out.items() if v is not None}

def main(folder, target):
    import duckdb, urllib.request
    spec = importlib.util.spec_from_file_location('ti', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tender-insights.py')); ti = importlib.util.module_from_spec(spec); spec.loader.exec_module(ti)
    listing = json.load(urllib.request.urlopen(urllib.request.Request(ti.LIST, headers=ti.AGENT), timeout=60)); os.makedirs(folder, exist_ok=True)
    files = {t['table']: [f for f in t.get('files', []) if f['format'] == 'parquet'] for t in listing['tables'] if t['table'] in ('tenders', 'bids', 'documents', 'document_text')}
    picked = {f'{t}-{n}' if t == 'document_text' else t: f for t, fs in files.items() for n, f in enumerate(fs)}
    sums, mine = {k: f['sha256'] for k, f in sorted(picked.items())}, hashlib.sha256(open(os.path.abspath(__file__), 'rb').read()).hexdigest()[:12]; summary = os.path.join(target, 'summary.json')
    try: old = json.load(open(summary))
    except (OSError, ValueError): old = {}
    if old.get('files') == sums and old.get('rules') == mine: print('The archive’s files have not changed'); return
    for name, f in picked.items():
        if not f['url'].startswith(ti.HOST) or not re.fullmatch(r'[0-9a-f]{64}', f['sha256']): raise SystemExit('Unexpected address or checksum: ' + name)
    ti.download(folder, {k: f for k, f in picked.items() if not os.path.exists(f'{folder}/{k}.parquet')}); db = duckdb.connect()
    for t in ('tenders', 'bids', 'documents'): db.execute(f"CREATE VIEW {t} AS SELECT * FROM read_parquet('{folder}/{t}.parquet')")
    db.execute(f"CREATE VIEW texts AS SELECT * FROM read_parquet('{folder}/document_text-*.parquet')")
    db.execute("""CREATE TABLE a AS SELECT t.tender_id id, try_cast(t.closing_at AS TIMESTAMP)::DATE closing, try_cast(t.awarded_at AS TIMESTAMP)::DATE awarded, nullif(try_cast(t.value_inr AS DOUBLE),0) est,
      coalesce(nullif(try_cast(t.award_value_inr AS DOUBLE),0), b.v) known FROM tenders t LEFT JOIN (SELECT tender_id, min(try_cast(awarded_value_inr AS DOUBLE)) v FROM bids WHERE lower(status)='accepted-aoc' AND try_cast(awarded_value_inr AS DOUBLE)>0 GROUP BY 1 HAVING count(*)=1) b USING(tender_id)
      WHERE (t.awarded_at IS NOT NULL OR t.award_stage IS NOT NULL) AND t.cancelled_at IS NULL AND try_cast(t.closing_at AS TIMESTAMP) IS NOT NULL""")
    stats = {'awarded': db.execute('SELECT count(*) FROM a').fetchone()[0], 'with_paper': 0, 'with_text': 0, 'letters': 0, 'kinds': {}, 'dated': 0, 'amount_same': 0, 'amount_letter': 0, 'amount_not_found': 0, 'period': 0, 'numbered': 0, 'ocr': 0}
    stats['with_paper'] = db.execute("SELECT count(DISTINCT d.tender_id) FROM documents d JOIN a ON a.id=d.tender_id WHERE d.section ILIKE 'award of contract%'").fetchone()[0]
    cur = db.execute(f"""SELECT a.id, a.closing, a.awarded, a.est, a.known, d.document_id, d.filename, x.method, left(x.text,20000) FROM documents d JOIN a ON a.id=d.tender_id JOIN texts x ON x.document_id=d.document_id WHERE d.section ILIKE 'award of contract%' AND length(x.text)>80""")
    best, seen = {}, set(); rank = {'loa': 0, 'work': 1, 'supply': 1, 'award': 2}
    while rows := cur.fetchmany(5000):
        for i, closing, awarded, est, known, doc, name, how, text in rows:
            seen.add(i); r = read(name or '', text, how, {'closing': closing, 'awarded': awarded, 'est': est, 'known': known})
            if not r: continue
            r['d'] = doc; r['x'] = 1 if known else 0; r['o'] = 1 if 'ocr' in str(how).lower() else 0; old = best.get(i)
            if not old or (rank[r['k']], -len(r), doc) < (rank[old['k']], -len(old), old['d']): best[i] = r
    stats['with_text'] = len(seen); stats['letters'] = len(best)
    for r in best.values():
        stats['kinds'][r['k']] = stats['kinds'].get(r['k'], 0) + 1; stats['dated'] += 'on' in r; stats['period'] += 'for' in r; stats['numbered'] += 'no' in r; stats['ocr'] += r['o']
        stats['amount_same'] += r.get('by') == 'same'; stats['amount_letter'] += r.get('by') == 'letter'; stats['amount_not_found'] += bool(r['x'] and 'amt' not in r)
    if old and stats['letters'] < .9 * old['letters']: raise SystemExit('Far fewer letters than last week; the files are kept as they are')
    os.makedirs(target, exist_ok=True); out = [{} for _ in range(SHARDS)]
    for i, r in best.items(): r.pop('x'); (r['o'] or r.pop('o')); out[shard(i)][i] = r
    for n, f in enumerate(out):
        with open(os.path.join(target, f'{n}.json'), 'w') as o: o.write('{\n' + ',\n'.join(json.dumps(k) + ':' + json.dumps(f[k], ensure_ascii=False, separators=(',', ':')) for k in sorted(f)) + '\n}\n')
    json.dump({'as_of': max(str(f.get('generated_at', ''))[:10] for f in picked.values()), 'rules': mine, 'files': sums, **stats}, open(summary, 'w'), ensure_ascii=False, indent=1); print(json.dumps(stats))

if __name__ == '__main__':
    if sys.argv[1] == 'read': print(json.dumps([read(x['name'], x['text'], x.get('method', ''), {**{k: date.fromisoformat(x[k]) if x.get(k) else None for k in ('closing', 'awarded')}, 'known': x.get('known'), 'est': x.get('est')}) for x in json.load(sys.stdin)], ensure_ascii=False))
    else: main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'public/data/tenders/letters')
