# Tamil Nadu Data Watch

Independent, politically neutral, bilingual public-records explorer. Public beta. No paid services, credentials or automatic social publishing are configured.

## Run and build
Node.js 20+; dependency-free. Run `node tests/data-quality.mjs`, `node scripts/assemble.mjs`, `bash scripts/build.sh` and `node scripts/validate-artifact.mjs`. Worker entry: `worker/index.js`. Bind a D1 database as DB and apply SQL migrations in `drizzle/`. Configure your own deployment metadata; the public export provides a hosting example only. No production database export is required.

## Data and limits
- Government order index: https://www.tamilnadudata.org/government/government-orders/ (credited; original government PDFs). Coverage: 10 May 2026 onwards. On 28 Dec 2026 469 index rows were observed: 461 G.O. references and eight government letters. The old regex excluded the eight letters. Date is listed date, not necessarily signature date.
- Official extraordinary Gazette (2026): https://stationeryprinting.tn.gov.in/extra_ordinary_lists.php?id=MjAyNg%3D%3D — 530 displayed rows as audited on 28 Dec 2026, issue 538 visible. Ordinary issue index: https://stationeryprinting.tn.gov.in/Gazette_Publications_2008.php?id=MjAyNg%3D%3D — 51 issues. An issue or citation is not necessarily a single government order; separate sections of an ordinary issue are not individually imported. The collector checks independent baseline row counts and marks under-counts partial.
- Additional earlier records: 172 dated G.O. references from the official Gazette (22 Dec 2025–8 May 2026), plus the Rural Development scheme-specific list when available. This is not statewide history. Cross-government comparisons remain disabled pending audited historical completeness.
- Public tender API: Reclaim Chennai / https://api.reclaimchennai.city/docs/. Awards are sorted by tender closing date because the API has no award-date sort; the page says so. Explicit awarded_at only, unknown otherwise; award header and single explicitly Accepted-AOC amount are used, never quoted or estimated amount. Award data is archive-sourced and should be checked against AOC. Up to ten detail checks per award page, cached upstream. Published_at source inconsistencies are flagged.
- Source snapshots persisted in D1; partial syncs preserve existing data rather than discarding it. Midnight IST refresh uses the authenticated Site tool. Public status gives expected, parsed and cached counts.
- Corrections: private submission queue (no account, no personal information requested), publicly reviewed corrections log in src/index.html. A maintainer must review submissions and update the public log. Do not export submissions or the live database.
- Tamil interface labels, original source text for imports without verified translations. Browser-generated PNGs, manual sharing. Automatic social posting remains OFF.
- The first snapshots (28 Dec 2026) are in data/archive/. Current records live in the database; see the first section of HANDOVER.md.
- Saved copies: the nightly refresh stores the 100 awards with the latest closing dates among tenders published in the last 210 days (a three-hourly run retries failures and fills in winners), and successful tender searches are kept in D1 (newest 300). They are used when the shared archive is slow or down, always with the time they were saved.
