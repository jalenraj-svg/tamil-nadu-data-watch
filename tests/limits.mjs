// Cost guards: searches are counted for each address, ordinary reading is not, and a long Tamil search does not use LIKE.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const main=fs.readFileSync('src/server/main.js','utf8'),pages=fs.readFileSync('src/server/pages.js','utf8'),config=fs.readFileSync('wrangler.jsonc','utf8');
assert.match(main,/env\.SEARCH_LIMIT&&/);assert.match(config,/"SEARCH_LIMIT"/);assert.match(config,/"cpu_ms": 10000/);
assert.match(pages,/instr\(lower\(title\),lower\(\?/);assert.ok(!/title LIKE/.test(pages));
console.log('Cost guard checks passed');
