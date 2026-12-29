"""Facts about public buying, counted from the published bulk files of the Reclaim Chennai tender archive.
python scripts/tender-insights.py <folder with the files> [output file]
No AI, no database. Files are fetched only when their published checksum is new. Every figure is a count or a median of what the archive holds;
awards whose value is doubtful (public/checks/awards.json) are left out of all sums. Names of single persons are not listed: only names that say
they are a firm, a society or a public body."""
import hashlib, json, os, re, sys, urllib.request
import duckdb
LIST, HOST = 'https://api.reclaim.city/tenders/v1/bulk', 'https://tenders.reclaimchennai.city/'
AGENT = {'user-agent': 'TamilNaduDataWatch/1.0 (public-interest records explorer)'}
TABLES = ['tenders', 'bids', 'corrigenda', 'series', 'series_members', 'cmrl_awards']
FIRM = r"\b(pvt|private|ltd|limited|llp|company|co|corporation|corpn|constructions?|builders?|enterprises?|engineers?|engineering|infra\w*|projects?|traders?|agenc\w+|industr\w+|associates?|contractors?|society|sangam|electricals?|technolog\w+|systems?|solutions?|services?|works|motors|pharma\w*|laborator\w+|surgicals?|foundation|trust|bros|brothers|sons|and co|jv|joint venture|consortium|developers?|suppliers?|stores?|mills?|chemicals?|steels?|pipes?|power|energy|travels|transports?|hitech|tech|india|group)\b"

def fetch(folder):
    os.makedirs(folder, exist_ok=True)
    listing = json.load(urllib.request.urlopen(urllib.request.Request(LIST, headers=AGENT), timeout=60))
    picked = {}
    for t in listing['tables']:
        for f in t.get('files', []):
            if t['table'] in TABLES and f['format'] == 'parquet': picked[t['table']] = f
    missing = [t for t in TABLES if t not in picked]
    if missing: raise SystemExit('Not in the list of files: ' + ', '.join(missing))
    for name, f in picked.items():
        if not f['url'].startswith(HOST) or not re.fullmatch(r'[0-9a-f]{64}', f['sha256']): raise SystemExit('Unexpected address or checksum: ' + name)
    return picked

def download(folder, picked):
    for name, f in picked.items():
        path, digest = os.path.join(folder, name + '.parquet'), hashlib.sha256()
        with urllib.request.urlopen(urllib.request.Request(f['url'], headers=AGENT), timeout=900) as r, open(path, 'wb') as out:
            for part in iter(lambda: r.read(1 << 20), b''): digest.update(part); out.write(part)
        if digest.hexdigest() != f['sha256']: raise SystemExit(name + ': the download does not match its checksum')

def count(folder, doubtful):
    db = duckdb.connect()
    for t in TABLES: db.execute(f"CREATE VIEW {t} AS SELECT * FROM read_parquet('{folder}/{t}.parquet')")
    db.execute('CREATE TABLE doubt(id VARCHAR)')
    if doubtful: db.executemany('INSERT INTO doubt VALUES(?)', [[d] for d in doubtful])
    rows = lambda q, *a: [dict(zip([c[0] for c in db.description], r)) for r in db.execute(q, a).fetchall()]
    db.execute(f"""CREATE TABLE t AS SELECT tender_id id, trim(split_part(organisation,'||',1)) org, title, category, tender_type kind, product_category product, try_cast(value_inr AS DOUBLE) est,
      try_cast(published_at AS TIMESTAMP) published, try_cast(closing_at AS TIMESTAMP) closing, try_cast(awarded_at AS TIMESTAMP) awarded, cancelled_at IS NOT NULL cancelled, coalesce(try_cast(corrigendum_count AS INT),0) changes,
      nullif(trim(awarded_to),'') winner, CASE WHEN tender_id IN (SELECT id FROM doubt) THEN NULL ELSE nullif(try_cast(award_value_inr AS DOUBLE),0) END paid, award_stage IS NOT NULL OR awarded_at IS NOT NULL done FROM tenders""")
    # The portal overwrites the publication date of a tender edited later (publishedWrong in src/shared.js). The tender then counts in the year of its number.
    db.execute("UPDATE t SET published=NULL WHERE published>=closing OR published::DATE>awarded::DATE OR year(published)>try_cast(left(id,4) AS INT)+1")
    db.execute("UPDATE t SET awarded=NULL WHERE awarded<closing OR awarded>now()")
    # A very large award without any estimate cannot be compared with anything: one drain work stands at ₹952 crore. It is counted, its value is not.
    unsure = db.execute('SELECT count(*) FROM t WHERE paid>=1e8 AND est IS NULL').fetchone()[0]
    db.execute('UPDATE t SET paid=NULL WHERE paid>=1e8 AND est IS NULL')
    db.execute("CREATE TABLE b AS SELECT tender_id id, count(DISTINCT coalesce(nullif(trim(bidder),''),bid_number::VARCHAR)) n FROM bids GROUP BY 1")
    # One accepted bidder names the winner when the tender itself does not.
    db.execute("""UPDATE t SET winner=w.b FROM (SELECT tender_id id, min(trim(bidder)) b FROM bids WHERE lower(status)='accepted-aoc' GROUP BY 1 HAVING count(DISTINCT trim(bidder))=1) w WHERE t.id=w.id AND t.winner IS NULL""")
    figures = """count(*) tenders, count(*) FILTER(done) awarded, count(*) FILTER(cancelled) cancelled, count(*) FILTER(changes>0) changed, round(sum(paid)) paid, count(paid) priced,
      median(b.n) FILTER(done) bidders, count(*) FILTER(done AND b.n=1) single, count(*) FILTER(done AND b.n>0) counted,
      median(date_diff('hour',published,closing)/24.0) FILTER(closing>published) open_days, median(date_diff('day',closing,awarded)) FILTER(awarded IS NOT NULL) award_days"""
    out = {}
    out['years'] = rows(f"SELECT coalesce(year(published),try_cast(left(id,4) AS INT)) AS \"year\", {figures} FROM t LEFT JOIN b USING(id) WHERE regexp_matches(id,'^20[0-9]{2}_') GROUP BY 1 HAVING count(*)>100 ORDER BY 1 DESC")
    out['organisations'] = rows(f"SELECT org name, {figures} FROM t LEFT JOIN b USING(id) WHERE org<>'' GROUP BY 1 HAVING count(*)>=200 ORDER BY tenders DESC LIMIT 120")
    out['kinds'] = rows(f"SELECT coalesce(nullif(trim(category),''),'Not stated') name, {figures} FROM t LEFT JOIN b USING(id) GROUP BY 1 ORDER BY tenders DESC LIMIT 12")
    out['products'] = rows(f"SELECT coalesce(nullif(trim(product),''),'Not stated') name, {figures} FROM t LEFT JOIN b USING(id) GROUP BY 1 ORDER BY tenders DESC LIMIT 40")
    clean = "trim(regexp_replace(regexp_replace(regexp_replace(upper(winner),'\\s*\\(\\s*BID\\s*ID.*$',''),'^(M\\s*/\\s*S\\.?|MESSRS\\.?)\\s*',''),'[\\s.,]+',' ','g'))"
    out['firms'] = rows(f"""SELECT name, count(*) awards, round(sum(paid)) paid, count(paid) priced, count(DISTINCT org) organisations, mode(org) mostly, min(year(coalesce(awarded,published))) first, max(year(coalesce(awarded,published))) last
      FROM (SELECT *, {clean} name FROM t WHERE winner IS NOT NULL AND NOT cancelled) WHERE regexp_matches(lower(name),?) AND length(name) BETWEEN 5 AND 90 GROUP BY 1 HAVING count(*)>=3 ORDER BY awards DESC LIMIT 250""", FIRM)
    out['firms_by_value'] = rows(f"""SELECT name, count(*) awards, round(sum(paid)) paid, count(paid) priced, count(DISTINCT org) organisations, mode(org) mostly, min(year(coalesce(awarded,published))) first, max(year(coalesce(awarded,published))) last
      FROM (SELECT *, {clean} name FROM t WHERE winner IS NOT NULL AND NOT cancelled) WHERE regexp_matches(lower(name),?) AND length(name) BETWEEN 5 AND 90 GROUP BY 1 HAVING sum(paid)>0 ORDER BY paid DESC LIMIT 250""", FIRM)
    out['largest'] = rows(f"SELECT id, title, org, CASE WHEN regexp_matches(lower(winner),?) THEN regexp_replace(winner,'\\s*\\(\\s*BID ID.*$','') END winner, est, paid, strftime(awarded,'%Y-%m-%d') awarded FROM t WHERE paid>0 AND NOT cancelled ORDER BY paid DESC LIMIT 100", FIRM)
    out['changes'] = rows("SELECT coalesce(nullif(trim(kind),''),'Not stated') name, count(*) n, count(DISTINCT tender_id) tenders FROM corrigenda GROUP BY 1 ORDER BY n DESC LIMIT 12")
    out['series'] = rows("""SELECT s.series_id id, s.org, s.label, s.n_years AS "years", s.n_tenders AS tenders, s.first_fy, s.last_fy, list({'fy':m.fy,'n':m.n,'paid':m.paid,'est':m.est} ORDER BY m.fy) by_year FROM series s
      JOIN (SELECT series_id, fy, count(*) n, round(sum(t.paid)) paid, round(sum(t.est) FILTER(NOT t.cancelled)) est FROM series_members JOIN t ON t.id=series_members.tender_id GROUP BY 1,2) m ON m.series_id=s.series_id
      GROUP BY ALL ORDER BY s.n_years DESC, s.n_tenders DESC LIMIT 300""")
    out['metro_awards'] = rows("SELECT ref_no ref, department, work, contractor, value_inr AS \"value\", awarded_date awarded, tender_id FROM cmrl_awards ORDER BY awarded_date DESC NULLS LAST")
    out['unsure'] = unsure
    out['totals'] = {t: db.execute(f'SELECT count(*) FROM {t}').fetchone()[0] for t in TABLES}
    return out

if __name__ == '__main__':
    folder, target = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'public/data/tenders/insights.json'
    picked, old = fetch(folder), {}
    try: old = json.load(open(target))
    except (OSError, ValueError): pass
    sums = {k: v['sha256'] for k, v in sorted(picked.items())}
    if old.get('files') == sums: print('The archive’s files have not changed'); sys.exit()
    download(folder, picked)
    try: doubtful = [i for k, v in json.load(open('public/checks/awards.json')).items() if isinstance(v, list) for i in v]
    except OSError: doubtful = []
    new = count(folder, doubtful)
    # A shrunken archive needs a person, not a replacement.
    if old and new['totals']['tenders'] < .98 * old['totals']['tenders']: raise SystemExit('Far fewer tenders than before; nothing was changed')
    new = {'as_of': max(str(f.get('generated_at', ''))[:10] for f in picked.values()), 'files': sums, 'left_out': len(doubtful), **new}
    tidy = lambda v: None if isinstance(v, float) and v != v else int(v) if isinstance(v, float) and v.is_integer() else round(v, 1) if isinstance(v, float) else v
    walk = lambda x: {k: walk(v) for k, v in x.items()} if isinstance(x, dict) else [walk(v) for v in x] if isinstance(x, (list, tuple)) else tidy(x)
    os.makedirs(os.path.dirname(target), exist_ok=True)
    with open(target, 'w') as f: json.dump(walk(new), f, ensure_ascii=False, separators=(',', ':'), default=str); f.write('\n')
    print('Renewed:', {k: len(v) for k, v in new.items() if isinstance(v, list)}, os.path.getsize(target), 'bytes')
