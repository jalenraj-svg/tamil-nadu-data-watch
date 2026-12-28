# Hosting on Cloudflare

`wrangler.jsonc` runs the same Worker without ChatGPT Sites: a D1 database (`DB`) and a daily refresh at 00:00 IST.

1. `npx wrangler login`
2. `npx wrangler d1 create tamil-nadu-data-watch`, then put the printed ID in `wrangler.jsonc` as `database_id`.
3. `npx wrangler d1 migrations apply DB --remote`
4. `node scripts/assemble.mjs && npx wrangler deploy`
5. Open the site, use **Check sources now**, and compare the counts in `/api/status` with the official lists.

Local run: `npx wrangler d1 migrations apply DB --local`, then `npx wrangler dev --local --test-scheduled`.

## Notes
- `DISABLE_MCP=1` turns off `/mcp`. Its caller header is trustworthy only inside ChatGPT Sites. Do not remove this setting.
- The Workers Free plan allows 10 ms of CPU time per run. The refresh parses large pages and may exceed that, so check the first scheduled run before relying on the Free plan.
- Correction requests in the ChatGPT-hosted database are private and are not moved by these steps.
- Keep the original site running until counts, search and one midnight refresh are verified here.
