// What the nightly publishing may change without a person. Anything else stays a pull request for the owner.
//   node scripts/publish-guard.mjs <name> <base commit> <new commit>
// Always run the copy that is on main, never the one on the branch being checked. It imports nothing from the project for that reason.
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const DAY=86400000,dupes=l=>{const s=new Set(),d=[];for(const x of l)s.has(x)?d.push(x):s.add(x);return d},obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const need=(ok,why)=>{if(!ok)throw Error(why)},arr=(x,name)=>{need(Array.isArray(x),name+' is not a list');return x};
// One rule for each dataset. entries: every entry as [identity, content]. An identity may stand there once.
//   lose: share of entries that may leave (0: none). "leaves" says which entries may always leave, such as a notice that has ended.
//   change: share of the kept entries that may change at once; more looks like an overwrite. whole: identities are counted over the whole folder;
//   again: a later file there may hold an entry anew, such as a comparison made again in another month.
//   check: what must hold inside the file, given the file before and a reader for other files of the same commit.
const ids=(list,key)=>arr(list,'the list').map(x=>[key(x),JSON.stringify(x)]),keyed=o=>{need(obj(o),'it is not a list of named entries');return Object.entries(o).map(([k,v])=>[k,JSON.stringify(v)])};
const shards=dir=>({files:new RegExp('^public/data/tenders/'+dir+'/\\d{1,3}\\.json$'),entries:keyed,whole:true,lose:.02,change:.25});
const counts=(now,was,names,at)=>{for(const n of names){const a=was?.[n],b=now?.[n];need(Number.isFinite(b)&&b>=0,at+n+' is not a number');if(Number.isFinite(a))need(b>=a*.98,at+n+' falls from '+a+' to '+b)}};
export const RULES=[
  {job:'documents',files:/^data\/documents\/[\w.() -]+\.json$/,check:(d,was)=>{need(d.id&&d.source&&d.sha256,'id, source or checksum is missing');if(was)need(was.id===d.id,'it is now about another record')}},
  {job:'documents',files:/^public\/read\/index\.json$/,entries:d=>ids(d,x=>x.id),lose:1,check:(d,was,read)=>{for(const x of d)need(read('public/read/'+String(x.file).split('/').pop())!==null,'it names a text that is not there: '+x.file)}},
  {job:'documents',files:/^public\/read\/[\w.()-]+\.json$/,remove:true,check:d=>need(d.id&&arr(d.pages,'pages').length,'it has no pages')},
  {job:'documents',files:/^public\/checks\/20\d\d-\d\d\.json$/,entries:d=>ids(d,x=>x.id),whole:true,again:true,lose:0,change:.5},
  {job:'documents',files:/^public\/checks\/gazette\/20\d\d\.txt$/,entries:t=>t.split('\n').filter(Boolean).map(l=>{need(/^gazette-[^|]+\|[0-9a-f]{12}\|/.test(l),'a line is not a comparison: '+l.slice(0,60));return [l.split('|')[0],l]}),lose:0,change:.5},
  {job:'documents',files:/^public\/checks\/gazette\/index\.json$/,check:(d,was)=>{for(const k of Object.keys(d.total||{}))need(Object.values(d.years).reduce((n,y)=>n+(y[k]||0),0)===d.total[k],'its total of '+k+' is not the sum of its years');for(const y of Object.keys(was?.years||{}))need(d.years[y],'the year '+y+' is gone')}},
  {job:'notices',files:/^public\/data\/notices\/districts\.json$/,entries:d=>ids(d.notices,x=>[x.d,x.url,x.title].join('|')),lose:.2,leaves:x=>{const n=JSON.parse(x);return !!n.to&&Date.parse(n.to)<Date.now()},check:(d,was)=>{for(const k of Object.keys(was?.coverage||{}))need(d.coverage?.[k],'the district '+k+' is gone')}},
  {job:'notices',files:/^public\/data\/releases\/[a-z]+\.json$/,entries:d=>ids(d.items,x=>x.url),lose:0,change:.25},
  {job:'notices',files:/^public\/import\/index\.json$/,entries:d=>ids(d,x=>x.file),lose:0,change:1,check:(d,was,read)=>{for(const x of d){const f=read('public/import/'+String(x.file).replace(/^\/?import\//,''));need(f!==null,'it names a file that is not there: '+x.file);need(JSON.parse(f).length===x.rows,x.file+' does not have '+x.rows+' rows')}}},
  {job:'notices',files:/^public\/import\/[a-z]+\/[\w.-]+\.json$/,entries:d=>ids(d,x=>x.id),lose:0,change:.25,whole:true},
  {job:'notices',files:/^data\/source-watch\.json$/,check:d=>need(obj(d.lists)&&Object.values(d.lists).every(Array.isArray),'its lists are missing')},
  {job:'parliament',files:/^public\/data\/parliament\/questions\.json$/,entries:d=>ids(d.questions,x=>[x.h,x.s,x.no,x.t].join('|')),lose:0,change:.1},
  {job:'parliament',files:/^data\/parliament-checked\.json$/,check:(d,was)=>{for(const [k,v] of Object.entries(was||{}))need(k in d&&(typeof v!=='number'||d[k]>=v),'the progress of '+k+' goes back')}},
  {job:'worldbank',files:/^public\/data\/worldbank\/contracts\.json$/,entries:d=>ids(d.contracts,x=>[x.no,x.d,x.title,x.usd].join('|')),lose:.02,change:1},
  {job:'tenders',files:/^public\/data\/tenders\/summary\.json$/,entries:d=>ids(d.years,x=>x.year),lose:0,change:1,check:(d,was)=>{counts(d.totals,was?.totals,['all','awarded','cancelled'],'total ');for(const k of ['all','awarded','cancelled'])need(d.years.reduce((n,y)=>n+y[k],d.undated[k])===d.totals[k],'the years do not add up to the total of '+k);
    for(const y of d.years)counts(y,was?.years.find(x=>x.year===y.year),['all'],y.year+': ')}},
  {job:'tenders',files:/^public\/data\/tenders\/organisations\.json$/,entries:d=>keyed(d.list),lose:.02,change:1},
  {job:'tenders',files:/^public\/data\/tenders\/insights\.json$/,entries:d=>ids(d.years,x=>x.year),lose:0,change:1,check:(d,was)=>{counts(d.totals,was?.totals,['tenders','bids'],'total ');for(const k of ['organisations','kinds','firms','largest'])need(arr(d[k],k).length>=.8*(was?.[k]?.length||1),k+' shrinks to '+d[k].length)}},
  {job:'tenders',files:/^public\/data\/tenders\/letters\/summary\.json$/,check:(d,was)=>counts(d,was,['awarded','letters'],'')},
  {job:'tenders',files:/^public\/data\/tenders\/life\/summary\.json$/,check:(d,was)=>counts(d,was,['cancelled','strong'],'')},
  {job:'tenders',files:/^public\/data\/tenders\/reasons\/summary\.json$/,check:(d,was)=>counts(d,was,['papers','found'],'')},
  ...['letters','life','reasons'].map(d=>({job:'tenders',...shards(d)})),
  {job:'tenders',files:/^public\/checks\/awards\.json$/,entries:d=>Object.entries(d).filter(([,v])=>Array.isArray(v)).flatMap(([k,v])=>v.map(x=>[k+'|'+(typeof x==='string'?x:JSON.stringify(x)),''])),lose:.2},
  {job:'tenders',files:/^public\/checks\/awards-years\.json$/,entries:d=>keyed(d.years),lose:0,change:1,check:(d,was)=>{need(d.total?.length===d.fields?.length,'its totals do not fit its columns');if(was)need(d.total[0]>=was.total[0]*.98,'the total falls from '+was.total[0]+' to '+d.total[0])}},
  {job:'images',files:/^public\/images\/index\.json$/,check:(d,was)=>{for(const g of ['topics','records','scenes'])for(const [k,v] of Object.entries(was?.[g]||{}))need(JSON.stringify(d[g]?.[k])===JSON.stringify(v),'the approved entry '+g+'/'+k+' is changed or gone')}},
  {job:'images',files:/^public\/images\/(?:topics|records|scenes)\/[a-z0-9][a-z0-9._-]*\.(?:svg|webp|png|jpe?g)$/,picture:true},
];
export const JOBS=[...new Set(RULES.map(r=>r.job))],ruleFor=(job,file)=>file.includes('..')?undefined:RULES.find(r=>r.job===job&&r.files.test(file));
const LIMIT={files:4000,file:30e6,total:80e6};
const SECRETS=/-----BEGIN [A-Z ]*PRIVATE KEY-----|\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{40,}|\bAKIA[0-9A-Z]{16}\b|\bAIza[0-9A-Za-z_-]{35}\b|\bsk-[A-Za-z0-9_-]{32,}/;
const open=(file,text)=>file.endsWith('.json')?JSON.parse(text):text;
// The entries of a dataset before and after: nothing twice, nothing lost beyond its rule, no sweeping overwrite.
export function compare(rule,before,after,times=1){
  const twice=dupes(after.map(x=>x[0])),old=new Map(before),had=new Set(dupes(before.map(x=>x[0]))),again=twice.filter(k=>!had.has(k));if(again.length&&!rule.again)return again.length+' entr'+(again.length===1?'y stands':'ies stand')+' there twice, such as '+String(again[0]).slice(0,80);
  const now=new Map(after),gone=[...old].filter(([k,v])=>!now.has(k)&&!rule.leaves?.(v)),may=rule.lose===0?0:Math.max(2,old.size*rule.lose*times);if(gone.length>may)return gone.length+' of '+old.size+' entries would be lost, such as '+String(gone[0][0]).slice(0,80);
  if(rule.change!=null&&rule.change<1&&times===1){let same=0,diff=0;for(const [k,v] of old)if(now.has(k))now.get(k)===v?same++:diff++;if(diff>Math.max(10,(same+diff)*rule.change))return diff+' of '+(same+diff)+' entries would be rewritten at once'}
  return '';
}
// before and after: readers that give a file's text at a commit, or null. Returns what is wrong with one changed file.
export function problemIn(job,file,before,after){
  const rule=ruleFor(job,file);if(!rule)return 'is not a file this job may write';
  const old=before(file),text=after(file);if(text===null)return rule.remove?'':'would be deleted';
  if(rule.picture)return old!==null?'would replace an approved picture':'';
  if(SECRETS.test(text))return 'holds something that looks like a key or a token';
  let now,was=null;try{now=open(file,text)}catch{return 'is not valid JSON'}if(old!==null)try{was=open(file,old)}catch{}
  try{if(rule.check)rule.check(now,was,after);if(rule.entries&&!rule.whole)return compare(rule,was?rule.entries(was):[],rule.entries(now));if(rule.again){const d=dupes(rule.entries(now).map(x=>x[0]));need(!d.length,d.length+' entries stand there twice, such as '+d[0])}else if(rule.entries)rule.entries(now)}catch(e){return ': '+e.message}
  return '';
}
function main([name,base,head]){
  const git=(...a)=>execFileSync('git',a,{maxBuffer:400e6,stdio:['ignore','pipe','ignore']}),bad=[];
  if(!JOBS.includes(name)){console.error('::error::Unknown job: '+name);process.exit(1)}
  const reader=c=>{const kept=new Map();return f=>{if(!kept.has(f)){let t=null;try{t=git('cat-file','blob',c+':'+f).toString()}catch{}kept.set(f,t)}return kept.get(f)}},before=reader(base),after=reader(head),names=c=>git('ls-tree','-r','-z','--name-only',c).toString().split('\0');
  // Raw entries carry the file mode: links, programs and submodules are refused, whatever they are called.
  const rows=git('diff','--raw','-z','--no-renames','--abbrev=40',base,head).toString().split('\0').filter(Boolean),list=[];
  for(let i=0;i<rows.length;i+=2){const [,mode,,now]=rows[i].slice(1).split(' ');list.push({mode,now,file:rows[i+1]})}
  if(!list.length){console.log('Nothing to publish');return}
  if(list.length>LIMIT.files)bad.push(list.length+' files at once');let total=0;const none=/^0+$/,sound=[];
  for(const x of list){
    if(!none.test(x.now)){if(x.mode!=='100644'){bad.push(x.file+' is not an ordinary file ('+x.mode+')');continue}
      const size=Number(git('cat-file','-s',x.now));total+=size;if(size>LIMIT.file){bad.push(x.file+' is too large');continue}}
    const p=problemIn(name,x.file,before,after);p?bad.push(x.file+(p.startsWith(':')?'':' ')+p):sound.push(x.file)}
  if(total>LIMIT.total)bad.push('too much at once: '+Math.round(total/1e6)+' MB');
  // Folders whose entries may move from one file to another are compared as one list, and so is every dataset with its state of 30 days ago:
  // small losses, each allowed, must not add up.
  let month='';try{month=git('rev-list','-1','--before='+new Date(Date.now()-30*DAY).toISOString(),base).toString().trim()}catch{}
  const touched=[...new Set(list.map(x=>ruleFor(name,x.file)).filter(r=>r?.entries))];
  if(!bad.length)for(const rule of touched){
    const all=(c,read)=>names(c).filter(f=>ruleFor(name,f)===rule).flatMap(f=>{try{return rule.entries(open(f,read(f)))}catch{return []}}),now=rule.whole?all(head,after):null;
    if(rule.whole){const p=compare(rule,all(base,before),now);if(p)bad.push(rule.files.source.replace(/\\/g,'')+': '+p)}
    if(month&&rule.lose>0&&rule.lose<.2){const p=compare({...rule,leaves:undefined},all(month,reader(month)),now||all(head,after),2);if(p)bad.push('Within 30 days, '+rule.files.source.replace(/\\/g,'')+': '+p)}}
  // The same picture under a second name.
  if(name==='images'){const had=new Map(git('ls-tree','-r','-z',base,'public').toString().split('\0').filter(Boolean).map(l=>[l.split(/[ \t]/)[2],l.split('\t')[1]]));for(const x of list)if(!none.test(x.now)&&!x.file.endsWith('.json')&&had.has(x.now))bad.push(x.file+' is the same picture as '+had.get(x.now))}
  if(bad.length){for(const b of bad.slice(0,20))console.error('::error::'+b.replace(/[\r\n%]/g,' '));console.error(bad.length+' problem(s): this change needs a person.');process.exit(1)}
  console.log('Allowed: '+list.length+' file(s) of '+name);
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)main(process.argv.slice(2));
