// Nightly publishing against a throwaway repository: what goes to main by itself, what waits for a person, and that nothing is lost or forced.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync,spawn,spawnSync} from 'node:child_process';
import {JOBS,RULES,problemIn,compare,ruleFor} from '../scripts/publish-guard.mjs';
{ // Every file that a nightly job can write has a rule of its own, and what is stored today passes it.
  const files=execFileSync('git',['ls-files','data/documents','public/read','public/checks','public/data/notices','public/data/releases','public/import','data/source-watch.json','public/data/parliament','data/parliament-checked.json','public/data/tenders','public/data/worldbank','public/images'],{maxBuffer:1e8}).toString().trim().split('\n'),read=f=>{try{return fs.readFileSync(f,'utf8')}catch{return null}},whole=new Map();
  for(const f of files){const job=JOBS.find(j=>ruleFor(j,f));assert.ok(job,'no rule for '+f);const rule=ruleFor(job,f);if(rule.picture)continue;assert.equal(problemIn(job,f,read,read),'',f);
    if(rule.entries){const l=rule.entries(f.endsWith('.json')?JSON.parse(read(f)):read(f));if(rule.whole)whole.set(rule,[...(whole.get(rule)||[]),...l]);else assert.equal(compare(rule,[],l),'',f)}}
  for(const [r,l] of whole)assert.equal(compare(r,[],l),'',r.files.source);
  // Each dataset with entries: one lost, one doubled, emptied.
  for(const r of RULES.filter(r=>r.entries)){const all=Array.from({length:1000},(_,i)=>['k'+i,'{}']),name=r.files.source;
    assert.match(compare({...r,leaves:undefined},all,[]),r.lose===1?/^$/:/would be lost/,name+' emptied');if(r.lose===0)assert.match(compare(r,all,all.slice(1)),/1 of 1000/,name);if(!r.again)assert.match(compare(r,all,[...all,all[5]]),/twice/,name);
    if(r.change<1)assert.match(compare(r,all,all.map(([k])=>[k,'new'])),/rewritten at once/,name)}
  const t=JSON.parse(read('public/data/tenders/summary.json')),less=structuredClone(t);less.totals.all-=50000;less.years.at(-1).all-=50000;const at=x=>()=>JSON.stringify(x);
  assert.match(problemIn('tenders','public/data/tenders/summary.json',at(t),at(less)),/total all falls/);const odd=structuredClone(t);odd.totals.all++;assert.match(problemIn('tenders','public/data/tenders/summary.json',at(t),at(odd)),/do not add up/);
  const pics=JSON.parse(read('public/images/index.json')),swap=structuredClone(pics),key=Object.keys(pics.scenes)[0];swap.scenes[key].path='/images/scenes/other.webp';assert.match(problemIn('images','public/images/index.json',at(pics),at(swap)),/approved entry/);
  const more=structuredClone(pics);more.scenes['new-scene']={path:'/images/scenes/new.webp'};assert.equal(problemIn('images','public/images/index.json',at(pics),at(more)),'');
  const no=(j,f,a,b,why)=>assert.match(problemIn(j,f,()=>a,()=>b),why,f);
  for(const f of ['worker/index.js','src/shared.js','.github/workflows/checks.yml','scripts/publish-guard.mjs','public/app.js','public/sw.js','public/read/../app.js','wrangler.jsonc','package.json','drizzle/0001.sql','public/checks/x.js','public/checks/new.json'])for(const j of JOBS)no(j,f,null,'{}',/not a file this job may write/);
  no('documents','public/checks/2027-01.json','[]',null,/deleted/);no('images','public/images/scenes/a.webp','old','new',/approved picture/);no('notices','public/data/releases/salem.json',null,'{"items":',/not valid JSON/);no('notices','public/data/releases/salem.json',null,'{"items":[{"url":"ghp_'+'a'.repeat(36)+'"}]}',/key or a token/);
  no('parliament','data/parliament-checked.json','{"RS270":9}','{"RS270":4}',/goes back/);
}
const root=path.resolve('.'),dir=fs.mkdtempSync(os.tmpdir()+'/publish-'),env={...process.env,PATH:dir+'/bin:'+process.env.PATH,PUBLISH_WAIT:'0.05',PUBLISH_ROUNDS:'5',GITHUB_RUN_ID:'7',GITHUB_RUN_ATTEMPT:'1',GITHUB_REPOSITORY:'o/r',GH_TOKEN:'run',PR_TOKEN:'app',SITE:'https://site.test',GIT_CONFIG_GLOBAL:dir+'/config',GIT_CONFIG_SYSTEM:'/dev/null'};
for(const k of Object.keys(env))if(/^GIT_(DIR|WORK_TREE|INDEX_FILE)$/.test(k))delete env[k];
fs.writeFileSync(dir+'/config','[user]\nname=t\nemail=t@example.org\n[init]\ndefaultBranch=main\n');fs.mkdirSync(dir+'/bin');
const git=(cwd,...a)=>execFileSync('git',a,{cwd,env,stdio:['ignore','pipe','pipe']}).toString().trim(),remote=dir+'/r.git',work=dir+'/w',other=dir+'/other',flag=(f,v)=>v===null?fs.rmSync(dir+'/'+f,{force:true}):fs.writeFileSync(dir+'/'+f,v);
// A stand-in for GitHub. It notes which token was used. "switch" holds the number of open switch issues, "state" the result of the tests.
// "switch-after" turns the switch off once the tests have been asked for; "move" changes main at that moment; "closed" is a pull request closed by a person.
fs.writeFileSync(dir+'/bin/gh',`#!/bin/bash
echo "$GH_TOKEN $*" >> ${dir}/calls
case "$*" in
  *issues?state=open*) cat ${dir}/switch;;
  *check-runs?filter=latest*) if [ -e ${dir}/broken ]; then echo 1; else echo 0; fi;;
  *check-runs*) cat ${dir}/state
    if [ -e ${dir}/switch-after ]; then rm ${dir}/switch-after; echo 0 > ${dir}/switch; fi
    if [ -e ${dir}/move ]; then rm ${dir}/move; ( cd ${other} && git pull -q && echo x >> moved && git add . && git commit -qm moved && touch ${dir}/open && git push -q origin HEAD:main; rm -f ${dir}/open ) >/dev/null 2>&1; fi;;
  *"POST repos/o/r/pulls "*) echo "$*" | sed 's/.*head=\\([^ ]*\\).*/\\1/' > ${dir}/head; echo 5;;
  *"repos/o/r/pulls/5 --jq"*) [ -e ${dir}/closed ] && echo "closed x main" || echo "open $(git -C ${remote} rev-parse $(cat ${dir}/head)) main";;
esac
exit 0
`,{mode:0o755});
// The live site shows what is on main, unless the build is broken.
fs.writeFileSync(dir+'/bin/curl',`#!/bin/bash
u="\${@: -1}"; p="\${u#https://site.test}"; p="\${p%%\\?*}"; [ ! -e ${dir}/down ] || exit 22
case "$p" in /) echo '<main id="main">';; /api/home) echo '{"years":{},"latest":{}}';; *) git -C ${remote} cat-file blob "$(cat ${dir}/shown 2>/dev/null || echo main):public$p";; esac
`,{mode:0o755});
const refs=()=>git(remote,'for-each-ref','--format=%(refname:short)').split('\n').sort(),head=r=>git(remote,'rev-parse',r),calls=()=>{const c=fs.existsSync(dir+'/calls')?fs.readFileSync(dir+'/calls','utf8'):'';flag('calls',null);return c};
const fresh=()=>{git(work,'checkout','-q','-f','main');git(work,'pull','-q')},args=(name,patch)=>[root+'/scripts/publish-nightly.sh',name,'patch',patch],run=(name,patch,more={})=>{fresh();return spawnSync('bash',args(name,patch),{cwd:work,env:{...env,...more},encoding:'utf8'})};
const F='public/data/releases/salem.json',body=l=>JSON.stringify({items:l.map(u=>({url:u,title:'t '+u}))})+'\n',items=()=>JSON.parse(git(remote,'cat-file','blob','main:'+F)).items.map(x=>x.url);
const collect=(files,cwd=work)=>{git(cwd,'checkout','-q','-f','main');git(cwd,'pull','-q');for(const [f,v] of Object.entries(files)){fs.mkdirSync(path.dirname(cwd+'/'+f),{recursive:true});if(v===null)fs.rmSync(cwd+'/'+f);else fs.writeFileSync(cwd+'/'+f,v)}git(cwd,'add','-A');const p=dir+'/p'+Math.random().toString(36).slice(2)+'.patch';fs.writeFileSync(p,execFileSync('git',['diff','--cached','--binary','--full-index'],{cwd,env}));git(cwd,'reset','-q','--hard');git(cwd,'clean','-fdq');return p};
let n=0;const good=()=>collect({[F]:body([...items(),'new'+(++n)])}),drop=b=>git(remote,'update-ref','-d','refs/heads/'+b);
try{
  git(dir,'init','-q','--bare',remote);git(dir,'clone','-q',remote,work);fs.mkdirSync(work+'/scripts');for(const f of ['publish-guard.mjs','validate-images.mjs'])fs.copyFileSync(root+'/scripts/'+f,work+'/scripts/'+f);
  fs.mkdirSync(path.dirname(work+'/'+F),{recursive:true});fs.writeFileSync(work+'/'+F,body(['a','b','c']));git(work,'add','.');git(work,'commit','-qm','first');git(work,'push','-q','origin','HEAD:main');git(dir,'clone','-q',remote,other);
  // main is protected: no force, no deletion, and only a commit whose tests passed.
  fs.writeFileSync(remote+'/hooks/update',`#!/bin/sh\n[ "$1" = refs/heads/main ] || exit 0\n[ -e ${dir}/open ] && exit 0\ngrep -q success ${dir}/state || exit 1\n[ "$(git merge-base $2 $3)" = "$2" ]\n`,{mode:0o755});
  let was=head('main'),x;const same=(why,status=1)=>{assert.equal(x.status,status,why+x.stdout+x.stderr);assert.equal(head('main'),was,why)};flag('switch','1');
  // Tests pass: published, seen on the live site, the branch leaves, and each token does only its own part.
  flag('state','success');x=run('notices',good());assert.equal(x.status,0,x.stdout+x.stderr);assert.match(x.stdout,/Published[^]*Live: 1 new file/);assert.deepEqual(items(),['a','b','c','new1']);assert.deepEqual(refs(),['main']);
  let c=calls();assert.match(c,/^app api -X POST repos\/o\/r\/pulls /m);const sha=head('main');assert.match(c,new RegExp('^run api repos/o/r/commits/'+sha+'/check-runs\\?app_id=15368&check_name=test','m'),'the tests of exactly the published commit are read');assert.match(c,/check_name=browser/);assert.doesNotMatch(c,/^app .*check-runs/m);
  // A test fails: the pull request stays open, main stays as it was.
  was=head('main');flag('state','failed');x=run('notices',good());same('failed tests');assert.deepEqual(refs(),['auto/notices-7-1-1','main']);assert.match(calls(),/comments/);drop('auto/notices-7-1-1');
  // GitHub itself refuses a commit without its tests, whatever this script believes.
  flag('state','success');fs.renameSync(remote+'/hooks/update',remote+'/hooks/kept');fs.writeFileSync(remote+'/hooks/update','#!/bin/sh\n[ "$1" != refs/heads/main ]\n',{mode:0o755});x=run('notices',good());same('refused by protection');assert.match(x.stdout,/main refused/);fs.renameSync(remote+'/hooks/kept',remote+'/hooks/update');drop('auto/notices-7-1-1');calls();
  // Code, workflows, deletions, losses, doubles and programs never leave the guard, so no branch and no pull request is made.
  for(const files of [{'worker/index.js':'x'},{'.github/workflows/a.yml':'x'},{[F]:null},{[F]:body(['a'])},{[F]:body([...items(),'a'])},{[F]:'{"items":[]'}]){x=run('notices',collect(files));same(JSON.stringify(files).slice(0,60));assert.deepEqual(refs(),['main'])}
  const link=(()=>{fresh();fs.symlinkSync('/etc/passwd',work+'/public/data/releases/erode.json');git(work,'add','-A');const p=dir+'/l.patch';fs.writeFileSync(p,execFileSync('git',['diff','--cached','--binary'],{cwd:work,env}));git(work,'reset','-q','--hard');return p})();x=run('notices',link);same('a link');assert.match(x.stderr,/not an ordinary file/);assert.equal(calls(),'');
  // The switch: off before, off while the tests run, and no answer at all.
  flag('switch','0');x=run('notices',good());same('off',0);assert.deepEqual(refs(),['auto/notices-7-1-1','main']);assert.doesNotMatch(calls(),/POST/);drop('auto/notices-7-1-1');
  flag('switch','1');flag('switch-after','');x=run('notices',good());same('off while waiting',0);assert.match(x.stdout,/Switched off/);assert.match(calls(),/Stopped: automatic publishing was switched off/);drop('auto/notices-7-1-1');
  flag('switch','');x=run('notices',good());same('no answer',0);drop('auto/notices-7-1-1');flag('switch','1');x=run('notices',good(),{PR_TOKEN:''});same('no App',0);drop('auto/notices-7-1-1');
  // A person closes the pull request, or the site is down before publishing.
  flag('closed','');x=run('notices',good());same('closed by a person',0);flag('closed',null);drop('auto/notices-7-1-1');flag('down','');x=run('notices',good());same('site down');flag('down',null);drop('auto/notices-7-1-1');
  // main moves while the tests run: put on the new main and tested again, the other change is kept.
  calls();flag('move','');x=run('notices',good());assert.equal(x.status,0,x.stdout+x.stderr);assert.match(x.stdout,/main has moved/);assert.ok(git(remote,'ls-tree','-r','--name-only','main').includes('moved'));assert.deepEqual(refs(),['main']);assert.match(calls(),/state=closed/);
  // Two jobs at the same moment: both are published, one after the other, and neither takes back the other's work.
  const G='public/data/releases/erode.json',p1=good(),p2=collect({[G]:body(['e1'])}),start=(cwd,patch,id)=>new Promise(done=>{let out='';const p=spawn('bash',args('notices',patch),{cwd,env:{...env,GITHUB_RUN_ID:id}});p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>out+=d);p.on('close',code=>done({code,out}))});
  fresh();git(other,'checkout','-q','-f','main');git(other,'pull','-q');const two=await Promise.all([start(work,p1,'21'),start(other,p2,'22')]);
  for(const r of two)assert.ok(r.code===0||/closed or changed by someone|clash/.test(r.out),r.out);const list=git(remote,'ls-tree','-r','--name-only','main');assert.ok(items().includes('new'+n)||list.includes('erode'));assert.ok(items().includes('new1'),'nothing published before is lost');
  for(const b of refs())if(b!=='main')drop(b);
  // Two results that clash: the later one is not forced in. The same result again changes nothing.
  const a=good(),b=good();assert.equal(run('notices',a).status,0);was=head('main');x=run('notices',b);same('a clash');assert.match(x.stdout,/clash/);x=run('notices',a);assert.equal(head('main'),was);assert.deepEqual(refs(),['main']);
  // Published, but the site does not show it: reported, with the way back.
  calls();flag('shown',head('main'));x=run('notices',good());assert.equal(x.status,1);assert.match(x.stdout,/press Revert/);assert.match(calls(),/^app api .*comments -f body=@o Published, but the live site/m,'the owner is told');
  // Until that is repaired nothing more is published. Then it goes on by itself.
  was=head('main');x=run('notices',good());same('an earlier deployment failed');assert.match(x.stdout,/An earlier deployment is not live/);assert.match(calls(),/@o Not merged/);drop('auto/notices-7-1-1');
  flag('shown',null);flag('broken','');x=run('notices',good());same('the Cloudflare build failed');drop('auto/notices-7-1-1');
  flag('broken',null);x=run('notices',good());assert.equal(x.status,0,x.stdout+x.stderr);assert.match(x.stdout,/Live: 1/);
}finally{fs.rmSync(dir,{recursive:true,force:true})}
{ // The workflows: only one may write, and the key is used in one place.
  const w=fs.readdirSync('.github/workflows').map(f=>[f,fs.readFileSync('.github/workflows/'+f,'utf8')]);
  assert.deepEqual(w.filter(([,s])=>/^\s+\w[\w-]*: write/m.test(s)).map(x=>x[0]),['publish.yml'],'only publish.yml may write');assert.deepEqual(w.filter(([,s])=>/\{\{\s*secrets\./.test(s)).map(x=>x[0]),['publish.yml']);
  const p=w.find(x=>x[0]==='publish.yml')[1],rights=[...p.match(/^permissions:\n((?:  .*\n)+)/m)[1].matchAll(/^  (\w+): (\w+)/gm)].map(m=>m[1]+':'+m[2]);assert.deepEqual(rights,['contents:write','actions:read','checks:read','issues:read']);
  assert.deepEqual([...p.matchAll(/^\s+permission-([\w-]+): (\w+)/gm)].map(m=>m[1]+':'+m[2]),['pull-requests:write'],'the App gets no other right');
  assert.ok(/environment: nightly-publish/.test(p)&&/head_repository\.full_name == github\.repository/.test(p)&&/group: nightly-publish, cancel-in-progress: false, queue: max/.test(p));for(const m of p.matchAll(/uses: (\S+)/g))assert.match(m[1],/@[0-9a-f]{40}$/,'pinned to a commit');
  for(const m of p.matchAll(/run: \|\n((?: {10}.*\n)+)|run: (.*)/g))assert.ok(!/\$\{\{/.test(m[1]||m[2]),'no outside value is written into a script');
  const names=w.map(([,s])=>s.match(/^name: (.*)$/m)[1]);for(const n of p.match(/workflows: \[(.*)\]/)[1].split(', '))assert.ok(names.includes(n),n);
  assert.ok(!/--force|push .*-f\b|\+HEAD|\+\$sha/.test(fs.readFileSync('scripts/publish-nightly.sh','utf8')),'nothing is forced');
}
console.log('Publishing checks passed');
