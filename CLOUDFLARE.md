# Hosting on Cloudflare

`wrangler.jsonc` runs the same Worker without ChatGPT Sites: a D1 database (`DB`) and a daily refresh at 00:00 IST.

Address: https://tamil-nadu-data-watch.tndatawatch.workers.dev

The D1 database exists and its tables are created. Cloudflare Workers Builds is linked to this repository, so a merge to `main` deploys the site.

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- `worker/index.js` is committed. After changing `src/`, run `node scripts/assemble.mjs` before committing.
- New migrations need `npx wrangler d1 migrations apply DB --remote`; the default build token cannot change D1.

Local run: `npx wrangler d1 migrations apply DB --local`, then `npx wrangler dev --local --test-scheduled`.

## Notes
- `DISABLE_MCP=1` turns off `/mcp`. Its caller header is trustworthy only inside ChatGPT Sites. Do not remove this setting.
- The Workers Free plan allows 10 ms of CPU time per run. The refresh therefore runs as separate jobs (orders 00:00, Gazette 00:04, other sources 00:08 IST), and the long lists are stored ready to serve. Check Workers metrics if records stop loading.
- Correction requests in the ChatGPT-hosted database are private and are not moved by these steps.
- Keep the original site running until counts, search and one midnight refresh are verified here.

Branch builds always show as failed in Cloudflare: previews are off because they would share the live database. Only the build of `main` matters; pull requests are tested by the *Checks* workflow.
