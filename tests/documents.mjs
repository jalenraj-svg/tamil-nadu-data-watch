import assert from 'node:assert/strict';
import {redact,alreadyRead,fileFor,checkDue,compareFile,main,readPdf,findCandidates,garbled,tidy,fetchPdf} from '../scripts/read-documents.mjs';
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
{ // Reading with stand-ins for the PDF tools: one bad page or file does not stop the rest, a cut document goes on later, and the limit counts new documents only.
  const {default:fs}=await import('node:fs'),{default:os}=await import('node:os'),home=process.cwd(),dir=fs.mkdtempSync(os.tmpdir()+'/docs-'),real=globalThis.fetch,log=console.log,PATH=process.env.PATH,tool=(n,body)=>fs.writeFileSync(dir+'/bin/'+n,'#!/bin/sh\n'+body+'\n',{mode:0o755});
  fs.mkdirSync(dir+'/bin');fs.symlinkSync(home+'/src',dir+'/src');process.env.PATH=dir+'/bin:'+PATH;
  tool('pdfinfo','grep -q BROKEN "$1" && exit 1; echo "Pages:          5"');tool('pdftotext','[ "$3" = 4 ] && exit 1; [ "$3" = 2 ] && exit 0; echo "Page $3 G.O.(Ms) No.$3 Dated: 0$3.12.2026 sanction of Rs.1$3.50 crore for the works named in the annexure to this order"');tool('pdftoppm','for a; do :; done; touch "$a.pgm"');tool('tesseract','echo "scanned page, cost Rs.2,00,000/- only"');
  try{
    let x=await readPdf('f',dir,[],Infinity,2);assert.deepEqual(x.pages.map(p=>[p.page,p.method]),[[1,'text'],[2,'ocr'],[3,'text'],[4,'failed'],[5,'text']]);assert.equal(x.more,0);assert.equal(fs.existsSync(dir+'/p2.pgm'),false);
    x=await readPdf('f',dir,[],0,2);assert.deepEqual([x.pages.length,x.more],[0,5]);x=await readPdf('f',dir,[{page:1,method:'text',text:'kept'}],Infinity,2);assert.equal(x.pages[0].text,'kept');assert.equal(x.pages.length,5);
    // Reading stops as soon as the caller has what it needs, and a page already at hand may be enough.
    x=await readPdf('f',dir,[],Infinity,2,3,p=>p.length>=2);assert.deepEqual([x.pages.map(p=>p.page),x.more],[[1,2],1]);x=await readPdf('f',dir,[{page:1,method:'text',text:'kept'}],Infinity,2,3,()=>true);assert.deepEqual([x.pages.length,x.more],[1,2]);x=await readPdf('f',dir,[],Infinity,2,3,()=>false);assert.equal(x.pages.length,3);
    // A page on its side is read again with its direction found out; two columns are read in the file's own order when that shows the number.
    tool('tesseract','[ "$6" = 1 ] && yes "words of the turned page" | head -20 || echo "sm ap"');x=await readPdf('f',dir,[],Infinity,1,2);assert.match(x.pages[1].text,/turned page/);tool('tesseract','echo "scanned page, cost Rs.2,00,000/- only"');
    fs.renameSync(dir+'/bin/pdftotext',dir+'/bin/was');tool('pdftotext','if [ "$1" = -raw ];then echo "G.O.(Ms) No.7 Dated 01.12.2026";else echo "Finance Department    G.O.(Ms) No.7";fi;echo "sanction of the works named in the annexure to this order of the Government"');x=await readPdf('f',dir,[],Infinity,1,1);assert.match(x.pages[0].text,/^G\.O\.\(Ms\) No\.7 Dated/);fs.renameSync(dir+'/bin/was',dir+'/bin/pdftotext');
    process.chdir(dir);console.log=()=>{};const rec=(i,o={})=>({id:'go-'+i,ref:'G.O. '+i,title:'t'+i,date:'2026-12-01',source:'https://cms.tn.gov.in/'+i+'.pdf',...o}),got=[];let down=false;
    globalThis.fetch=async u=>{if(u.endsWith('/api/priority'))return Response.json({results:[rec(1),rec(2),rec(3)],sanctions:[rec(3),rec(4),rec(5),rec(6)]});const id=u.match(/go-\d/)[0];got.push(id);if(down)return new Response('',{status:502});return id==='go-3'?new Response('',{status:404}):new Response('%PDF-1.4 '+(id==='go-1'?'BROKEN':id))};
    const saved=()=>fs.readdirSync('data/documents').sort();
    await main(3,Date.now(),1);assert.deepEqual(got,['go-1','go-2','go-3','go-4'],'priority first, then sanctions; a refused one gives its place away');assert.deepEqual(saved(),['go-2.json','go-4.json']);
    const d=JSON.parse(fs.readFileSync('data/documents/go-2.json','utf8'));assert.deepEqual([d.pages,d.read,d.candidates.status],[5,4,'for review, not confirmed']);assert.deepEqual(d.candidates.amounts.map(a=>[a.page,a.value,a.method]),[[1,115000000,'text'],[2,200000,'ocr'],[3,135000000,'text'],[5,155000000,'text']]);
    got.length=0;await main(3,Date.now(),1);assert.deepEqual(got,['go-1','go-3','go-5','go-6'],'documents already read are not fetched again');
    fs.rmSync('data/documents',{recursive:true});got.length=0;await main(3,0,1);assert.deepEqual(got,[],'no document is started late');down=true;await main(15,Date.now(),1);assert.equal(got.length,9,'three documents without an answer end the run')
  }finally{process.chdir(home);process.env.PATH=PATH;console.log=log;globalThis.fetch=real;fs.rmSync(dir,{recursive:true,force:true})}
}
assert.equal(tidy('அரசாணை (நிலை) எண்\u200c.10  நாள்\u200c'),'அரசாணை (நிலை) எண்.10 நாள்');
// Old Tamil fonts give letters without meaning; ordinary English, Tamil and tables of figures are left as they are.
assert.ok(garbled('jäœehL muR ntshªik cHt® eyªJiw muR mu¢ò mbkhŸ gâòl« '.repeat(8)));assert.ok(garbled('\uFFFD\uFFFD\uFFFD நிலை'));
for(const t of ['ABSTRACT The Government of Tamil Nadu in the Finance Department orders sanction to the works for the year '.repeat(4),'தமிழ்நாடு அரசு சுருக்கம் நகராட்சி நிர்வாகம் '.repeat(8),'1 Madurai 12.50\n2 Salem 13.00','G.O. 5'])assert.ok(!garbled(t),t);
{ // A file too large for one answer comes in parts; without parts, or when it changes meanwhile, it stays refused.
  const real=globalThis.fetch,big=Buffer.alloc(30e6,7);let asked=[],stamp=()=>'a',parts=true;
  globalThis.fetch=async(u,o)=>{const m=/bytes=(\d+)-(\d+)/.exec(o.headers.range||'');asked.push(o.headers.range);if(!m||!parts)return new Response('{}',{status:413});return new Response(big.subarray(+m[1],+m[2]+1),{status:206,headers:{'x-source-size':String(big.length),'x-source-modified':stamp()}})};
  try{let r=await fetchPdf('x');assert.equal(r.status,200);assert.ok(Buffer.from(await r.arrayBuffer()).equals(big));assert.equal(asked.length,4);let n=0;stamp=()=>String(n++);assert.equal((await fetchPdf('x')).status,413);parts=false;asked=[];assert.equal((await fetchPdf('x')).status,413);assert.equal(asked.length,2)}finally{globalThis.fetch=real}
}
{ // Candidates are only what stands on the page, with its page, and never a conclusion.
  const {default:vm}=await import('node:vm'),{default:fs}=await import('node:fs'),ctx=vm.createContext({});vm.runInContext(fs.readFileSync('src/server/amounts.js','utf8')+';globalThis.s={MONEY,rupees}',ctx);const find=t=>findCandidates([{page:7,method:'ocr',text:t}],ctx.s);
  let c=find('G.0.(4D) No.46 Dated 23.12.2026 total cost of Rs.148.102 crore, Rs.12,34, crore\nநாள் 31.02.2026 and date: 05-01-2025. Table 45 1234');assert.deepEqual(c.numbers,[{text:'G.0.(4D) No.46',page:7,method:'ocr'}]);assert.deepEqual(c.dates.map(d=>d.value),['2026-12-23','2025-01-05'],'an impossible date is left out');
  assert.equal(c.amounts[0].value,1481020000);assert.equal(c.amounts[1].value,null,'a figure that cannot be read has no value');assert.equal(c.amounts.length,2);assert.deepEqual(find('ரூ.1,000 கோ\ufffdோடி நிதி').amounts.map(a=>a.value),[null],'a garbled unit is not dropped silently');assert.match(c.amounts[0].near,/total cost of Rs\.148\.102 crore/);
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
