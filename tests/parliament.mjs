// Parliament questions: which are kept, one entry each, nothing removed. No network.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
execFileSync('python3',['-I','-c',`
import importlib.util
s=importlib.util.spec_from_file_location('p','scripts/parliament-questions.py');p=importlib.util.module_from_spec(s);s.loader.exec_module(p)
row=dict(qno=952.0,qtype='UNSTARRED ',ans_date='29.12.2026',qtitle='Green hydrogen pilot project',min_name='NEW AND RENEWABLE ENERGY',files='https://sansad.in/getFile/annex/272/AU952_x.pdf?source=pqars',qn_text='<p>whether Tamil Nadu is a hub</p>')
q=p.from_rs(272,[row,dict(row,qno=1,qn_text='the number of tourists')])
assert len(q)==1 and q[0]['d']=='2026-12-29' and q[0]['no']==952 and q[0]['t']=='U'
assert not p.mentions('the Salemi region') and p.mentions('ports at Tuticorin')
assert p.mentions(p.asked('1. PORTS IN CHENNAI\\n ANSWER\\n x')) and not p.mentions(p.asked('1. ROADS\\n ANSWER\\n Tamil Nadu 5'))
a=p.merge([],q+q,'2026-12-30');assert len(a)==1 and a[0]['seen']=='2026-12-30'
b=p.merge(a,[dict(q[0],title='Changed')],'2027-01-01');assert len(b)==1 and b[0]['was'][0]['title']=='Green hydrogen pilot project' and b[0]['seen']=='2026-12-30'
assert p.merge(b,[],'2027-01-02')==b
`],{stdio:'inherit'});
console.log('Parliament question checks passed');

// The page's code must really be in the built script: every file in src/ui is listed for assembly.
{const {ui}=await import('../scripts/assemble.mjs'),fs=await import('node:fs'),built=ui();
for(const f of fs.readdirSync('src/ui').filter(f=>f.endsWith('.js')))assert.ok(built.includes(fs.readFileSync('src/ui/'+f,'utf8')),'src/ui/'+f+' is not in the assemble list');
assert.ok(fs.readFileSync('public/app.js','utf8').includes('function loadParliament'),'the Parliament page is missing from app.js');}
execFileSync('python3',['-IB','-c',`
import json,importlib.util,tempfile
s=importlib.util.spec_from_file_location('p','scripts/parliament-questions.py')
p=importlib.util.module_from_spec(s)
s.loader.exec_module(p)
with tempfile.TemporaryDirectory() as temp:
    p.TARGET=temp+'/questions.json'
    p.DONE=temp+'/done.json'
    def fetch(url):
        if url.startswith(p.RS): return b'[]'
        rows=[dict(quesNo=n,type='UNSTARRED',date='01.02.2026',subjects='Water project '+version,ministry='Water',questionsFilePath='https://sansad.in/'+str(n)+version+'.pdf') for n in [12,13]] if 'sessionNumber=7&' in url else []
        return json.dumps([{'listOfQuestions':rows,'totalRecordSize':len(rows)}]).encode()
    p.fetch=fetch
    calls=[]
    def pdf(url):
        calls.append(url)
        if '13new' in url and calls.count(url)==1: raise ValueError('unreadable')
        if '13new' in url and calls.count(url)==2: return chr(12)
        return 'Question about Delhi' if '13old' in url else 'Question about Chennai'
    p.pdf_text=pdf
    for version in ['old','new']: p.main()
    try: p.main()
    except SystemExit as e: assert e.code==1
    else: raise AssertionError('empty text must remain unread')
    p.main()
    p.main()
    result={q['no']:q for q in json.load(open(p.TARGET))['questions']}
    assert len(calls)==6 and set(result)=={12,13}
    assert result[12]['was'][0]['url'].endswith('12old.pdf')
    assert result[12]['url'].endswith('12new.pdf')
    with open(p.TARGET,'w') as out: out.write('{')
    try: p.main()
    except json.JSONDecodeError: pass
    else: raise AssertionError('an unreadable archive must not be replaced')
    assert open(p.TARGET).read()=='{'
`]);
