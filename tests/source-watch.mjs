// The daily comparison with independent lists: same file in another spelling is the same, only official links are taken, nothing goes into the records.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileKey,csv,tndRows,compare,leftOut,carried} from '../scripts/source-watch.mjs';
assert.equal(fileKey('https://www.cms.tn.gov.in/document/GO/GO%204D%20NO%2045.pdf'),fileKey('http://cms.tn.gov.in/document/GO/GO 4D NO 45.pdf'));assert.equal(fileKey('https://a.tn.gov.in/gazette\\2022\\31_I.pdf'),fileKey('https://a.tn.gov.in/gazette/2022/31_I.pdf'));
assert.notEqual(fileKey('https://a.tn.gov.in/x/26.pdf'),fileKey('https://a.tn.gov.in/y/26.pdf'));assert.equal(fileKey('https://a.tn.gov.in/100%.pdf'),'a.tn.gov.in/100%.pdf');
const row=(link,extra='')=>'<tr data-q="x"><td><a href="https://other.example/1">G.O.(Ms) No.1</a></td><td>Finance &amp; Planning</td><td>Text</td><td>1 June 2026</td><td><a href="'+link+'">PDF</a></td>'+extra+'</tr>';
assert.deepEqual(tndRows('<table>'+row('https://cms.tn.gov.in/a.pdf')+row('https://evil.example/a.pdf')+row('http://cms.tn.gov.in/b.pdf')+row('https://cms.tn.gov.in.evil.example/a.pdf')+'</table>'),[{ref:'G.O.(Ms) No.1',dept:'Finance & Planning',said:'1 June 2026',link:'https://cms.tn.gov.in/a.pdf'}]);
assert.deepEqual(csv('A,B\r\n1,"x, ""y""\nz"\r\nbroken\r\n2,\r\n'),[{A:'1',B:'x, "y"\nz'},{A:'2',B:''}]);
const r=compare([{k:1},{k:1},{k:2}],[2],x=>x.k);assert.deepEqual(r,{listed:3,matched:1,repeated:1,missing:[{k:1}]});
assert.ok(leftOut('1. Part I')&&leftOut('9. Part VI—Section 4')&&!leftOut('2. Part II-Section 1')&&!leftOut('7. Part VI-Section 3a'));
const src=fs.readFileSync('scripts/source-watch.mjs','utf8');assert.ok(!/inbox|process\.env|public\//.test(src),'only a review list');
if(fs.existsSync('data/source-watch.json'))assert.ok(!/@|\+91/.test(fs.readFileSync('data/source-watch.json','utf8')));
// Two days that the official list has wrong: the printed issue decides, the id stays.
import vm from 'node:vm';import {server,shared} from '../scripts/assemble.mjs';
const c=vm.createContext({URL,URLSearchParams,TextEncoder,btoa,atob,console});vm.runInContext('const PAGE="";'+shared()+server().replace(/export default/,'globalThis.w=')+';globalThis.t={parseExtra}',c);
const cell=(text,link)=>({text,links:link?[link]:[]}),entry=(no,day,file)=>[cell(no),cell(day),cell('Part VI--Section 1','https://stationeryprinting.tn.gov.in/extraordinary/'+file),cell(''),cell('Acquisition of Lands'),cell('X'),cell('N')];
const e=c.t.parseExtra([entry('187','29-03-2021','2022/187_Ex_VI_1.pdf'),entry('187','31-03-2021','2021/187_Ex_VI_1.pdf')]).records;
assert.deepEqual([e[0].date,e[0].id,e[0].source],['2022-03-29','gazette-extra-2021-03-29-187-PartVI--Section1-1','https://stationeryprinting.tn.gov.in/extraordinary/2022/187_VI_1.pdf']);assert.ok(e[1].date==='2021-03-31'&&e[1].source.endsWith('/2021/187_Ex_VI_1.pdf'));
console.log('Source watch checks passed');
assert.deepEqual(carried({'Extraordinary Gazette, 2026':[1],'Ordinary Gazette issues, 2025':[2],'Tamil Nadu Data':[3]},{'Tamil Nadu Data':[]},'2027'),{'Extraordinary Gazette, 2026':[1]},'last year is kept over the new year');
