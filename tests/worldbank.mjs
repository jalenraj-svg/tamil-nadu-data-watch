// World Bank contracts: one entry per contract number, firms only, amounts in US dollars, newest first.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
execFileSync('python3',['-c',`
import importlib.util
s=importlib.util.spec_from_file_location('w','scripts/worldbank-contracts.py');w=importlib.util.module_from_spec(s);s.loader.exec_module(w)
r=dict(wb_contract_number='1',procurement_method='Request for Bids',project_name='Tamil Nadu X Project',project_id='P1',contract_signing_date='03-Feb-2026',contract_description='Road',supplier='A LTD',supplier_contract_amount_usd=60000)
got=w.contracts([r,dict(r,supplier='B LTD'),dict(r,wb_contract_number='2',procurement_method='Individual Consultant Selection',supplier_contract_amount_usd=900000),dict(r,wb_contract_number='3',supplier_contract_amount_usd=99999)])
assert list(got)==['1'] and got['1']['usd']==120000 and got['1']['by']==['A LTD','B LTD'] and got['1']['d']=='2026-02-03', got
`]);
const d=JSON.parse(fs.readFileSync('public/data/worldbank/contracts.json','utf8'));
assert.equal(new Set(d.contracts.map(c=>c.no)).size,d.contracts.length);
for(const c of d.contracts){assert.ok(c.usd>=d.leastUsd&&c.by.length&&/^\d{4}-\d\d-\d\d$/.test(c.d),c.no);assert.ok(!/individual/i.test(c.method),c.no)}
assert.deepEqual(d.contracts.map(c=>c.d),d.contracts.map(c=>c.d).sort().reverse());
assert.ok(fs.readFileSync('public/app.js','utf8').includes('function loadWorldBank'));
console.log('World Bank contract checks passed');
