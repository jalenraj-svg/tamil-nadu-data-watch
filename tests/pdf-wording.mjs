import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
// A record whose summary was read from the PDF must not say the document was never compared.
const src=fs.readFileSync('src/ui/record.js','utf8'),base=fs.readFileSync('src/ui/base.js','utf8');
const take=(s,re)=>s.match(re)[0];
const code=take(base,/const VERIFIED=\{.*\n.*verifiedAs=.*\n.*verifiedLabel=.*/)+'\n'+take(src,/const READ_FROM_PDF=.*\nfunction verifiedHtml[\s\S]*?\n(?=(?:\/\/|function |const ))/);
const c=vm.createContext({lang:'en',verifiedTag:String,tr:(en)=>en,esc:String,niceDate:String,isTender:()=>false,CHECKED_NAMES:{},FACT:{}});
vm.runInContext(code+';globalThis.f=verifiedHtml',c);
const listed={verification:{status:'listed'},summary:'x'};
assert.match(c.f(listed),/not yet been compared with the document/);
const read=c.f({...listed,document:{pages:2,read:2}});
assert.match(read,/come from the official PDF/);assert.match(read,/have not been checked separately/);assert.doesNotMatch(read,/not yet been compared with the document/);
console.log('PDF wording checks passed');
