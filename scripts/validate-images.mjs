// Checks the shared picture index and files. With --only-images BASE it also requires that the branch changes nothing else.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const root=process.cwd(),dir=path.join(root,'public/images'),errors=[],bad=m=>errors.push(m);
// The kinds of work are the rows of automation/SCENES.md. The Images workflow runs a copy of this file on its own, so it imports nothing
// from the project, and for a picture branch the list is the one on main.
const listBase=process.argv.includes('--only-images')&&process.argv[process.argv.indexOf('--only-images')+1];
const SCENE_IDS=[...(listBase?execFileSync('git',['show',listBase+':automation/SCENES.md'],{encoding:'utf8'}):fs.readFileSync(path.join(root,'automation/SCENES.md'),'utf8')).matchAll(/^\| ([a-z0-9-]+) \|/gm)].map(m=>m[1]).filter(x=>x!=='id');
const TOPICS=['health','water','agriculture','education','transport','road','housing','energy','environment','welfare','finance','works','public'];
const LIMIT={'.svg':100_000,'.webp':300_000,'.png':300_000,'.jpg':300_000,'.jpeg':300_000};
const magic={'.png':b=>b.subarray(0,4).toString('hex')==='89504e47','.jpg':b=>b.subarray(0,2).toString('hex')==='ffd8','.jpeg':b=>b.subarray(0,2).toString('hex')==='ffd8','.webp':b=>b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WEBP','.svg':b=>/<svg[\s>]/i.test(b.subarray(0,2000).toString())};
// A picture is drawing instructions only. What is not on these lists is refused, so that nothing has to be recognised as dangerous.
const SVG_TAGS=new Set('svg g defs symbol use title desc path rect circle ellipse line polyline polygon text tspan textPath linearGradient radialGradient stop clipPath mask pattern marker filter feGaussianBlur feOffset feBlend feMerge feMergeNode feFlood feComposite feColorMatrix feDropShadow style'.split(' '));
const SVG_ATTRS=new Set(('id class style d x y x1 y1 x2 y2 cx cy r rx ry fx fy width height viewBox preserveAspectRatio points transform fill stroke opacity offset version role type media dx dy rotate textLength lengthAdjust startOffset in in2 result mode operator values stdDeviation '
  +'gradientUnits gradientTransform spreadMethod patternUnits patternContentUnits patternTransform clipPathUnits maskUnits maskContentUnits markerWidth markerHeight markerUnits refX refY orient filterUnits primitiveUnits href xlink:href xmlns xmlns:xlink xml:space xml:lang lang aria-label aria-labelledby aria-hidden focusable '
  +'fill-rule fill-opacity clip-rule clip-path mask filter color stroke-width stroke-linecap stroke-linejoin stroke-miterlimit stroke-dasharray stroke-dashoffset stroke-opacity stop-color stop-opacity flood-color flood-opacity font-family font-size font-weight font-style letter-spacing word-spacing text-anchor text-decoration dominant-baseline alignment-baseline baseline-shift paint-order vector-effect shape-rendering text-rendering marker-start marker-mid marker-end display visibility overflow enable-background').split(' '));
const NS={xmlns:'http://www.w3.org/2000/svg','xmlns:xlink':'http://www.w3.org/1999/xlink'};
export function svgProblem(source){
  let s=source.replace(/^\uFEFF/,'').replace(/^\s*<\?xml\s[^<>?]*\?>/,'').replace(/<!--[\s\S]*?-->/g,'');
  if(/<!|<\?/.test(s))return 'declarations, CDATA and processing instructions are not allowed in SVG';
  if(/&(?!(?:amp|lt|gt|quot|apos);)/.test(s))return 'character references are not allowed in SVG';
  const css=v=>/\\|@|expression|javascript:|url\(\s*(?!["']?#)/i.test(v);
  const tag=/<(\/?)([^\s/<>"'=]+)((?:\s+[^\s/<>"'=]+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>/g;let at=0,first=true,inStyle=false,m;
  while((m=tag.exec(s))){const between=s.slice(at,m.index);at=tag.lastIndex;
    if(between.includes('<')||inStyle&&css(between))return 'the SVG is not well formed, or its style loads something';
    const [,closing,name,attrs]=m;if(!SVG_TAGS.has(name))return 'element <'+name+'> is not allowed in SVG';
    if(first&&name!=='svg')return 'the file must start with <svg>';first=false;inStyle=name==='style'&&!closing&&!m[4];
    for(const a of attrs.matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)){const key=a[1],value=a[2]??a[3];
      if(!SVG_ATTRS.has(key))return 'attribute '+key+' is not allowed in SVG';
      if(NS[key]?value!==NS[key]:/(?:^|:)href$/.test(key)?!value.startsWith('#'):css(value))return 'links and outside files are not allowed in SVG'}}
  return first||s.slice(at).trim()?'the SVG is not well formed':''}
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>{const p=path.join(d,e.name);if(e.isSymbolicLink()){bad('Symbolic links are not allowed: '+p);return []}return e.isDirectory()?walk(p):[p]});
let index={topics:{},records:{}};try{index=JSON.parse(fs.readFileSync(path.join(dir,'index.json'),'utf8'))}catch(e){bad('index.json is not valid JSON: '+e.message)}
const used=new Set();
for(const [group,list] of [['topics',index.topics||{}],['records',index.records||{}],['scenes',index.scenes||{}]])for(const [id,x] of Object.entries(list)){
  const at=group+'/'+id;if(group==='topics'&&!TOPICS.includes(id))bad(at+': unknown topic');if(group==='scenes'&&!SCENE_IDS.includes(id))bad(at+': unknown scene');
  if(!new RegExp('^/images/(topics|records|scenes)/[a-z0-9][a-z0-9._-]*\\.(svg|webp|png|jpe?g)$').test(x.path||'')){bad(at+': path must be a lower-case file under /images/topics/, /images/records/ or /images/scenes/');continue}
  if(!fs.existsSync(path.join(root,'public',x.path)))bad(at+': file is missing');used.add(x.path);
  if(!(x.width>=200&&x.height>=200))bad(at+': width and height are needed');if(!x.alt_en||!x.alt_ta)bad(at+': alt_en and alt_ta are needed');
  if(group==='records'&&!/^[0-9a-f]{12}$/.test(x.rev||''))bad(at+': rev must be the request\'s content_hash');
}
for(const f of walk(dir)){const rel='/images/'+path.relative(dir,f).split(path.sep).join('/');if(rel==='/images/index.json')continue;const ext=path.extname(f).toLowerCase(),body=fs.readFileSync(f);
  if(!LIMIT[ext]){bad(rel+': file type not allowed');continue}if(body.length>LIMIT[ext])bad(rel+': larger than '+LIMIT[ext]/1000+' KB');if(!magic[ext](body))bad(rel+': content does not match its file type');if(!used.has(rel))bad(rel+': not listed in index.json');
  if(ext==='.svg'){const why=svgProblem(body.toString('utf8'));if(why)bad(rel+': '+why)}}
const base=process.argv.includes('--only-images')&&process.argv[process.argv.indexOf('--only-images')+1];
if(base){const git=(...a)=>execFileSync('git',a,{encoding:'utf8'}),changed=git('diff','--name-status','--no-renames',base+'...HEAD').trim().split('\n').filter(Boolean).map(l=>l.split('\t'));if(!changed.length)bad('No changes');
  for(const [s,f] of changed){if(!f.startsWith('public/images/'))bad('Image branches may only change public/images/: '+f);else if(s==='D')bad('Existing pictures may not be deleted: '+f)}
  // Compared with the point where the branch left main: what others added since then was not removed by this branch.
  const old=JSON.parse(git('show',git('merge-base',base,'HEAD').trim()+':public/images/index.json'));for(const g of ['topics','records','scenes'])for(const id of Object.keys(old[g]||{}))if(!index[g]?.[id])bad('Existing entry removed: '+g+'/'+id)}
if(errors.length){console.error(errors.join('\n'));process.exit(1)}console.log('Images valid: '+Object.keys(index.topics||{}).length+' topics, '+Object.keys(index.records||{}).length+' records, '+Object.keys(index.scenes||{}).length+' scenes');
