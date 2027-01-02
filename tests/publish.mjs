// Nightly publishing against a throwaway repository: what goes to main by itself, what waits for a person, and that nothing is lost or forced.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {JOBS,problemIn} from '../scripts/publish-guard.mjs';
{ // The rules by themselves.
  const d=JOBS.documents,n=JOBS.notices,t=JOBS.tenders,list=k=>JSON.stringify({items:Array.from({length:k},(_,i)=>({id:'r'+i}))}),no=(j,f,a,b,why)=>assert.match(problemIn(j,f,a,b),why,f);
  assert.equal(problemIn(d,'public/read/go-1.json',null,'{"a":1}'),'');assert.equal(problemIn(d,'public/read/go-1.json','{}',null),'','old texts leave by design');
  for(const f of ['worker/index.js','src/shared.js','.github/workflows/checks.yml','scripts/publish-guard.mjs','public/app.js','public/read/../app.js','wrangler.jsonc','package.json','drizzle/0001.sql','public/checks/x.js'])for(const j of Object.values(JOBS))no(j,f,null,'{}',/not a file this job may write/);
  no(d,'public/checks/2027-01.json','{}',null,/deleted/);no(n,'public/import/a.json',list(100),list(90),/lose entries: 100 before, 90 after/);assert.equal(problemIn(n,'public/import/a.json',list(100),list(98)),'');
  no(n,'public/import/a.json',list(3),'{"items":[{"id":"a"},{"id":"a"}]}',/twice/);no(n,'public/import/a.json',null,'{"items":',/not valid JSON/);no(t,'public/data/tenders/s.json',null,'{"k":"ghp_'+'a'.repeat(36)+'"}',/key or a token/);
  no(JOBS.images,'public/images/scenes/a.webp','old','new',/approved picture/);assert.equal(problemIn(JOBS.images,'public/images/scenes/b.webp',null,'RIFF'),'');
}
const root=path.resolve('.'),dir=fs.mkdtempSync(os.tmpdir()+'/publish-'),env={...process.env,PATH:dir+'/bin:'+process.env.PATH,PUBLISH_WAIT:'0',GITHUB_RUN_ID:'7',GITHUB_RUN_ATTEMPT:'1',GITHUB_REPOSITORY:'o/r',GH_TOKEN:'run',PR_TOKEN:'app',GIT_CONFIG_GLOBAL:dir+'/config',GIT_CONFIG_SYSTEM:'/dev/null'};
for(const k of Object.keys(env))if(/^GIT_(DIR|WORK_TREE|INDEX_FILE)$/.test(k))delete env[k];
fs.writeFileSync(dir+'/config','[user]\nname=t\nemail=t@example.org\n[init]\ndefaultBranch=main\n[protocol "file"]\nallow=always\n');fs.mkdirSync(dir+'/bin');
const git=(cwd,...a)=>execFileSync('git',a,{cwd,env,stdio:['ignore','pipe','pipe']}).toString().trim(),remote=dir+'/r.git',work=dir+'/w',other=dir+'/other';
// A stand-in for GitHub: it notes which token was used, answers for the tests, and merges only what the protection would let through.
fs.writeFileSync(dir+'/bin/gh',`#!/bin/bash
echo "$GH_TOKEN $*" >> ${dir}/calls
case "$*" in
  *check-runs*) s=$(cat ${dir}/state); if [ -e ${dir}/move ]; then rm ${dir}/move; cd ${other} && git pull -q && echo x >> moved && git add . && git commit -qm moved && git push -q origin HEAD:main; fi; echo $s;;
  *"POST repos/o/r/pulls "*) echo 5;;
  *merge*) sha=$(echo "$*" | sed 's/.*sha=//'); [ "$(cat ${dir}/state)" = success ] || exit 1; git -C ${remote} update-ref refs/heads/main $sha;;
esac
exit 0
`,{mode:0o755});
const refs=()=>git(remote,'for-each-ref','--format=%(refname:short)').split('\n').sort(),head=r=>git(remote,'rev-parse',r),say=s=>fs.writeFileSync(dir+'/state',s),calls=()=>{const c=fs.readFileSync(dir+'/calls','utf8');fs.writeFileSync(dir+'/calls','');return c};
const run=(name,patch,more={})=>{git(work,'checkout','-q','-f','main');git(work,'pull','-q');return spawnSync('bash',[root+'/scripts/publish-nightly.sh',name,'patch',patch],{cwd:work,env:{...env,...more},encoding:'utf8'})};
// A collector's result: the files it changed, as a patch.
const collect=files=>{git(work,'checkout','-q','-f','main');git(work,'pull','-q');for(const [f,v] of Object.entries(files)){fs.mkdirSync(path.dirname(work+'/'+f),{recursive:true});if(v===null)fs.rmSync(work+'/'+f);else fs.writeFileSync(work+'/'+f,v)}git(work,'add','-A');const p=dir+'/p'+Math.random().toString(36).slice(2)+'.patch';fs.writeFileSync(p,execFileSync('git',['diff','--cached','--binary','--full-index'],{cwd:work,env}));git(work,'reset','-q','--hard');git(work,'clean','-fdq');return p};
try{
  git(dir,'init','-q','--bare',remote);git(dir,'clone','-q',remote,work);fs.mkdirSync(work+'/scripts');for(const f of ['publish-guard.mjs','validate-images.mjs'])fs.copyFileSync(root+'/scripts/'+f,work+'/scripts/'+f);
  fs.mkdirSync(work+'/public/import',{recursive:true});fs.writeFileSync(work+'/public/import/a.json','{"items":[{"id":"1"}]}\n');git(work,'add','.');git(work,'commit','-qm','first');git(work,'push','-q','origin','HEAD:main');git(dir,'clone','-q',remote,other);fs.writeFileSync(dir+'/calls','');
  let was=head('main'),x;const good=()=>collect({'public/import/a.json':'{"items":[{"id":"1"},{"id":"'+Math.random()+'"}]}\n'}),same=why=>{assert.equal(x.status,1,why+x.stdout+x.stderr);assert.equal(head('main'),was,why)};
  // Tests pass: merged, the branch leaves, and each token does only its own part.
  say('success');x=run('notices',good());assert.equal(x.status,0,x.stdout+x.stderr);assert.match(x.stdout,/Published/);assert.notEqual(head('main'),was);assert.deepEqual(refs(),['main']);
  let c=calls();assert.match(c,/^app api -X POST repos\/o\/r\/pulls /m);assert.match(c,/^run api -X PUT repos\/o\/r\/pulls\/5\/merge .*sha=[0-9a-f]{40}$/m,'only the tested commit is merged');assert.doesNotMatch(c,/^app .*merge/m);
  // A test fails: the pull request stays open, main stays as it was.
  was=head('main');say('failed');x=run('notices',good());same('failed tests');assert.deepEqual(refs(),['auto/notices-7-1-1','main']);c=calls();assert.doesNotMatch(c,/\/merge /);assert.match(c,/comments/);git(remote,'update-ref','-d','refs/heads/auto/notices-7-1-1');
  // Code, workflows, deletions and programs never leave the guard, so no branch and no pull request is made.
  say('success');for(const files of [{'worker/index.js':'x'},{'.github/workflows/a.yml':'x'},{'public/import/a.json':null},{'public/import/a.json':'{"items":[]'}]){x=run('notices',collect(files));same(Object.keys(files)[0]);assert.deepEqual(refs(),['main'])}
  const link=(()=>{git(work,'checkout','-q','-f','main');fs.symlinkSync('/etc/passwd',work+'/public/import/b.json');git(work,'add','-A');const p=dir+'/l.patch';fs.writeFileSync(p,execFileSync('git',['diff','--cached','--binary'],{cwd:work,env}));git(work,'reset','-q','--hard');return p})();x=run('notices',link);same('a link');assert.match(x.stderr,/not an ordinary file/);assert.equal(calls(),'');
  // Switched off: the result waits on its branch.
  x=run('notices',good(),{PR_TOKEN:''});assert.equal(x.status,0);assert.equal(head('main'),was);assert.deepEqual(refs(),['auto/notices-7-1-1','main']);assert.equal(calls(),'');git(remote,'update-ref','-d','refs/heads/auto/notices-7-1-1');
  // main moves while the tests run: put on the new main and tested again, the other change is kept.
  fs.writeFileSync(dir+'/move','');x=run('notices',good());assert.equal(x.status,0,x.stdout+x.stderr);assert.match(x.stdout,/main has moved/);assert.ok(git(remote,'ls-tree','-r','--name-only','main').includes('moved'));assert.deepEqual(refs(),['main']);assert.match(calls(),/state=closed/);
  // Two results that clash: the later one is not forced in.
  const a=good(),b=good();assert.equal(run('notices',a).status,0);was=head('main');x=run('notices',b);same('a clash');assert.match(x.stdout,/clash/);
  // The same result again changes nothing.
  was=head('main');x=run('notices',a);assert.equal(head('main'),was);assert.deepEqual(refs(),['main']);
}finally{fs.rmSync(dir,{recursive:true,force:true})}
{ // The workflows: only one may write, and the key is used in one place.
  const w=fs.readdirSync('.github/workflows').map(f=>[f,fs.readFileSync('.github/workflows/'+f,'utf8')]);
  assert.deepEqual(w.filter(([,s])=>/^\s+\w[\w-]*: write/m.test(s)).map(x=>x[0]),['publish.yml'],'only publish.yml may write');
  assert.deepEqual(w.filter(([,s])=>/\{\{\s*secrets\./.test(s)).map(x=>x[0]),['publish.yml']);
  const p=w.find(x=>x[0]==='publish.yml')[1];assert.ok(/environment: nightly-publish/.test(p)&&/head_repository\.full_name == github\.repository/.test(p));for(const m of p.matchAll(/uses: (\S+)/g))assert.match(m[1],/@[0-9a-f]{40}$/,'pinned to a commit');
  for(const m of p.matchAll(/run: \|\n((?: {10}.*\n)+)|run: (.*)/g))assert.ok(!/\$\{\{/.test(m[1]||m[2]),'no outside value is written into a script');
  const names=w.map(([,s])=>s.match(/^name: (.*)$/m)[1]);for(const n of p.match(/workflows: \[(.*)\]/)[1].split(', '))assert.ok(names.includes(n),n);
}
console.log('Publishing checks passed');
