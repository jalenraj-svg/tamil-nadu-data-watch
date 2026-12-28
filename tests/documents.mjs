import assert from 'node:assert/strict';
import {redact,alreadyRead,fileFor} from '../scripts/read-documents.mjs';
assert.equal(redact('Call 98765 43210 or a.b@tn.gov.in'),'Call [phone removed] or [email removed]');
assert.equal(redact('Rs.9876543210/- and Rs.2,00,00,00,000'),'Rs.9876543210/- and Rs.2,00,00,00,000','amounts stay');
assert.equal(redact('ID 1234 5678 9012'),'ID [number removed]');
assert.equal(alreadyRead({source:'a',rev:'1'},{source:'a'},'1'),true);assert.equal(alreadyRead({source:'a',rev:'1'},{source:'a'},'2'),false);assert.equal(alreadyRead(null,{source:'a'},'1'),false);
assert.equal(fileFor('../X y'),'data/documents/-x-y.json');
console.log('Document reading checks passed');
// Every published fact must name a page inside its document, in both languages.
import fs from 'node:fs';
const KINDS=new Set(['objective','amount','funding','beneficiaries','eligibility','location','timeline','implementation','condition','status']);let n=0;
for(const f of fs.readdirSync('public/notes'))for(const [id,x] of Object.entries(JSON.parse(fs.readFileSync('public/notes/'+f,'utf8'))))for(const a of x.facts||[]){n++;assert.ok(KINDS.has(a.k)&&a.en&&a.ta&&Number.isInteger(a.page)&&a.page>=1&&a.page<=x.doc.pages,id+': '+a.k);
  // Figures are the same in both languages, and appear on the page when its text was saved.
  const nums=t=>(t.match(/\d[\d,]*(?:\.\d+)?/g)||[]).map(v=>v.replace(/,/g,'')).sort().join();if(a.k==='amount'||a.k==='funding')assert.equal(nums(a.en),nums(a.ta),id+': figures differ between languages');
  if(a.k==='amount'){const file=fileFor(id);if(fs.existsSync(file)){const page=JSON.parse(fs.readFileSync(file,'utf8')).text.find(p=>p.page===a.page).text.replace(/[,\s]/g,''),main=a.en.match(/₹([\d,.]*\d)/)[1].replace(/,/g,''),[w,d='']=main.split('.');assert.ok(page.includes(main)||page.includes(w+d.replace(/0+$/,'')),id+': amount not found on page '+a.page)}}}
console.log('Document facts checked: '+n);
