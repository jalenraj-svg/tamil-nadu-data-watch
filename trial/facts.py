# Counts only: how much the openly licensed award dataset adds, for Tamil Nadu, to the tender archive already in use.
# No names, addresses or rows are printed or kept.
import json, subprocess, sys, urllib.request
subprocess.run([sys.executable,'-m','pip','install','-q','--target','/tmp/pkgs','duckdb'],check=True); sys.path.insert(0,'/tmp/pkgs')
import duckdb
AGENT={'user-agent':'TamilNaduDataWatch/1.0 (public-interest records explorer)'}
get=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers=AGENT),timeout=900)
hf=json.load(get('https://huggingface.co/api/datasets/rumourscape/tenders/parquet'))
urls=[u for c in hf.values() for s in c.values() for u in s]
print('award files',len(urls))
for i,u in enumerate(urls):
    with get(u) as r, open(f'/tmp/a{i}.parquet','wb') as o:
        for part in iter(lambda:r.read(1<<20),b''): o.write(part)
listing=json.load(get('https://api.reclaim.city/tenders/v1/bulk'))
for t in listing['tables']:
    if t['table'] in ('tenders','bids'):
        f=[f for f in t['files'] if f['format']=='parquet'][0]
        with get(f['url']) as r, open(f"/tmp/{t['table']}.parquet",'wb') as o:
            for part in iter(lambda:r.read(1<<20),b''): o.write(part)
db=duckdb.connect()
def q(label,sql):
    try: print(label,db.execute(sql).fetchall(),flush=True)
    except Exception as e: print(label,'ERROR',str(e)[:300],flush=True)
db.execute("CREATE VIEW a AS SELECT * FROM read_parquet('/tmp/a*.parquet')")
q('rows',"SELECT count(*) FROM a")
q('portal types',"SELECT portal_type::VARCHAR,count(*) FROM a GROUP BY 1")
q('state org names like tamil',"SELECT organisation_name,count(*) FROM a WHERE lower(organisation_name) LIKE '%tamil%' GROUP BY 1 ORDER BY 2 DESC LIMIT 15")
TN="(detail_url LIKE '%tntenders.gov.in%' OR tender_document_url LIKE '%tntenders.gov.in%' OR lower(trim(organisation_name))='tamil nadu')"
db.execute(f"CREATE TABLE tn AS SELECT tender_id, contract_value_amount v, nullif(trim(selected_bidder),'') w, bids_received b, try_cast(award_published_at AS TIMESTAMP) p FROM a WHERE {TN}")
q('TN state award rows, distinct tender ids, with winner, with value',"SELECT count(*),count(DISTINCT tender_id),count(w),count(*) FILTER(v>0) FROM tn")
q('TN by year published',"SELECT year(p),count(*) FROM tn GROUP BY 1 ORDER BY 1")
db.execute("CREATE VIEW t AS SELECT * FROM read_parquet('/tmp/tenders.parquet')")
db.execute("CREATE TABLE acc AS SELECT DISTINCT tender_id FROM read_parquet('/tmp/bids.parquet') WHERE lower(status)='accepted-aoc'")
db.execute("""CREATE TABLE r AS SELECT tender_id, (nullif(trim(awarded_to),'') IS NOT NULL OR tender_id IN (SELECT tender_id FROM acc)) w, try_cast(award_value_inr AS DOUBLE) v FROM t""")
db.execute("CREATE TABLE one AS SELECT tender_id, max(w) w, max(v) v, count(*) n FROM tn GROUP BY 1")
q('archive tenders',"SELECT count(*) FROM r")
q('TN tender ids: in archive, not in archive',"SELECT count(*) FILTER(r.tender_id IS NOT NULL), count(*) FILTER(r.tender_id IS NULL) FROM one LEFT JOIN r USING(tender_id)")
q('matched where archive lacks winner / lacks value, and dataset has it',"SELECT count(*) FILTER(NOT r.w AND one.w IS NOT NULL), count(*) FILTER(coalesce(r.v,0)=0 AND one.v>0) FROM one JOIN r USING(tender_id)")
q('of those, single-row awards only: winner, value',"SELECT count(*) FILTER(NOT r.w AND one.w IS NOT NULL), count(*) FILTER(coalesce(r.v,0)=0 AND one.v>0) FROM one JOIN r USING(tender_id) WHERE one.n=1")
q('both have value: agree within 1 rupee, disagree',"SELECT count(*) FILTER(abs(r.v-one.v)<=1), count(*) FILTER(abs(r.v-one.v)>1) FROM one JOIN r USING(tender_id) WHERE r.v>0 AND one.v>0 AND one.n=1")
q('ids not in archive by year published',"SELECT year(p),count(DISTINCT tn.tender_id) FROM tn WHERE tn.tender_id NOT IN (SELECT tender_id FROM r) GROUP BY 1 ORDER BY 1")
PLACE="regexp_matches(lower(coalesce(title,'')||' '||coalesce(organisation_name,'')),'tamil ?nadu|chennai|coimbatore|madurai|tiruchirap|trichy|salem|neyveli|kalpakkam|tuticorin|thoothukudi')"
q('central awards naming a Tamil Nadu place: rows, distinct tenders, with winner, with value',f"SELECT count(*),count(DISTINCT tender_id),count(nullif(trim(selected_bidder),'')),count(*) FILTER(contract_value_amount>0) FROM a WHERE portal_type::VARCHAR='0' AND {PLACE}")
q('central: by year',f"SELECT year(try_cast(award_published_at AS TIMESTAMP)),count(*) FROM a WHERE portal_type::VARCHAR='0' AND {PLACE} GROUP BY 1 ORDER BY 1")
q('TN exact repeated rows (same tender, winner, value, contract date)',f"SELECT sum(n-1) FROM (SELECT count(*) n FROM a WHERE {TN} GROUP BY tender_id,selected_bidder,contract_value_amount,contract_at HAVING count(*)>1)")
q('value agreement within 1 percent, single row, both present',"SELECT count(*) FILTER(abs(r.v-one.v)<=0.01*r.v), count(*) FROM one JOIN r USING(tender_id) WHERE r.v>0 AND one.v>0 AND one.n=1")
q('values that would be new: under 100 rupees, over 100 crore',"SELECT count(*) FILTER(one.v<100), count(*) FILTER(one.v>=1e9) FROM one JOIN r USING(tender_id) WHERE one.n=1 AND coalesce(r.v,0)=0 AND one.v>0")
