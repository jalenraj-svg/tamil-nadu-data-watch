import json,sys,urllib.request,importlib.util,os,re,duckdb
sp=importlib.util.spec_from_file_location('ti','scripts/tender-insights.py');ti=importlib.util.module_from_spec(sp);sp.loader.exec_module(ti)
F='/tmp/bulk';out={}
L=json.load(urllib.request.urlopen(urllib.request.Request(ti.LIST,headers=ti.AGENT),timeout=60))
out['tables']=[[t['table'],t.get('rows') or t.get('row_count'),t.get('description','')[:200],[[f['format'],f.get('bytes') or f.get('size')] for f in t.get('files',[])]] for t in L['tables']]
p=ti.fetch(F);ti.download(F,{k:p[k] for k in('tenders','cmrl_awards')});db=duckdb.connect()
db.execute(f"CREATE VIEW t AS SELECT * FROM read_parquet('{F}/tenders.parquet')")
rows=lambda q:[dict(zip([c[0] for c in db.description],r)) for r in db.execute(q).fetchall()]
def go(k,q):
    try: out[k]=rows(q)
    except Exception as e: out[k]=str(e)[:500]
go('award',"SELECT count(*) FILTER(award_stage IS NOT NULL OR awarded_at IS NOT NULL) aw,count(awarded_at) dated,count(nullif(trim(awarded_to),'')) named,count(try_cast(award_value_inr AS DOUBLE)) valued,count(nullif(trim(award_ref),'')) ref FROM t")
go('years',"SELECT left(published_at::VARCHAR,4) y,count(*) FILTER(awarded_at IS NOT NULL) aw,count(nullif(trim(award_ref),'')) ref FROM t GROUP BY 1 ORDER BY 1 DESC LIMIT 9")
go('stage',"SELECT award_stage,count(*) n FROM t WHERE award_stage IS NOT NULL GROUP BY 1 ORDER BY 2 DESC LIMIT 15")
go('refs',"SELECT tender_id,award_ref,awarded_at,awarded_to IS NOT NULL named FROM t WHERE nullif(trim(award_ref),'') IS NOT NULL USING SAMPLE 12 ROWS")
go('loa_key',"SELECT split_part(tender_id,'_',2) o,count(*) n,count(*) FILTER(json_extract_string(raw_json,'$.\"Letter of Acceptance / Letter of Intent\"') NOT IN ('','NA','Nil')) filled FROM t WHERE raw_json LIKE '%Letter of Acceptance%' GROUP BY 1 ORDER BY 2 DESC LIMIT 12")
go('loa_ex',"SELECT tender_id,left(json_extract_string(raw_json,'$.\"Letter of Acceptance / Letter of Intent\"'),160) v FROM t WHERE raw_json LIKE '%Letter of Acceptance%' USING SAMPLE 8 ROWS")
ids=[r['tender_id'] for r in rows("SELECT tender_id FROM t WHERE awarded_at IS NOT NULL AND published_at>='2024' USING SAMPLE reservoir(40 ROWS) REPEATABLE(7)")]
S=[];import time
for i in ids:
    try:
        d=json.load(urllib.request.urlopen(urllib.request.Request('https://api.reclaim.city/tenders/v1/tenders/'+i,headers=ti.AGENT),timeout=30));docs=[x for x in d.get('documents',[]) if re.search('award',x.get('section') or '',re.I)]
        S.append([i,[[x['filename'],x['status'],x.get('byte_size')] for x in docs][:4],docs[0].get('text_url') if docs else None])
    except Exception as e: S.append([i,str(e)[:60],None])
    time.sleep(1)
out['sample']=S;T=[]
for i,_,u in [x for x in S if x[2]][:9]:
    try: T.append([i,urllib.request.urlopen(urllib.request.Request(u,headers=ti.AGENT),timeout=40).read().decode('utf8','replace')[:1300]])
    except Exception as e: T.append([i,str(e)[:80]])
    time.sleep(1)
out['texts']=T;json.dump(out,open('loa-check.json','w'),default=str,ensure_ascii=False)
