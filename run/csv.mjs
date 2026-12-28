// Streams a gzipped CSV as objects, quotes and line breaks inside fields included. Nothing is installed.
import fs from 'node:fs';import zlib from 'node:zlib';
export async function* csv(file){let row=[],cell='',quoted=false,after=false,head=null;
  for await(const text of fs.createReadStream(file).pipe(zlib.createGunzip()).setEncoding('utf8')){let from=0;
    for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);
      if(quoted){if(c===34){cell+=text.slice(from,i);quoted=false;after=true;from=i+1}continue}
      if(c===34){if(after)cell+='"';else cell+=text.slice(from,i);quoted=true;after=false;from=i+1;continue}
      if(c===44||c===10){cell+=text.slice(from,i);after=false;from=i+1;row.push(cell);cell='';if(c===10){row[row.length-1]=row.at(-1).replace(/\r$/,'');if(!head)head=row;else if(row.length===head.length)yield Object.fromEntries(head.map((h,k)=>[h,row[k]]));else yield {bad:row.length};row=[]}}
      else after=false}
    cell+=text.slice(from)}
  if(cell||row.length){row.push(cell);yield row.length===head.length?Object.fromEntries(head.map((h,k)=>[h,row[k]])):{bad:row.length}}}
