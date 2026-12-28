// The whole renewal on the real file from the runner's cache: nothing is asked from the archive.
import fs from 'node:fs';import {Readable} from 'node:stream';import {refresh} from './refresh-tenders.mjs';
const ask=async u=>u.endsWith('.gz')?{ok:true,body:fs.createReadStream('bulk/tenders.csv.gz')}:{ok:true,json:async()=>JSON.parse(fs.readFileSync('bulk/manifest.json','utf8'))};
console.log(await refresh('run/cached',ask));for(const f of ['summary.json','organisations.json'])console.log(f,fs.readFileSync('run/cached/'+f,'utf8')===fs.readFileSync('run/live/public/data/tenders/'+f,'utf8')?'identical':'DIFFERENT');fs.rmSync('run/cached',{recursive:true});
