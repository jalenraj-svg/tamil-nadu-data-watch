// Shared rules that every branch must keep, whoever wrote it. See COLLABORATION.md.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {server} from '../scripts/assemble.mjs';
const read=f=>fs.readFileSync(f,'utf8'),files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard'],{encoding:'utf8'}).trim().split('\n').filter(f=>fs.existsSync(f));
// Branch names: owner/short-name. main is changed only through pull requests (and by the two existing workflows).
const branch=process.env.GITHUB_HEAD_REF;if(branch)assert.match(branch,/^[A-Za-z0-9_-]+\/[A-Za-z0-9._/-]+$/,'Name the branch owner/short-name, for example claude/faster-search');
// No secrets, databases or private exports.
const banned=files.filter(f=>/\.(sqlite3?|db|pem|key|p12)$|(^|\/)\.(env|dev\.vars)(\.|$)|corrections?[-_]?(export|dump|submissions).*\.(json|csv|sql)$/i.test(f)&&!f.startsWith('drizzle/'));assert.deepEqual(banned,[],'These files must not be in a public repository');
const secret=/gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|(?<![A-Za-z0-9])sk-(?:ant-|proj-)?[A-Za-z0-9_-]{30,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY|(?:api[_-]?token|secret|password)["']?\s*[:=]\s*["'][A-Za-z0-9_\-]{24,}["']/i;
// A key starts a word: "task-force-..." in a web address is not one.
assert.ok(secret.test('key=sk-ant-'+'a'.repeat(40))&&secret.test('"sk-'+'b'.repeat(40)+'"')&&!secret.test('https://x.in/district-ta'+'sk-forces-and-bonded-labour-monitoring-committee-meeting'));
for(const f of files)if(/\.(m?js|jsonc?|ya?ml|md|sql|sh|html|css|txt|toml)$/.test(f)&&f!=='tests/guard.mjs')assert.ok(!secret.test(read(f)),'Looks like a credential: '+f);
// Migrations are numbered once and only add.
const sql=files.filter(f=>/^drizzle\/.*\.sql$/.test(f)).sort(),numbers=sql.map(f=>f.slice(8,12));assert.equal(new Set(numbers).size,numbers.length,'Two migrations share a number: rename the newer one');
for(const f of sql)assert.ok(!/\b(DROP\s+(TABLE|COLUMN|INDEX)|DELETE\s+FROM|TRUNCATE)\b/i.test(read(f)),f+' removes data or structure');
// Historical records are never deleted, and duplicates stay blocked by the database itself.
const code=server();assert.ok(!/DELETE\s+FROM\s+(records|record_sources|revisions|aliases|correction_submissions)\b/i.test(code),'Records and reports are never deleted');
assert.ok(sql.some(f=>/CREATE UNIQUE INDEX[^;]*records_ukey/i.test(read(f))));
// The text of a private report is read in one place only: the nightly copy to the private backup.
const reads=[...code.matchAll(/SELECT[^'"`]*\bdescription\b[^'"`]*FROM\s+correction_submissions/gi)];assert.equal(reads.length,1,'Only backupCorrections may read the text of reports');
// Free plan and one deployment.
const config=read('wrangler.jsonc');assert.ok((config.match(/"crons":\s*\[([^\]]*)\]/)[1].match(/"/g).length/2)<=5,'The free plan allows five schedules');assert.match(config,/"preview_urls":\s*false/);
console.log('Collaboration rules checked: '+files.length+' files');
