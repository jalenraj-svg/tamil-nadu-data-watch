// scripts/publish-tested.sh against a throwaway repository: what is refused stays on its branch, what is accepted leaves nothing behind.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
const script=path.resolve('scripts/publish-tested.sh'),dir=fs.mkdtempSync(os.tmpdir()+'/publish-'),env={...process.env,PATH:dir+'/bin:'+process.env.PATH,PUBLISH_WAIT:'0',GITHUB_RUN_ID:'7',GIT_CONFIG_GLOBAL:dir+'/config',GIT_CONFIG_SYSTEM:'/dev/null'};
for(const k of Object.keys(env))if(/^GIT_(DIR|WORK_TREE|INDEX_FILE)$/.test(k))delete env[k];
fs.writeFileSync(dir+'/config','[user]\nname=t\nemail=t@example.org\n[init]\ndefaultBranch=main\n');fs.mkdirSync(dir+'/bin');
fs.writeFileSync(dir+'/bin/gh','#!/bin/sh\necho "$*" >> '+dir+'/calls\n[ "$1 $2" = "run list" ] && echo 1\n[ "$1 $2" = "run watch" ] && [ -e '+dir+'/red ] && exit 1\nexit 0\n',{mode:0o755});
const git=(cwd,...a)=>execFileSync('git',a,{cwd,env,stdio:['ignore','pipe','pipe']}).toString().trim(),remote=dir+'/r.git',work=dir+'/w',hook=remote+'/hooks/update';
const run=(...a)=>spawnSync('bash',[script,...a],{cwd:work,env,encoding:'utf8'}),refs=()=>git(remote,'for-each-ref','--format=%(refname:short)').split('\n').sort(),head=r=>git(remote,'rev-parse',r);
const commit=f=>{fs.writeFileSync(work+'/'+f,f);git(work,'add','.');git(work,'commit','-qm',f);return git(work,'rev-parse','HEAD')};
try{
  git(dir,'init','-q','--bare',remote);git(dir,'clone','-q',remote,work);const first=commit('a');git(work,'push','-q','origin','HEAD:main');
  // main refuses, as a protected branch does
  fs.mkdirSync(remote+'/hooks',{recursive:true});fs.writeFileSync(hook,'#!/bin/sh\n[ "$1" = refs/heads/main ] && exit 1\nexit 0\n',{mode:0o755});
  const b=commit('b');let x=run('documents','rebase');assert.equal(x.status,1);assert.match(x.stdout,/kept on auto\/documents-7/);assert.deepEqual(refs(),['auto/documents-7','main']);assert.equal(head('auto/documents-7'),b);assert.equal(head('main'),first);
  assert.equal(fs.readFileSync(dir+'/calls','utf8').match(/workflow run/g).length,1,'the same commit is not tested three times');
  x=run('images','direct',b);assert.equal(x.status,1);assert.equal(head('main'),first);
  // main accepts
  fs.rmSync(hook);x=run('documents','rebase');assert.equal(x.status,0,x.stdout+x.stderr);assert.equal(head('main'),b);assert.deepEqual(refs(),['main']);
  const c=commit('c');fs.writeFileSync(dir+'/calls','');x=run('images','direct',c);assert.equal(x.status,0,x.stdout+x.stderr);assert.equal(head('main'),c);assert.match(fs.readFileSync(dir+'/calls','utf8'),/--commit \w{40} --event push/);assert.doesNotMatch(fs.readFileSync(dir+'/calls','utf8'),/workflow run/);
  // failed tests: never published
  fs.writeFileSync(dir+'/red','');commit('d');assert.equal(run('images','direct','HEAD').status,1);assert.equal(run('documents','rebase').status,1);assert.equal(head('main'),c);assert.deepEqual(refs(),['main']);
}finally{fs.rmSync(dir,{recursive:true,force:true})}
console.log('Publishing checks passed');
