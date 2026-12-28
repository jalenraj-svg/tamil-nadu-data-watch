// Reads the original PDFs of the day's priority announcements, page by page. No AI.
// node scripts/read-documents.mjs [limit]
// Text layer first; scanned pages go through OCR. A document already read is skipped without a download.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const SITE='https://tamil-nadu-data-watch.tndatawatch.workers.dev',DIR='data/documents',MAX_PAGES=40;
// The site does not publish personal contact or identity details, so the saved text drops them too.
export function redact(text){return text.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,'[email removed]').replace(/(?<![\d,.])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\d,])/g,'[phone removed]').replace(/(?<!\d)\d{4}[ -]\d{4}[ -]\d{4}(?!\d)/g,'[number removed]').replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g,'[number removed]')}
export const tidy=t=>redact(t.replace(/\f/g,'').replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim());
export const fileFor=id=>path.join(DIR,id.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,100)+'.json');
export const alreadyRead=(saved,record,rev)=>!!saved&&saved.source===record.source&&saved.rev===rev;
const run=(cmd,args)=>execFileSync(cmd,args,{encoding:'utf8',maxBuffer:64e6,stdio:['ignore','pipe','ignore']});
export function readPdf(file,work){
  const total=+run('pdfinfo',[file]).match(/Pages:\s+(\d+)/)[1],pages=[];
  for(let n=1;n<=Math.min(total,MAX_PAGES);n++){
    let text=tidy(run('pdftotext',['-layout','-f',n,'-l',n,file,'-'].map(String))),method='text';
    if(text.replace(/\s/g,'').length<60){const base=path.join(work,'p'+n);run('pdftoppm',['-r','300','-gray','-png','-singlefile','-f',n,'-l',n,file,base].map(String));text=tidy(run('tesseract',[base+'.png','stdout','-l','eng+tam','--psm','4']));method='ocr';fs.unlinkSync(base+'.png')}
    pages.push({page:n,method,text});
  }
  return {total,pages};
}
async function main(limit){
  const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('src/shared.js','utf8')+';globalThis.s={revision}',ctx);const {revision}=ctx.s;
  const answer=await fetch(SITE+'/api/priority');if(!answer.ok)throw Error('Priority list HTTP '+answer.status);
  const list=(await answer.json()).results.filter(r=>r.source).slice(0,limit),tally={read:0,skipped:0,failed:0};fs.mkdirSync(DIR,{recursive:true});
  for(const r of list){
    const file=fileFor(r.id),rev=revision(r);let saved=null;try{saved=JSON.parse(fs.readFileSync(file,'utf8'))}catch{}
    if(alreadyRead(saved,r,rev)){tally.skipped++;continue}
    const work=fs.mkdtempSync(path.join(os.tmpdir(),'doc-'));
    try{
      let pdf;for(let t=0;t<4;t++){if(t)await new Promise(ok=>setTimeout(ok,20000*t));try{pdf=await fetch(SITE+'/api/priority/'+encodeURIComponent(r.id)+'.pdf',{signal:AbortSignal.timeout(90000)});if(pdf.ok||pdf.status===404)break}catch(e){if(t===3)throw e}}if(!pdf?.ok)throw Error('HTTP '+pdf?.status);
      const body=Buffer.from(await pdf.arrayBuffer());if(body.subarray(0,5).toString()!=='%PDF-')throw Error('not a PDF');
      const sha256=createHash('sha256').update(body).digest('hex');
      if(saved?.sha256===sha256){fs.writeFileSync(file,JSON.stringify({...saved,source:r.source,rev},null,1)+'\n');tally.skipped++;continue}
      const local=path.join(work,'d.pdf');fs.writeFileSync(local,body);const {total,pages}=readPdf(local,work);
      fs.writeFileSync(file,JSON.stringify({id:r.id,ref:r.ref,date:r.date,source:r.source,rev,sha256,pages:total,read:pages.length,read_on:new Date().toISOString().slice(0,10),note:'Machine-read text. OCR can misread figures: check the page before using one.',text:pages},null,1)+'\n');tally.read++;
    }catch(e){tally.failed++;console.log('::warning::Not read: '+r.id+' ('+e.message.slice(0,120)+')')}
    finally{fs.rmSync(work,{recursive:true,force:true})}
  }
  console.log(`Documents read ${tally.read}, unchanged ${tally.skipped}, failed ${tally.failed}`);
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)await main(Math.min(5,+process.argv[2]||5));
