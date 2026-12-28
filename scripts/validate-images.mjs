// Checks the shared picture index and files. With --only-images BASE it also requires that the branch changes nothing else.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const root=process.cwd(),dir=path.join(root,'public/images'),errors=[],bad=m=>errors.push(m);
const TOPICS=['health','water','agriculture','education','transport','road','housing','energy','environment','welfare','finance','works','public'];
const LIMIT={'.svg':100_000,'.webp':300_000,'.png':300_000,'.jpg':300_000,'.jpeg':300_000};
const magic={'.png':b=>b.subarray(0,4).toString('hex')==='89504e47','.jpg':b=>b.subarray(0,2).toString('hex')==='ffd8','.jpeg':b=>b.subarray(0,2).toString('hex')==='ffd8','.webp':b=>b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WEBP','.svg':b=>/<svg[\s>]/i.test(b.subarray(0,2000).toString())};
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>{const p=path.join(d,e.name);if(e.isSymbolicLink()){bad('Symbolic links are not allowed: '+p);return []}return e.isDirectory()?walk(p):[p]});
let index={topics:{},records:{}};try{index=JSON.parse(fs.readFileSync(path.join(dir,'index.json'),'utf8'))}catch(e){bad('index.json is not valid JSON: '+e.message)}
const used=new Set();
for(const [group,list] of [['topics',index.topics||{}],['records',index.records||{}]])for(const [id,x] of Object.entries(list)){
  const at=group+'/'+id;if(group==='topics'&&!TOPICS.includes(id))bad(at+': unknown topic');
  if(!new RegExp('^/images/(topics|records)/[a-z0-9][a-z0-9._-]*\\.(svg|webp|png|jpe?g)$').test(x.path||'')){bad(at+': path must be a lower-case file under /images/topics/ or /images/records/');continue}
  if(!fs.existsSync(path.join(root,'public',x.path)))bad(at+': file is missing');used.add(x.path);
  if(!(x.width>=200&&x.height>=200))bad(at+': width and height are needed');if(!x.alt_en||!x.alt_ta)bad(at+': alt_en and alt_ta are needed');
  if(group==='records'&&!/^[0-9a-f]{12}$/.test(x.rev||''))bad(at+': rev must be the request\'s content_hash');
}
for(const f of walk(dir)){const rel='/images/'+path.relative(dir,f).split(path.sep).join('/');if(rel==='/images/index.json')continue;const ext=path.extname(f).toLowerCase(),body=fs.readFileSync(f);
  if(!LIMIT[ext]){bad(rel+': file type not allowed');continue}if(body.length>LIMIT[ext])bad(rel+': larger than '+LIMIT[ext]/1000+' KB');if(!magic[ext](body))bad(rel+': content does not match its file type');if(!used.has(rel))bad(rel+': not listed in index.json');
  if(ext==='.svg'){const s=body.toString();if(/<script|<foreignObject|\son[a-z]+\s*=|javascript:|<!ENTITY|<iframe|@import/i.test(s)||/(?:href|src)\s*=\s*["'](?!#)/i.test(s)||/url\(\s*["']?(?!#)/i.test(s))bad(rel+': scripts, links and outside files are not allowed in SVG')}}
const base=process.argv.includes('--only-images')&&process.argv[process.argv.indexOf('--only-images')+1];
if(base){const git=(...a)=>execFileSync('git',a,{encoding:'utf8'}),changed=git('diff','--name-status','--no-renames',base+'...HEAD').trim().split('\n').filter(Boolean).map(l=>l.split('\t'));if(!changed.length)bad('No changes');
  for(const [s,f] of changed){if(!f.startsWith('public/images/'))bad('Image branches may only change public/images/: '+f);else if(s==='D')bad('Existing pictures may not be deleted: '+f)}
  const old=JSON.parse(git('show',base+':public/images/index.json'));for(const g of ['topics','records'])for(const id of Object.keys(old[g]||{}))if(!index[g]?.[id])bad('Existing entry removed: '+g+'/'+id)}
if(errors.length){console.error(errors.join('\n'));process.exit(1)}console.log('Images valid: '+Object.keys(index.topics||{}).length+' topics, '+Object.keys(index.records||{}).length+' records');
