import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['--max-old-space-size=6000','scripts/awards-quality.mjs',...process.argv.slice(2),'out/awards','2026-12-26','out/samples.txt'],{stdio:'inherit'});
