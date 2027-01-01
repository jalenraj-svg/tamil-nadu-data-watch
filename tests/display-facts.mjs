import assert from 'node:assert/strict';
import fs from 'node:fs';
const ui=fs.readFileSync('src/ui/base.js','utf8'),pictures=fs.readFileSync('src/ui/pictures.js','utf8');
// A file number is not a year.
const year=/\b(?:19|20)\d\d(–\d\d)?\b/;
assert.ok(ui.includes(year.source),'the year rule is the one tested');
assert.equal('Circular Roc.No.DMA/3986/2026-RB2'.match(year)[0],'2026');
assert.equal('Policy Note 2025–26'.match(year)[0],'2025–26');
assert.equal('No. 13986'.match(year),null);
assert.match(ui,/costOnly\(r\)\?tr\('No sanction located; the PDF states a cost/);
assert.match(pictures,/c\.width=1080;c\.height=1350;/,'every downloaded picture has the advertised size');
console.log('Display fact checks passed');
