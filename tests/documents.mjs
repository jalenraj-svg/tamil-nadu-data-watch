import assert from 'node:assert/strict';
import {redact,alreadyRead,fileFor,checkDue,compareFile,main} from '../scripts/read-documents.mjs';
assert.equal(redact('Call 98765 43210 or a.b@tn.gov.in'),'Call [phone removed] or [email removed]');
assert.equal(redact('Rs.9876543210/- and Rs.2,00,00,00,000'),'Rs.9876543210/- and Rs.2,00,00,00,000','amounts stay');
assert.equal(redact('ID 1234 5678 9012'),'ID [number removed]');
assert.equal(alreadyRead({source:'a',rev:'1'},{source:'a'},'1'),true);assert.equal(alreadyRead({source:'a',rev:'1'},{source:'a'},'2'),false);assert.equal(alreadyRead(null,{source:'a'},'1'),false);
assert.equal(fileFor('../X y'),'data/documents/-x-y.json');
assert.equal(checkDue({read_on:'2026-12-20'},'2026-12-26'),false);assert.equal(checkDue({read_on:'2026-12-20'},'2026-12-27'),true);assert.equal(checkDue({read_on:'2026-12-01',checked_on:'2026-12-26'},'2026-12-27'),false);
assert.equal(compareFile({size:5,modified:'a'},{size:5,modified:'a'}),'same');assert.equal(compareFile({size:5,modified:'a'},{size:5,modified:'b'}),'changed');assert.equal(compareFile({size:5},{size:6,modified:null}),'changed');assert.equal(compareFile({size:5},{size:null,modified:null}),'unknown');assert.equal(compareFile({},{size:5,modified:null}),'changed','no earlier figure: read once to have one');
{ // A document already read: no request within a week, one small question after it, a download only when the file changed.
  const {default:fs}=await import('node:fs'),{default:os}=await import('node:os'),{default:vm}=await import('node:vm'),{createHash}=await import('node:crypto'),home=process.cwd(),dir=fs.mkdtempSync(os.tmpdir()+'/docs-'),real=globalThis.fetch,log=console.log;
  const pdf=Buffer.from('%PDF-1.4 sample'),r={id:'go-a',ref:'G.O. 1',title:'t',date:'2026-12-01',source:'https://cms.tn.gov.in/a.pdf'},ctx=vm.createContext({});vm.runInContext(fs.readFileSync('src/shared.js','utf8')+';globalThis.rev=revision',ctx);
  fs.mkdirSync(dir+'/data/documents',{recursive:true});fs.symlinkSync(home+'/src',dir+'/src');process.chdir(dir);console.log=()=>{};
  const file='data/documents/go-a.json',put=x=>fs.writeFileSync(file,JSON.stringify({id:r.id,source:r.source,rev:ctx.rev(r),sha256:createHash('sha256').update(pdf).digest('hex'),read_on:'2026-01-01',text:[{page:1,text:'kept'}],...x})),read=()=>JSON.parse(fs.readFileSync(file,'utf8')),today=new Date().toISOString().slice(0,10);let calls=[],head={};
  globalThis.fetch=async(u,o)=>{if(u.endsWith('/api/priority'))return Response.json({results:[r]});calls.push(o.method||'GET');return new Response(o.method==='HEAD'?null:pdf,{headers:head})};
  try{put({checked_on:today});await main(5);assert.deepEqual(calls,[]);
    put({size:pdf.length});const before=fs.readFileSync(file,'utf8');await main(5);assert.deepEqual(calls,['HEAD']);assert.equal(fs.readFileSync(file,'utf8'),before,'nothing to compare, nothing written');
    calls=[];head={'x-source-size':String(pdf.length)};await main(5);assert.deepEqual(calls,['HEAD']);assert.equal(read().checked_on,today);
    calls=[];put({size:3});await main(5);assert.deepEqual(calls,['HEAD','GET']);assert.equal(read().size,pdf.length);assert.equal(read().text[0].text,'kept','same content is not read again');
  }finally{process.chdir(home);console.log=log;globalThis.fetch=real;fs.rmSync(dir,{recursive:true,force:true})}
}
console.log('Document reading checks passed');
// Every published fact must name a page inside its document, in both languages.
import fs from 'node:fs';
const KINDS=new Set(['objective','amount','funding','beneficiaries','eligibility','location','timeline','implementation','condition','status']);let n=0;
for(const f of fs.readdirSync('public/notes'))for(const [id,x] of Object.entries(JSON.parse(fs.readFileSync('public/notes/'+f,'utf8'))))for(const a of x.facts||[]){n++;assert.ok(KINDS.has(a.k)&&a.en&&a.ta&&Number.isInteger(a.page)&&a.page>=1&&a.page<=x.doc.pages,id+': '+a.k);
  // Figures are the same in both languages, and appear on the page when its text was saved.
  const nums=t=>(t.match(/\d[\d,]*(?:\.\d+)?/g)||[]).map(v=>v.replace(/,/g,'')).sort().join();if(a.k==='amount'||a.k==='funding')assert.equal(nums(a.en),nums(a.ta),id+': figures differ between languages');
  if(a.k==='amount'){const file=fileFor(id);if(fs.existsSync(file)){const page=JSON.parse(fs.readFileSync(file,'utf8')).text.find(p=>p.page===a.page).text.replace(/[,\s]/g,''),main=a.en.match(/₹([\d,.]*\d)/)[1].replace(/,/g,''),[w,d='']=main.split('.');assert.ok(page.includes(main)||page.includes(w+d.replace(/0+$/,'')),id+': amount not found on page '+a.page)}}}
console.log('Document facts checked: '+n);
