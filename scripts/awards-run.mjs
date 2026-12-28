import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['--max-old-space-size=6000','scripts/awards-explore.mjs',...process.argv.slice(2),'out/explore.json'],{stdio:'inherit'});
