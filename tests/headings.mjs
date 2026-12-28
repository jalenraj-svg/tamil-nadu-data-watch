// Numbers and dates as headings print them, and as text recognition garbles them.
import assert from 'node:assert/strict';
import {datesIn,headings} from '../scripts/headings.mjs';
import {rules} from '../scripts/check-documents.mjs';
const t=rules(),one=(s,y='2026')=>{const h=headings(s,y,t);return h.map(x=>x.key+' '+x.date).join()},dates=s=>datesIn(s).map(x=>x.v).join();
for(const [s,want] of [['14.12.2026','2026-12-14'],['14/12/2026 and 5-1-2025','2026-12-14,2025-01-05'],['14.\n12.2026','2026-12-14'],['Dated\n14.12.\n2026','2026-12-14'],['l4.12.2O26','2026-12-14'],['12.1O.2026','2026-10-12'],['31.02.2026',''],['December 22, 2026','2026-12-22'],['22nd December 2026','2026-12-22'],['the 22nd day of\nDecember 2026','2026-12-22'],['5 Sept. 2025','2025-09-05'],['Dt.23-Jan-2023',''],['23 ஜனவரி 2023','2023-01-23'],['நாள்: 23.01.2023','2023-01-23'],['ll.OO.2026',''],['No.7574.12.2026/H3',''],['1.2.3.2026','']])assert.equal(dates(s),want,s);
for(const [s,want] of [['G.O.(Ms) No.656 Dated: 14.12.2026','ms-656-2026 2026-12-14'],['G.0.(D) No.656\nDated:\n14.12.2026','d-656-2026 2026-12-14'],['G.O0.(Ms)No.182, Finance Department, dated 12.10.2026','ms-182-2026 2026-10-12'],['6.O.(Ms).No.45 dated 01.02.2026','ms-45-2026 2026-02-01'],['G.O.(Ms.).N0.4l5 Dt.01.02.2026','ms-415-2026 2026-02-01'],['G.O.Ms.No,12','ms-12-2026 null'],['  * G.O. (Rt) No : 77','rt-77-2026 null'],['G.O (4D) No. 40','4d-40-2026 null'],['G.O. No. 9, dated 01.02.2026','x-9-2026 2026-02-01'],
  ['அரசாணை (நிலை) எண்.10   நாள் 23.01.2026','ms-10-2026 2026-01-23'],['அரசாணை(நி)எண். 105\nநாள்: 12.05.2026','ms-105-2026 2026-05-12'],['அரசாணை (2டி) எண் : 7','2d-7-2026 null'],
  ['HEALTH AND FAMILY WELFARE (EAPI-1) DEPARTMENT,\n\nG.0.(3D) No.07 Dated: 24.07.2026','3d-7-2026 2026-07-24'],['G.O. (Ms). 1௦.27. Dated 24.06.2026','ms-27-2026 2026-06-24'],['G.0.(4D) ௩௦.30 Dated 27.11.2026','4d-30-2026 2026-11-27'],['6.0. (145).110.34 Dated: 26.02.2026','x-34-2026 2026-02-26'],['அரசாணை(௫லை) எண். 36 ் நாள்: 13.02.2026','ms-36-2026 2026-02-13'],['அரசாணை(௫ிலை) எண்.7 நாள்: 12.01.2026','ms-7-2026 2026-01-12'],
  // Not a heading: an order cited in a line, or at the beginning of a line that goes on with a sentence.
  ['as ordered in G.O.(Ms) No.99, dated 01.01.2020',''],['permission was given in\nG.O.(Ms) No.99, dated 01.01.2020',''],['G.O.(Ms) No. OO',''],['as said by the Finance Department,\nG.O.(Ms) No.99, dated 01.01.2020',''],['G.O.(Ms) 110.34',''],['Go to No. 5','']])assert.equal(one(s),want,s);
// The date below "Read" belongs to another paper.
assert.equal(one('G.O.(Ms) No.5\nRead:\n1. Letter dated 01.01.2020'),'ms-5-2026 null');
console.log('Heading checks passed');
