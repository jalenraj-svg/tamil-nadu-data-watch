// The free plan counts every row a query reads. A list of changes sent to the database must find its rows through an index:
// when the table is scanned for each entry instead, one small batch can use up the reads of a whole day.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync(':memory:');for(const f of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(fs.readFileSync('drizzle/'+f,'utf8'));
const plan=sql=>db.prepare('EXPLAIN QUERY PLAN '+sql).all().map(r=>r.detail),scans=sql=>plan(sql).some(d=>/^SCAN (records|r|jobs|tender_watch|verify_queue)\b/.test(d));
let checked=0;
for(const f of fs.readdirSync('src/server'))for(const [,q,sql] of fs.readFileSync('src/server/'+f,'utf8').matchAll(/(["'`])(UPDATE (?:(?!\1).)*? FROM \((?:(?!\1).)*json_each(?:(?!\1).)*)\1/g)){assert(!scans(sql),f+' scans a whole table for each entry of a list: '+sql.slice(0,120));checked++}
assert(checked>=5,'Found only '+checked+' list updates to check');
// The form that did this on 29 December 2026 is still recognised.
assert(scans("UPDATE records SET extra=j.x FROM (SELECT r.n,json(v.value->'c') x FROM json_each(?1) v CROSS JOIN records r ON r.id=v.value->>'id') j WHERE records.n=j.n AND records.extra IS NOT j.x"));
console.log('Query plans checked: '+checked+' list updates');
