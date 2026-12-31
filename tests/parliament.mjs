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
