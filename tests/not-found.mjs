import assert from 'node:assert/strict';
import worker from '../worker/index.js';

const request=(path,method='GET')=>worker.fetch(new Request('https://site.test'+path,{method}),{});
const missing=await request('/no-such-page?view=coverage');
assert.equal(missing.status,404);
assert.match(missing.headers.get('content-type'),/text\/html/);
const html=await missing.text();
assert.match(html,/Page not found/);
assert.match(html,/lang="ta">பக்கம் கிடைக்கவில்லை/);
assert.match(html,/href="\/"/);
const head=await request('/missing','HEAD');
assert.equal(head.status,404);
assert.equal(await head.text(),'');
const api=await request('/api/missing');
assert.equal(api.status,404);
assert.equal((await api.json()).error,'Not found');
for(const path of ['/','/?view=coverage','/district','/district/madurai'])
  assert.equal((await request(path)).status,200,path);
assert.equal((await request('/?record=example')).status,302);
console.log('Bilingual 404 and valid routes passed');
