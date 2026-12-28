// How complete and consistent the award data of the tender archive is. Reads its two bulk files (tenders.csv.gz, bids.csv.gz), never the
// website or the database: node scripts/awards-quality.mjs <tenders.csv.gz> <bids.csv.gz> <explore.json>
import fs from 'node:fs';
import zlib from 'node:zlib';
// Rows of a CSV file, with quoted commas and line breaks.
export async function* rows(stream){
  let head=null,row=[],cell='',quoted=false,maybe=false;stream.setEncoding('utf8');
  const end=()=>{row.push(cell);cell='';const r=row;row=[];if(!head){head=r;return null}return Object.fromEntries(head.map((h,i)=>[h,r[i]??'']))};
  for await(const s of stream){for(let i=0;i<s.length;i++){const c=s[i];
    if(quoted){if(c!=='"'){let j=s.indexOf('"',i);if(j<0)j=s.length;cell+=s.slice(i,j);i=j-1;continue}quoted=false;maybe=true;continue}
    if(c==='"'){if(maybe)cell+='"';quoted=true;maybe=false;continue}maybe=false;
    if(c===','){row.push(cell);cell='';continue}
    if(c==='\n'){const r=end();if(r)yield r;continue}
    if(c!=='\r')cell+=c}}
  if(cell||row.length){const r=end();if(r)yield r}}
export const file=f=>fs.createReadStream(f).pipe(zlib.createGunzip());
