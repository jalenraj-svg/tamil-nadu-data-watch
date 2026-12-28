// Runs every check in this folder, one after another. Add a new file here and it runs by itself.
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const dir=new URL('.',import.meta.url),files=fs.readdirSync(dir).filter(f=>f.endsWith('.mjs')&&f!=='run.mjs').sort();let failed=0;
for(const f of ['tests/'+files.join(' tests/'),'scripts/validate-images.mjs'].join(' ').split(' '))if(spawnSync(process.execPath,['--no-warnings',f],{stdio:'inherit'}).status){failed++;console.error('FAILED: '+f)}
if(failed){console.error(failed+' of the checks failed');process.exit(1)}
