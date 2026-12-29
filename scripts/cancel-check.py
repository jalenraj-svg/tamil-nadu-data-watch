import duckdb, importlib.util, json, os, re, urllib.request
spec = importlib.util.spec_from_file_location('ti', 'scripts/tender-insights.py'); ti = importlib.util.module_from_spec(spec); spec.loader.exec_module(ti); F='/tmp/bulk'; os.makedirs(F, exist_ok=True)
L = json.load(urllib.request.urlopen(urllib.request.Request(ti.LIST, headers=ti.AGENT), timeout=60)); P = {}
for t in L['tables']:
    if t['table'] in ('tenders','corrigenda','documents','document_text'):
        for n, f in enumerate([f for f in t.get('files', []) if f['format']=='parquet']): P[f"{t['table']}-{n}" if t['table']=='document_text' else t['table']] = f
ti.download(F, P); d = duckdb.connect()
for t in ('tenders','corrigenda','documents'): d.execute(f"CREATE VIEW {t} AS SELECT * FROM read_parquet('{F}/{t}.parquet')")
d.execute(f"CREATE VIEW x AS SELECT * FROM read_parquet('{F}/document_text-*.parquet')")
q = lambda s: d.execute(s).fetchall()
print('corr cols', [r[0] for r in q('DESCRIBE corrigenda')]); print('tender cols', [r[0] for r in q('DESCRIBE tenders')])
d.execute("CREATE TABLE c AS SELECT tender_id FROM tenders WHERE cancelled_at IS NOT NULL")
d.execute("""CREATE TABLE p AS SELECT d.*, x.method, x.text FROM documents d JOIN c USING(tender_id) LEFT JOIN x USING(document_id)""")
print('cancelled', q('SELECT count(*) FROM c'), 'by year', q("SELECT left(tender_id,4) y,count(*) FROM c GROUP BY 1 ORDER BY 1"))
print('notes', q("SELECT cancellation_note,count(*) FROM tenders WHERE cancelled_at IS NOT NULL GROUP BY 1 ORDER BY 2 DESC LIMIT 25"))
print('sections', q("SELECT regexp_replace(section,'[0-9]+$',''),count(*),count(DISTINCT tender_id),count(text) FROM p GROUP BY 1 ORDER BY 2 DESC LIMIT 40"))
w = "(section ILIKE '%cancel%' OR section ILIKE '%retender%' OR regexp_matches(lower(filename),'cancel|retender|withdraw|reject|re-?tender'))"
print('cancel papers', q(f"SELECT count(*),count(DISTINCT tender_id),count(text),count(DISTINCT CASE WHEN length(text)>40 THEN tender_id END) FROM p WHERE {w}"))
print('by content', q("SELECT regexp_replace(section,'[0-9]+$',''),count(DISTINCT tender_id) FROM p WHERE regexp_matches(lower(left(text,2500)),'tender (is |has been |stands |hereby )*cancel|cancellation of tender') GROUP BY 1 ORDER BY 2 DESC LIMIT 15"))
print('aoc stage docs', q("SELECT count(DISTINCT tender_id) FROM p WHERE section ILIKE 'award%'"))
out = q(f"SELECT tender_id,section,description,filename,method,left(text,1500) FROM p WHERE {w} AND length(text)>40 ORDER BY hash(document_id) LIMIT 220")
json.dump(out, open('cancel-check.json','w'), ensure_ascii=False)
