# Hosting on Cloudflare

`wrangler.jsonc` runs the same Worker without ChatGPT Sites: a D1 database (`DB`), a private backup database (`BACKUP`) and three schedules (every minute, 00:04 IST, every three hours).

Address: https://tamil-nadu-data-watch.tndatawatch.workers.dev

The D1 database exists and its tables are created. Cloudflare Workers Builds is linked to this repository, so a merge to `main` deploys the site.

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- `worker/index.js` is committed. After changing `src/`, run `node scripts/assemble.mjs` before committing.
- New migrations need `npx wrangler d1 migrations apply DB --remote`; the default build token cannot change D1.

Local run without Cloudflare: `npm run dev`.

## Notes
- `BACKUP` is a second private D1 database that holds a copy of correction reports. Never bind it to a public route.
- The Workers Free plan allows about 10 ms of processor time per run, so long lists are stored ready to serve. Check Workers metrics if records stop loading.
- Correction requests in the ChatGPT-hosted database are private and are not moved by these steps.
- Keep the original site running until counts, search and one midnight refresh are verified here.

Only `main` is built (Settings, Build, Branch control: preview builds are off since 28 December 2026). A preview would need its own database; until then it failed on every branch with "missing a `previews` block". Pull requests are tested by the *Checks* workflow.
