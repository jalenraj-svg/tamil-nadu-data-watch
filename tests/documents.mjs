import assert from 'node:assert/strict';
import {redact,alreadyRead,fileFor} from '../scripts/read-documents.mjs';
assert.equal(redact('Call 98765 43210 or a.b@tn.gov.in'),'Call [phone removed] or [email removed]');
assert.equal(redact('Rs.9876543210/- and Rs.2,00,00,00,000'),'Rs.9876543210/- and Rs.2,00,00,00,000','amounts stay');
assert.equal(redact('ID 1234 5678 9012'),'ID [number removed]');
assert.equal(alreadyRead({source:'a',rev:'1'},{source:'a'},'1'),true);assert.equal(alreadyRead({source:'a',rev:'1'},{source:'a'},'2'),false);assert.equal(alreadyRead(null,{source:'a'},'1'),false);
assert.equal(fileFor('../X y'),'data/documents/-x-y.json');
console.log('Document reading checks passed');
