import json,random,duckdb,glob
F='/tmp/bulk';db=duckdb.connect();db.execute(f"CREATE VIEW t AS SELECT * FROM read_parquet('{F}/tenders.parquet')")
L=[];C=[]
for f in glob.glob('public/data/tenders/life/[0-9]*.json'):
    for k,v in json.load(open(f)).items():
        if 'c' in v:
            C.append(v['c'])
            for a,b in zip(v['c'],v['c'][1:]): L.append((a[0],b[0],b[1],b[2]))
random.seed(5)
def show(ls):
    out=[]
    for a,b,l,w in ls:
        r={x[0]:x[1:] for x in db.execute("SELECT tender_id,reference_number,value_inr,published_at,closing_at,cancelled_at,cancellation_note,awarded_at,title FROM t WHERE tender_id IN (?,?)",[a,b]).fetchall()}
        out.append([l,w,a,b,r[a][:7],r[b][:7],r[a][7][:110]])
    return out
o={'s':show(random.sample([x for x in L if x[2]=='s'],25)),'p':show(random.sample([x for x in L if x[2]=='p'],15)),'long':sorted(C,key=len)[-3:],'ex':[c for c in C if any('728036' in m[0] or '727856' in m[0] for m in c)]}
o['done_canc']=db.execute("SELECT count(*),sum(try_cast(award_value_inr AS DOUBLE)) FROM t WHERE cancelled_at IS NOT NULL AND (awarded_at IS NOT NULL OR award_stage IS NOT NULL)").fetchall()
o['same_day_ref_only']=sum(1 for x in L if x[3]=='r');o['both']=sum(1 for x in L if x[3]=='re');o['est_only']=sum(1 for x in L if x[3]=='e')
json.dump(o,open('lc-check.json','w'),default=str,ensure_ascii=False)
