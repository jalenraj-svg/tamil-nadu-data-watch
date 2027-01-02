// Misreadings that made the site report a difference the document does not have (seen 31 December 2026).
import assert from 'node:assert/strict';
import {headings} from '../scripts/headings.mjs';
import {rules} from '../scripts/check-documents.mjs';
const t=rules(),first=(text,year='2026')=>headings(text,year,t)[0];
const spaced=first('FINANCE DEPARTMENT\nG.O.(Ms).No.2 16, Dated: 12th October 2026.\nABSTRACT');
assert.equal(spaced.ref,'G.O.(Ms) No.216');assert.equal(spaced.date,'2026-10-12');
const spoilt=first('G.o.(Ms).No.145, Dated: 24th tuly 2026.\nProvident Fund for the period from 01.07.2026 to 30.09.2026');
assert.equal(spoilt.date,null,'the period in the abstract is not the order date');
assert.equal(first('G.O.(Ms).No.145, Dated: 24th July 2026.').date,'2026-07-24');
assert.equal(first('G.O.(Ms) No.289                 Dated:01.10.2024','2024').date,'2024-10-01');
assert.equal(first('அரசாணை (நிலை) எண்.213 நாள் 19.09.2025','2025').date,'2025-09-19');
console.log('Heading checks passed');
{ // No leftover of a merge in any file that is published or read by people.
  const fs=(await import('node:fs')).default,left=['src/style.css','src/style-search.css','src/index.html','src/shared.js','public/app.js','public/style.css','worker/index.js','PROGRESS.md','HANDOVER.md','COLLABORATION.md'].filter(f=>/^(?:<{7}|>{7}) /m.test(fs.readFileSync(f,'utf8')));
  if(left.length)throw Error('Merge marks left in '+left.join(', '));
}
