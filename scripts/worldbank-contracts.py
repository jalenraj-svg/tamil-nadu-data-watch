# World Bank contract awards in projects named after Tamil Nadu (data set DS00005, CC BY 4.0).
# Writes public/data/worldbank/contracts.json: contracts with firms of at least US$100,000, one entry per World Bank contract number.
# The amounts are commitments converted into US dollars by the World Bank: not rupee award values and not money spent.
# Individual consultants are personal data and are never kept. A contract already saved is never removed.
import json, sys, datetime, urllib.request, urllib.parse, pathlib
OUT = pathlib.Path('public/data/worldbank/contracts.json')
API = 'https://datacatalogapi.worldbank.org/dexapps/fone/api/apiservice?datasetId=DS00005&resourceId=RS00005&type=json&top=1000&skip=%d&filter='
PROJECTS = ['P143382', 'P143751', 'P150395', 'P157702', 'P158522', 'P168590', 'P176404', 'P179189']
LEAST = 100000

def fetch(projects):
    where = urllib.parse.quote('project_id in (%s)' % ','.join("'%s'" % p for p in projects))
    rows = []
    for skip in range(0, 40000, 1000):
        with urllib.request.urlopen(urllib.request.Request(API % skip + where, headers={'User-Agent': 'TamilNaduDataWatch/1.0 (+https://tamil-nadu-data-watch.tndatawatch.workers.dev)'}), timeout=90) as r:
            got = json.load(r)
        got = got if isinstance(got, list) else got.get('data', [])
        rows += got
        if len(got) < 1000: return rows
    raise SystemExit('Unexpectedly many rows; nothing written')

def day(value):
    return datetime.datetime.strptime(value, '%d-%b-%Y').date().isoformat()

def contracts(rows, known=()):
    found, incomplete = {}, set()
    for r in rows:
        number, method = str(r.get('wb_contract_number') or '').strip(), str(r.get('procurement_method') or '')
        if not number or 'individual' in method.lower() or 'Tamil Nadu' not in str(r.get('project_name')): continue
        if r.get('supplier_contract_amount_usd') in (None, ''):
            incomplete.add(number)
            continue
        c = found.setdefault(number, {'no': number, 'd': day(r['contract_signing_date']), 'title': ' '.join(str(r.get('contract_description') or '').split()),
            'by': [], 'usd': 0.0, 'kind': r.get('procurement_category') or '', 'method': ' '.join(method.split()), 'pid': r['project_id'], 'project': r['project_name'],
            'ref': str(r.get('borrower_contract_reference_number') or '').strip()})
        name = ' '.join(str(r.get('supplier') or '').split())
        if name and name not in c['by']: c['by'].append(name)
        c['usd'] += float(r.get('supplier_contract_amount_usd') or 0)  # a joint venture is one row for each partner
    return {n: {**c, 'usd': round(c['usd']) if c['usd'] >= LEAST else c['usd']} for n, c in found.items() if n not in incomplete and (c['usd'] >= LEAST or n in known)}

def main():
    rows = json.load(open(sys.argv[1])) if len(sys.argv) > 1 else fetch(PROJECTS)
    saved = json.loads(OUT.read_text()) if OUT.exists() else {}
    old = {c['no']: c for k in ('contracts', 'belowThreshold') for c in saved.get(k, [])}
    new = contracts(rows, old)
    if not new: raise SystemExit('No contracts read; the saved list is kept')
    today = datetime.date.today().isoformat()
    for n, c in new.items():
        before = old.get(n)
        changed = before and any(before.get(k) != v for k, v in c.items())
        c['seen'] = before['seen'] if before else today
        if changed: c['was'] = before.get('was', []) + [{k: before.get(k) for k, v in c.items() if k not in ('seen', 'was') and before.get(k) != v} | {'until': today}]
        elif before and before.get('was'): c['was'] = before['was']
    kept = sorted({**old, **new}.values(), key=lambda c: (c['d'], c['no']), reverse=True)
    if kept == sorted(old.values(), key=lambda c: (c['d'], c['no']), reverse=True): return print('Nothing new')
    as_of = max(day(r['as_of_date']) for r in rows if r.get('as_of_date'))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({'asOf': as_of, 'leastUsd': LEAST, 'contracts': [c for c in kept if c['usd'] >= LEAST], 'belowThreshold': [c for c in kept if c['usd'] < LEAST]}, ensure_ascii=False, separators=(',', ':')) + '\n')
    print(len(new), 'read;', sum(c['usd'] >= LEAST for c in kept), 'listed')

if __name__ == '__main__': main()
