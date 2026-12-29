"""Why a tender was cancelled, as the office's own cancellation paper says it, from the published text files of the Reclaim Chennai tender archive.
python scripts/cancel-reasons.py <folder with the files> [output folder]
No AI and no database. A paper is read only when its name or section says that it is a cancellation. A reason counts only when the paper uses one of
the fixed wordings below; a paper with several tenders and several reasons, or none of the wordings, gives nothing. Only the kind of reason and the
number of the paper are kept, never its text, because papers can name people. A tender whose portal notice already gives a reason is left out."""
import hashlib, importlib.util, json, os, re, sys
SHARDS = 64
shard = lambda i: sum(map(ord, i)) % SHARDS
# The left side is the portal's own wording where it has one, so that both sources are counted together.
REASONS = [
 ('No Bids Received', r'\bno\s+(?:bids?|tenders?|bidders?|offers?|quotations?|response)\s+(?:(?:was|were|has|have|had|is|are)\s+)?(?:been\s+)?(?:received|participated|submitted|quoted|opened|found)|\bno\s+participation|\bno\s+(?:one|bidders?)\s+(?:has\s+|have\s+)?participated|\bnil\s+(?:bids?|tenders?|response|participation)|\bnone\s+of\s+the\s+(?:bidders?|tenderers?|contractors?)\s+(?:has\s+|have\s+)?participated|\b(?:bids?|tenders?)\s+(?:was|were|is|are|has|have)?\s*not\s+(?:been\s+)?received|\bdue\s+to\s+no\s+(?:bids?|bidders?)\b'),
 ('Minimum Bids not Received', r'\bminimum\s+(?:number\s+of\s+|no\.?\s*of\s+)?bids?\s+(?:is\s+|are\s+|was\s+|were\s+)?not\s+(?:been\s+)?received|\b(?:only\s+)?(?:a\s+)?single\s+(?:qualified\s+|valid\s+)?(?:bid|tender|bidder|tenderer|offer)\b|\bonly\s+one\s+(?:\(1\)\s+)?(?:number\s+of\s+)?(?:bid|tender|bidder|tenderer|offer|contractor|firm)|\binsufficient\s+(?:number\s+of\s+)?(?:bids?|bidders?|participation)|\b(?:poor|low|lack\s+of)\s+(?:response|participation|competition)'),
 ('All Bids Rejected in Technical Evaluation', r'\bno\s+(?:eligible|qualified|valid|responsive|technically\s+qualified)\s+(?:bids?|bidders?|tenders?|tenderers?)|\b(?:not|un)\s*(?:been\s+)?(?:technically\s+)?(?:qualified|eligible|responsive)\b|\btechnically\s+(?:not|dis|un)\s*-?qualified|\bnon[\s-]*responsive|\bdisqualified\b|\b(?:all|both)\s+(?:the\s+)?(?:\w+\s+)?(?:bids?|bidders?|tenders?)\s+(?:\w+\s+){0,3}(?:are|were|is|was|have\s+been)?\s*(?:rejected|disqualified)|\brejection\s+in\s+technical|\b(?:rejected|failed)\s+in\s+(?:the\s+)?(?:technical|pre-?qualification)'),
 ('Rate is High', r'\b(?:rates?|price|amount|value|bid\s+value|quoted?\w*|tender\s+(?:excess|premium))\s+(?:\w+\s+){0,5}?(?:is|are|was|were|being|found)?\s*(?:to\s+be\s+)?(?:very\s+|too\s+|abnormally\s+|exorbitantly\s+|much\s+)?(?:high|higher|exorbitant|excessive|excess)\b|\bL-?1\s+(?:\w+\s+){0,4}exceeds\b|\b(?:high|exorbitant|excess|higher)\s+(?:rates?|price|quoted?|tender\s+(?:excess|premium|percentage))'),
 ('Rate Abnormally Low', r'\babnormally\s+low'),
 ('Bidder withdrew', r'\b(?:bidders?|contractors?|tenderers?|L-?1\w*)\s+(?:has\s+|have\s+|had\s+)?(?:withdrawn|withdrew|backed\s+out|not\s+willing|unwilling)|\b(?:unwilling|not\s+willing)\s+to\s+(?:execute|take\s+up|do|carry)'),
 ('Error in Price Bid format BoQ', r'\b(?:error|mistake|correction|wrong|discrepanc\w+|mis-?match)\w*\s+(?:\w+\s+){0,4}?(?:boq|bill\s+of\s+quantit\w+|price\s+bid|schedule)|\b(?:boq|price\s+bid)\s+(?:\w+\s+){0,4}?(?:error|mistake|wrong\w*|mis-?match|discrepanc\w+)'),
 ('Error in Creation of Tender', r'\b(?:typographical|clerical|typing)\s+(?:error|mistake)s?|\btechnical\s+(?:error|glitch)|\b(?:error|mistake)s?\s+(?:\w+\s+){0,3}?(?:tender|uploading|creation|hosting|publishing)|\bwrongly\s+(?:uploaded|published|created|hosted|entered|mentioned)'),
 ('Change in NIT', r'\b(?:change|revision|modification|alteration)s?\s+(?:in|of|to)\s+(?:the\s+)?(?:nit|estimate|scope|specifications?|design|quantity|terms|tender|site|location)|\b(?:revised|changed)\s+(?:estimate|specifications?|scope|design)'),
 ('EMD or fee not received', r'\b(?:emd|earnest\s+money(?:\s+deposit)?|tender\s+fee)\s+(?:\w+\s+){0,2}?(?:is\s+|was\s+|were\s+|has\s+)?not\s+(?:been\s+)?(?:furnished|received|paid|submitted|remitted)'),
 ('Due to admistrative reasons/issues', r'\badmini?stra?tive\s+(?:and\s+\w+\s+)?(?:reasons?|grounds?|issues?|purposes?|decision|problems?)|\bnirvaga|நிர்வாக\s*கார[ணன]'),
]
PAPER = re.compile(r'cancel|re-?_?\s?tender|lodg', re.I)
MINIMUM = r'\bminimum\s+(?:number\s+of\s+|no\.?\s*of\s+)?bids?\s+(?:is\s+|are\s+|was\s+|were\s+)?not\s+(?:been\s+)?received'
CANCEL = r'cancel|re-?\s?tender|re-?called|called\s+again|lodged|ரத்து'
def reason(text):
    """The one reason a paper gives, or None. A long paper is a tender notice or minutes with standard clauses, so it proves nothing."""
    t = re.sub(r'\s+', ' ', text)
    if len(t) > 4000: return None
    low = re.sub(MINIMUM, lambda m: '#' * len(m[0]), t, flags=re.I); near = [m.start() for m in re.finditer(CANCEL, t, re.I)]
    found = sorted((m.start(), k) for k, p in REASONS if (m := re.search(p, low if k == 'No Bids Received' else t, re.I)) and (not near or min(abs(m.start() - n) for n in near) <= 400))
    kinds = {k for _, k in found}
    if len(kinds) > 1 and len(set(re.findall(r'20\d\d\s?_\s?\w+?\s?_\s?\d{3,7}', t))) > 1: return None
    # The general wording is often added to a particular reason, and the particular one says more. Two particular reasons: nothing is claimed.
    if len(kinds) > 1: kinds = {k for k in kinds if not k.startswith('Due to')}
    return kinds.pop() if len(kinds) == 1 else None

def main(folder, target):
    import duckdb, urllib.request
    spec = importlib.util.spec_from_file_location('ti', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tender-insights.py')); ti = importlib.util.module_from_spec(spec); spec.loader.exec_module(ti)
    listing = json.load(urllib.request.urlopen(urllib.request.Request(ti.LIST, headers=ti.AGENT), timeout=60)); os.makedirs(folder, exist_ok=True)
    files = {t['table']: [f for f in t.get('files', []) if f['format'] == 'parquet'] for t in listing['tables'] if t['table'] in ('tenders', 'corrigenda', 'documents', 'document_text')}
    picked = {f'{t}-{n}' if t == 'document_text' else t: f for t, fs in files.items() for n, f in enumerate(fs)}
    sums, mine = {k: f['sha256'] for k, f in sorted(picked.items())}, hashlib.sha256(open(os.path.abspath(__file__), 'rb').read()).hexdigest()[:12]; summary = os.path.join(target, 'summary.json')
    try: old = json.load(open(summary))
    except (OSError, ValueError): old = {}
    if old.get('files') == sums and old.get('rules') == mine: print('The archive’s files have not changed'); return
    for name, f in picked.items():
        if not f['url'].startswith(ti.HOST) or not re.fullmatch(r'[0-9a-f]{64}', f['sha256']): raise SystemExit('Unexpected address or checksum: ' + name)
    ti.download(folder, {k: f for k, f in picked.items() if not os.path.exists(f'{folder}/{k}.parquet')}); db = duckdb.connect()
    for t in ('tenders', 'corrigenda', 'documents'): db.execute(f"CREATE VIEW {t} AS SELECT * FROM read_parquet('{folder}/{t}.parquet')")
    db.execute(f"CREATE VIEW texts AS SELECT * FROM read_parquet('{folder}/document_text-*.parquet')")
    known = {r[0] for r in db.execute("SELECT tender_id FROM corrigenda WHERE kind IN ('Cancellation of Tender','Retender') AND reason IS NOT NULL").fetchall()}
    rows = db.execute("""SELECT d.tender_id, d.document_id, d.filename, d.section, x.text FROM documents d JOIN tenders t USING(tender_id) JOIN texts x USING(document_id)
      WHERE t.cancelled_at IS NOT NULL AND (d.section ILIKE 'stage summary%' OR d.section ILIKE 'corrigendum: cancel%' OR d.section ILIKE 'corrigendum: retender%') AND length(x.text) > 25 ORDER BY d.document_id""").fetchall()
    papers, best, unclear, peek = set(), {}, set(), []
    for i, doc, name, section, text in rows:
        if i in known or not (PAPER.search(name or '') or section.lower().startswith('corr')): continue
        papers.add(i); k = reason(text)
        if os.environ.get('PEEK') and doc % 7 == 0: peek.append([i, name, k, text[:1200]])
        if not k: continue
        if i in best and best[i]['w'] != k: unclear.add(i)
        best.setdefault(i, {'w': k, 'd': doc})
    for i in unclear: del best[i]
    if peek: json.dump(peek, open('peek.json', 'w'), ensure_ascii=False)
    counts = {}
    for r in best.values(): counts[r['w']] = counts.get(r['w'], 0) + 1
    if old and len(best) < .9 * old['found']: raise SystemExit('Far fewer reasons than last week; the files are kept as they are')
    os.makedirs(target, exist_ok=True); out = [{} for _ in range(SHARDS)]
    for i, r in best.items(): out[shard(i)][i] = r
    for n, f in enumerate(out):
        with open(os.path.join(target, f'{n}.json'), 'w') as o: o.write('{\n' + ',\n'.join(json.dumps(k) + ':' + json.dumps(f[k], separators=(',', ':')) for k in sorted(f)) + '\n}\n')
    new = {'as_of': max(str(f.get('generated_at', ''))[:10] for f in picked.values()), 'rules': mine, 'files': sums, 'papers': len(papers), 'found': len(best), 'reasons': sorted(([k, v] for k, v in counts.items()), key=lambda x: (-x[1], x[0]))}
    json.dump(new, open(summary, 'w'), ensure_ascii=False, indent=1); print({k: v for k, v in new.items() if k != 'files'})

if __name__ == '__main__':
    if sys.argv[1] == 'read': print(json.dumps([reason(x) for x in json.load(sys.stdin)]))
    else: main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'public/data/tenders/reasons')
