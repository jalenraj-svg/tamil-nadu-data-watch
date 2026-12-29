"""Cancelled tenders that were invited again, found in the published bulk files of the Reclaim Chennai tender archive.
python scripts/tender-lifecycle.py <folder with the files> [output folder]
No AI and no database. A pair is formed only when the title (letters and figures) and the whole organisation path are the same and the second
notice came within 250 days. It is "strong" when the file number or the estimate is the same too, otherwise "possible". The number at the end of a
tender ID counts the works in one notice: it never proves a link. Titles used again and again, and cases with two equal candidates, are left out."""
import hashlib, importlib.util, json, os, re, sys
from datetime import datetime
SHARDS, WINDOW, POSSIBLE, MOST_ALIKE = 64, 250, 120, 8
shard = lambda i: sum(map(ord, i)) % SHARDS
letters = lambda s: re.sub(r'[\W_]+', '', str(s or '').lower())
def ref_key(s):
    k = letters(s); return k if len(k) >= 5 and re.search(r'\d', k) else ''
day = lambda s: datetime.fromisoformat(str(s)[:19])

def pairs(rows):
    """rows: dicts id, org, title, ref, est, pub, cancelled. Returns {first id: (second id, level, why)}."""
    groups, claims = {}, {}
    for r in rows:
        k = letters(r['title'])
        if r['pub'] and len(k) >= 25: groups.setdefault((r['org'], k), []).append(r)
    for g in groups.values():
        if len(g) < 2 or len(g) > MOST_ALIKE: continue
        for a in g:
            if not a['cancelled']: continue
            later = [b for b in g if 0 < (day(b['pub']) - day(a['pub'])).total_seconds() <= WINDOW * 86400]
            if not later: continue
            first = min(b['pub'] for b in later); near = [b for b in later if b['pub'] == first]
            ref = lambda b: bool(ref_key(a['ref'])) and ref_key(a['ref']) == ref_key(b['ref'])
            est = lambda b: bool(a['est'] and b['est']) and abs(a['est'] - b['est']) <= .005 * max(a['est'], b['est'])
            if len(near) > 1: near = [b for b in near if ref(b) and est(b)] or [b for b in near if ref(b) or est(b)]
            if len(near) != 1: continue
            b, why = near[0], []
            if ref(b): why.append('ref')
            if est(b): why.append('est')
            if not why:
                if (day(b['pub']) - day(a['pub'])).days > POSSIBLE: continue
                if a['est'] and b['est'] and not .5 <= b['est'] / a['est'] <= 2: continue
            claims.setdefault(b['id'], []).append((a['id'], 's' if why else 'p', ''.join(w[0] for w in why)))
    return {c[0][0]: (b, c[0][1], c[0][2]) for b, c in claims.items() if len(c) == 1}

def chains(links):
    """Follows the pairs from each first notice. A chain is [[id, level, why], ...]; the first has no level."""
    second, out = {v[0] for v in links.values()}, []
    for start in sorted(set(links) - second):
        c, i = [[start, '', '']], start
        while i in links: i, level, why = links[i]; c.append([i, level, why])
        out.append(c)
    return out

def main(folder, target):
    import duckdb
    spec = importlib.util.spec_from_file_location('ti', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tender-insights.py')); ti = importlib.util.module_from_spec(spec); spec.loader.exec_module(ti)
    picked = {k: v for k, v in ti.fetch(folder).items() if k in ('tenders', 'corrigenda')}; sums = {k: v['sha256'] for k, v in sorted(picked.items())}
    summary, old = os.path.join(target, 'summary.json'), {}
    try: old = json.load(open(summary))
    except (OSError, ValueError): pass
    mine = hashlib.sha256(open(os.path.abspath(__file__), 'rb').read()).hexdigest()[:12]
    if old.get('files') == sums and old.get('rules') == mine: print('The archive’s files have not changed'); return
    ti.download(folder, {k: v for k, v in picked.items() if not os.path.exists(f'{folder}/{k}.parquet')}); db = duckdb.connect()
    db.execute(f"CREATE VIEW t AS SELECT * FROM read_parquet('{folder}/tenders.parquet')"); db.execute(f"CREATE VIEW c AS SELECT * FROM read_parquet('{folder}/corrigenda.parquet')")
    ask = lambda q: [dict(zip([x[0] for x in db.description], r)) for r in db.execute(q).fetchall()]
    # The official notice of a cancellation, with its own date and reason. Without it only the archive's day of noticing is known, which is not used.
    notices = {r['id']: r for r in ask("""SELECT tender_id id, kind, reason, description text, document doc, published_at "at" FROM c WHERE kind IN ('Cancellation of Tender','Retender') QUALIFY row_number() OVER (PARTITION BY tender_id ORDER BY num DESC)=1""")}
    rows = ask("""SELECT tender_id id, trim(organisation) org, title, reference_number ref, nullif(try_cast(value_inr AS DOUBLE),0) est, strftime(try_cast(published_at AS TIMESTAMP),'%Y-%m-%dT%H:%M:%S') pub, cancelled_at IS NOT NULL cancelled, cancellation_note note FROM t""")
    for r in rows: r['cancelled'] = r['cancelled'] or r['id'] in notices
    links = pairs(rows); chain = chains(links); by = {r['id']: r for r in rows}; files = [{} for _ in range(SHARDS)]
    for c in chain:
        # Each notice with its day, estimate and whether it was cancelled, so that the page can show the row without asking the archive.
        files[shard(c[0][0])].setdefault(c[0][0], {})['c'] = [[i, l, w, by[i]['pub'][:10], int(by[i]['est']) if by[i]['est'] else 0, 1 if by[i]['cancelled'] else 0] for i, l, w in c]
        for i, _, _ in c[1:]: files[shard(i)].setdefault(i, {})['f'] = c[0][0]
    for i, n in notices.items():
        text = re.sub(r'\s+', ' ', str(n['text'] or '')).strip()[:200]
        files[shard(i)].setdefault(i, {})['n'] = {'kind': 'retender' if n['kind'] == 'Retender' else 'cancel', 'on': str(n['at'] or '')[:16] or None, 'why': n['reason'], **({'text': text} if text and letters(text) not in letters(by.get(i, {}).get('title')) else {}), **({'doc': n['doc']} if n['doc'] else {})}
    gaps = sorted((day(by[b]['pub']) - day(by[a]['pub'])).days for a, (b, l, w) in links.items() if l == 's'); reasons = {}
    for n in notices.values(): reasons[n['reason']] = reasons.get(n['reason'], 0) + 1
    strong = [(by[a], by[b]) for a, (b, l, w) in links.items() if l == 's']
    new = {'as_of': max(str(f.get('generated_at', ''))[:10] for f in picked.values()), 'rules': mine, 'files': sums, 'cancelled': sum(r['cancelled'] for r in rows), 'marked_retender': sum(str(r['note'] or '').strip().lower() == 'retender' for r in rows),
           'strong': len(strong), 'possible': len(links) - len(strong), 'chains': len(chain), 'longest': max(map(len, chain), default=0), 'days': gaps[len(gaps) // 2] if gaps else None,
           'estimate_counted_twice': round(sum(a['est'] or 0 for a, b in strong)), 'with_notice': len(notices), 'reasons': sorted(([k, v] for k, v in reasons.items() if k), key=lambda x: (-x[1], x[0]))}
    if old and new['strong'] < .9 * old['strong']: raise SystemExit('Far fewer links than before; nothing was changed')
    os.makedirs(target, exist_ok=True)
    for n, f in enumerate(files):
        with open(os.path.join(target, f'{n}.json'), 'w') as out: out.write('{\n' + ',\n'.join(json.dumps(k) + ':' + json.dumps(f[k], ensure_ascii=False, separators=(',', ':')) for k in sorted(f)) + '\n}\n')
    json.dump(new, open(summary, 'w'), ensure_ascii=False, indent=1); print({k: v for k, v in new.items() if k != 'files'})

if __name__ == '__main__':
    if sys.argv[1:] == ['pairs']: print(json.dumps(chains(pairs(json.load(sys.stdin)))))
    else: main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'public/data/tenders/life')
