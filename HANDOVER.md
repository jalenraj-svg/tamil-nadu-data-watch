# Current architecture (28 December 2026)

Read this section first; the notes below it are history and describe code that no longer exists.

- `src/server/` – the Worker, in small files by subject; `src/ui/` – the interface; `src/shared.js` – rules used by both: government terms, topics, priority points, revision hash, infographic. `npm run assemble` joins them (order in `scripts/assemble.mjs`) into `worker/index.js`, `public/app.js` and `public/style.css`; commit the results.
- Hosting: Cloudflare Worker, D1 and static assets, free plan. Merging to `main` deploys. The Worker runs near Mumbai (`placement`).
- **Queue** (`jobs` table): every minute a few due jobs run. Kinds: `go` (a department and year), `extraordinary` and `ordinary` (a Gazette year), `tcount`, `watch` (100 open tenders), `site` (Pollution Control Board, Technical Education, Municipal Administration, Acts; weekly), `plan` and `docs` (policy notes, budgets, charters), `notes` (reviewed wording), `links` (20 random links a night), `dedupe`, `recheck` (applies better amount and number reading to stored records), `outcome` (cancelled and awarded tenders among those watched). A job stores a content hash, so unchanged pages cost no writes. Failures retry later with growing gaps. Backfill pauses at 85,000 row writes a day and at 420 MB.
- **No duplicates**: before writing, rows are compared with what is stored: official file name (`id`), then department + series and number + year + date (`ukey`, a unique index) with a subject check. An identical row is skipped. The same order from a second source becomes a row in `record_sources`, and its old address goes to `aliases`. Older duplicates point to the main record through `same_as` and stay in the table. Similar titles alone never merge records.
- **Sources and verification**: `registry.js` is the only list of sources (official or third-party, trust, terms). `verify.js` gives each record one status. `listed`: copied from the official list, document not compared. `official`: number, date, amount and subject were found in the document itself. Also `pending` (third party), `partial`, `conflict`, `unavailable`. Third-party facts never replace official ones; differences are kept beside the record. `verify_queue` holds what to check, claimed row by row, so never check the same records outside it. It confirms that the official link opens, which never verifies anything. Contents are compared by `scripts/check-documents.mjs` in the Documents workflow: `/api/documents-to-check` gives the next records, results are committed to `public/checks/YYYY-MM.json`, and the `checks` job stores them in `extra.check`. A comparison counts only for the record as it was (`rev`). When a person has read another number in the original, put it in the notes as `docRef`; the stored list entry is not changed.
- **Gazette parts**: jobs `parts:YEAR` read the parts of ordinary issues from the official Gazette pages (kind `part`). Count issues and parts separately. The Internet Archive collector stays off: its terms allow scholarship and research only.
- **Backfill order**: never-read lists first, newest year first, the same for every department; three quarters of the day's writes for orders, one quarter for tenders. The allowance grows from 05:30 IST and stops at 85,000.
- **History**: a changed official field is updated and the earlier value goes to `revisions`. `daily` counts new, updated, unchanged and duplicate rows for each day.
- **Records** are inserted or corrected, never deleted. `added_at` and `changed_at` give the night's changes. `records_fts` is the search index.
- **Documents**: `.github/workflows/documents.yml` reads the PDFs of up to 15 documents a night (priority announcements, then the largest recent sanctions) into `data/documents/` (text layer first, then OCR in English and Tamil; read once per revision). Checked facts go in `public/notes/YYYY-MM.json` with their page numbers; tests compare amounts with the saved page text. The `notes` job copies them into `records.extra`.
- **Corrections** are private. Each night, and after each new report, they are copied to a second private database (`tndw-private-backup`). Only counts may leave the database.
- **Tenders** are not copied. About 7.6 lakh stay in the Reclaim Chennai archive and are searched through its API; only yearly counts, open tenders (`tender_watch`), recent awards and the last 300 searches are kept. Front-page searches are prepared every three hours.
- **Saved pages** (`source_cache`): `home`, `coverage`, `priority`, `health`, `links`, `checkpoint:YYYY-MM-DD` (counts at the start of each day), `writes` (today's row writes), `awards_recent`, `tenders`, `search:*`.
- **Scale**: orders and Gazette use about 5–6 row writes and roughly 1 KB each. Lists page by position, counts are capped and pictures are drawn on request, so page cost does not grow with the database. Around 3–4 lakh stored records fit one free database; beyond that, split by year into another D1 database (the free plan allows ten) and search both.
- **Government labels** come only from `TERMS` in `src/shared.js` (sources in `data/administrations.md`). When a government changes, add one line there.
- Migrations are applied through the Cloudflare API and recorded in `d1_migrations`; add, never drop.
- **Sources that could not be used**: Land Administration (faulty certificate), Medical Recruitment Board and Tamil Nadu Archives (page not found), Rural Development (blocks automation; not bypassed).
- Nightly work and the image handover: `automation/README.md`. Original v6 seed files: `data/archive/`.

# Tamil Nadu Data Watch — v6 maintainer handover

**Freeze date:** 28 December 2026 (IST). This repository exports the deployed v6 application source and public data for Claude (or another maintainer). It is not a migration of the live hosting environment. The original Site stays published and its existing daily refresh stays enabled. Do not assume a GitHub commit automatically deploys to that Site.

- Live Site: https://tamil-nadu-data-watch.insightfulemery2.chatgpt.site
- Deployed source revision in the original Site repository: `a4a1889005006ea570a54b255d32c89fe6ceb74a` (v6).
- GitHub repository: https://github.com/jalenraj-svg/tamil-nadu-data-watch
- Follow `AGENTS.md` and `CLAUDE.md`: evidence-first, politically neutral, bilingual, public access, conservative provenance. Automatic social publishing and cross-government comparisons stay off.

## 1. Install, run, build, test

Requirements: Node.js 20 or later, npm, a POSIX shell (Bash), Git. No runtime npm dependencies or API keys. The added `package-lock.json` locks the dependency-free package; do not introduce paid services by default.

From a fresh clone:

```bash
git clone https://github.com/jalenraj-svg/tamil-nadu-data-watch.git
cd tamil-nadu-data-watch
npm ci --ignore-scripts --no-audit --no-fund
cp .openai/hosting.example.json .openai/hosting.json
node tests/data-quality.mjs
node scripts/assemble.mjs
npm run build
npm run validate
```

The ignored hosting manifest contains a placeholder project ID. It is enough for artifact validation, **not valid for deployment**. A legitimate Site project ID must be supplied by the owner through the existing Sites workflow; do not overwrite the existing Site identity with the placeholder. The build runs without accessing a live database or source. `scripts/assemble.mjs` concatenates the source, HTML, CSS, browser JS, seed and backfill into `worker/index.js`. The built Worker is `dist/server/index.js`; the build also copies the manifest and SQL migrations. The generated Worker is committed to preserve the exact v6 release; regenerate it following any source change. `npm run build` does not itself reassemble.

### Offline run / smoke test

The Worker implements the standard Fetch API. It is not a conventional Express server, and there is no bundled local HTTP server or `npm start`. The following runs real read-only handlers directly with Node, with no credentials or live DB (the missing local DB uses fallback records). Do not call write endpoints with an empty environment.

```bash
node --input-type=module <<'NODE'
import assert from 'node:assert/strict';
import worker from './dist/server/index.js';
const get = async path => {
  const response = await worker.fetch(new Request('https://local.test'+path), {}, {});
  assert.equal(response.status, 200);
  return response;
};
assert.match(await (await get('/')).text(), /Tamil Nadu Data Watch/);
const gaz = await (await get('/api/gazette')).json();
assert.equal(gaz.records.length, 581);
const go = await (await get('/api/gos')).json();
assert.equal(go.historical.length, 172);
assert.equal(go.comparisonsEnabled, false);
const status = await (await get('/api/status')).json();
assert.equal(status.automaticSocialPublishing, false);
console.log('Offline Worker smoke test passed (no live DB)');
NODE
```

For a full interactive local run, use a Cloudflare Workers-compatible development runtime (such as Wrangler) and a **new local D1** database bound to `DB`. Apply the two SQL migrations in order and serve the assembled Worker. The hosted setup is documented below. No Wrangler CLI, account, local D1 runtime, or deployment credentials are bundled or tested by this handover. The exported current-index JSON is for audit/import by the next maintainer; v6 does not automatically load it into a clean D1. A new database starts with source-code fallback data until refresh succeeds. Do not use production D1 for local development.

## 2. Source files, data sources, and known failures

All collection and normalization functions reside in **`src/server.js`**. `src/app.js` is the bilingual front end, `src/index.html` contains page markup and the public corrections log, `src/style.css` styles it, and `worker/index.js` is the assembled output. There is no separate scraper executable or Python service.

| Data source | Collector / path | Scope and known failures |
|---|---|---|
| [Tamil Nadu Data government-order index](https://www.tamilnadudata.org/government/government-orders/) and linked official [Tamil Nadu government PDFs](https://www.tn.gov.in/rti/govt_orders.htm) | `collectGO` → `rowsFrom` → `parseRows` → `parseGO`; cache `gos`, public `GET /api/gos` | Index coverage **10 May 2026 onwards**, not all statewide G.O.s. 469 observed and parsed (461 G.O.s + 8 letters); old filter dropped letters. Listed date is not independently verified signature date. PDFs are linked, not all read. |
| [Official extraordinary Gazette, 2026](https://stationeryprinting.tn.gov.in/extra_ordinary_lists.php?id=MjAyNg%3D%3D) | `collectGazette` → `parseExtra`; cache `gazette`, `GET /api/gazette` | 530 rows from independently inspected rendered index. Hosted collector received/parsed only one row on 28 Dec 2026; **Root cause found (v7):** the page omits most `</tr>` tags, so the old pattern read one giant row. Fixed, and later years are now collected; confirm hosted counts after deployment. Baseline and duplicate-ID checks keep status Partial; preserved backfill supplies public rows. Issue number 538 is not record count. |
| [Official ordinary Gazette, 2026](https://stationeryprinting.tn.gov.in/Gazette_Publications_2008.php?id=MjAyNg%3D%3D) | `collectGazette` → `parseOrdinary`; same cache/API | 51 issue-level records captured from official list. Hosted collector received/parsed one. Sections inside an issue are not independently imported. |
| [Rural Development and Panchayat Raj scheme-specific G.O. index](https://www.tnrd.tn.gov.in/rdweb_newsite/project/reports/Public/ListOfGO.php?scheme_code=Mg%3D%3D&scheme_type=NA%3D%3D) | `collectHistorical`; cache `historical`; `GET /api/gos` historical field | Hosted request returned HTTP 403. No attempt to bypass. 172 earlier dated Gazette references (22 Dec 2025–8 May 2026) are preserved from the independent snapshot; not comprehensive statewide history. |
| [Reclaim Chennai public tender archive API](https://api.reclaimchennai.city/docs/) / `https://api.reclaim.city/tenders/v1`; official portal [Tamil Nadu eProcurement](https://tntenders.gov.in/) | `tenderList`, `safeTenderParams`, `awardInfo`, `fallbackTenders`; `GET /api/tenders`, `GET /api/tender/{id}` | Latest sync reported **763,539 archive records**; that is source-reported total, not a locally downloaded full archive. General awards search intermittently times out/unavailable. Exact ID uses direct detail endpoint and was live-tested; bounded detail enrichment up to 10 per award page, cached/fallback mode shown. Publish date may be inconsistent with closing date. Explicit award date only, unknown otherwise; awarded value distinct from estimated or quoted amount. **Update (v7):** broad searches took 2-9 s against a 12 s limit. Award lists now sort by closing date (about twice as fast on the main list), allow 25 s, and look up details in parallel. They are not newest-award rankings. |

Shared HTTP fetch: 12-second timeout, public-interest user agent, 300-second edge cache hint. `audit` checks source baselines; `mergeBackfill` preserves previously captured entries on Partial. Known production audit is included **verbatim from the public status API** (formatted JSON): `data/sync-status-2026-12-28.json`.

Additional caveat: the existing collectors are explicit 2026 URLs, not year-rollover logic. The next maintainer must handle later annual indexes and verify archival coverage. A missing record or amount is not zero; an estimate or sanction is not expenditure. Preserve source links and dated evidence; do not treat an index listing as proof that its PDF was read.

## 3. How midnight refresh works and where it runs

The existing **ChatGPT Sites-linked automation** named **Refresh Tamil Nadu Data Watch** is enabled daily at **00:00 Asia/Kolkata (IST)** (verified against Site schedule metadata on 28 Dec 2026). It runs in ChatGPT's unattended automation service, not in a browser tab, GitHub Actions, a local computer or a Worker cron trigger. It invokes the deployed Site MCP tool `refresh_public_records` and then `data_status` to verify persistence. It is linked to the original Site, not this GitHub repo. This handover does not create, pause, replace or change it.

The Worker handles MCP JSON-RPC via `POST /mcp`; calls require the Sites authenticated caller header `oai-authenticated-user-id`. Do not treat that header as a portable independent authentication mechanism or manually fabricate it. `refresh(env)` executes the four collectors, writes cache entries `gos`, `gazette`, `historical`, `tenders` and the persisted `last_attempt` report. That report is read by `data_status` and `GET /api/status`; the automated refresh throttles repetitions of the same collector version within 30 minutes. Partial results retain and merge previous records or supplied backfill; they do not claim success. The site also exposes `POST /api/refresh` with the same throttle; if ported, audit its access/rate limits, authentication and concurrency before release.

**Operator check:** open the site's data-status page or public `/api/status`; compare each source's observed/expected/parsed/cached counts. Verify results rather than merely the task's scheduled state. Do not auto-post to social media. There is no social-account token, automatic publishing task or active integration in v6.

## 4. Hosting dependencies and what does not transfer with GitHub

| Component | Current deployment | Portable equivalent / required action |
|---|---|---|
| Application hosting | ChatGPT Sites provisions and serves a Cloudflare Worker ES module. Public URL and Site project identity are managed by Sites. | A Worker-compatible runtime with Web Fetch/crypto APIs and deployment configuration. Use the original Site workflow only with owner's approval. |
| Database | Site-provisioned **D1**, binding `env.DB`; `drizzle/0000_cache.sql` creates `source_cache(name, body, updated_at)`; `drizzle/0001_corrections.sql` creates `correction_submissions`. | New D1 DB with binding `DB` and migrations applied. Source cache is JSON text per named snapshot. Rehydrate public data using collectors or a reviewed import. No production DB dump. |
| Storage | D1 stores fetched public snapshots and private correction requests. Bundled JSON and generated Worker are source; infographics are produced in browser. No R2 binding (`r2: null`), object bucket, private PDF collection, AI-image/AI-summary service or file-storage service. | Nothing external to migrate for static/bundled UI; provision separate persistent DB and plan any additional file storage. |
| Scheduler | Existing enabled Sites-linked ChatGPT automation, midnight IST. | Requires separate scheduler trigger/worker authorization if moving hosts. No GitHub workflow or cron config exported. |
| Login / auth | Public pages and public read APIs require no account. Corrections form accepts private submissions without requiring an email or sign-in, with origin/length/honeypot/rate checks. MCP calls use Sites-provided authenticated caller header. | Implement and verify host-specific identity/service authentication for protected operations; do not expose correction submissions publicly. No login sessions, OAuth tokens or private identity data in repo. |
| Deployment metadata | Actual `.openai/hosting.json` has production identity and D1/MCP declarations. | Only `.openai/hosting.example.json` with placeholder ID is exported. Copy locally and supply your own authorized project configuration. Production deployment ID/credentials excluded. |

Corrections: the public corrections log is maintained in `src/index.html`. A maintainer must review the private D1 queue and publish verified corrections manually; no moderation dashboard or outbound email is configured. A clearly marked private QA test submission was sent during v6 verification and returned a pending receipt. The submission, its receipt ID, and all other private queue contents are excluded from the repository.

Do not publish, modify or redeploy the live Site merely by importing this GitHub repository. Deployment, schedule and D1 are not under GitHub's control.

## 5. Data captured manually vs. automatically

| Repository path | Contents and provenance |
|---|---|
| `src/backfill.json` | **Manual/independently captured archive:** 530 extraordinary Gazette index rows and 51 ordinary issue entries (581 total), captured from the official rendered 2026 lists, with source links and independently checked issue/date ordering. Includes 172 earlier dated G.O. references extracted from the same official Gazette archive. Index metadata, not independent examination of every PDF. |
| `data/go-index-2026-12-28.json` | **Automatically collected current-index data, manually exported for handover:** all 469 public records (461 orders, 8 letters) returned by the deployed v6 public API after automatic collector success. Includes the displayed public fields and source links, not a database dump. Six curated non-Gazette G.O. examples may enrich corresponding index records. |
| `src/seed.json` | **Curated/captured samples and fallbacks:** seven G.O./Gazette examples with provenance (including issue 538 and bilingual summaries), four tender samples. Tender 2023_PWD_404190_1 explicitly live-verified on 28 Dec 2026; its award date, accepted bidder and value are independently captured fallback fields. Other tender samples are earlier captured source metadata, not newly re-audited. |
| `data/sync-status-2026-12-28.json` | **Automatically generated audit, manually exported:** read-only public sync-status response; shows 469 synced, two live Gazette entries against 581 expected, 581 cached with backfill, 172 earlier refs and source-reported tender archive count. Snapshot timestamp is not any contract award date. |
| `tests/data-quality.mjs` | Synthetic compact regression fixtures to exercise parser/field rules, including a verified award example; not a new public record dataset. |

No live tender bulk dump is included. G.O. PDFs and Gazette PDFs are referenced by their official public URLs; full PDF contents and procurement documents are not embedded.

## 6. Eight release blockers — status and test evidence

Status is as of the v6 handover; **Done** means the requested fix was implemented and the described check passed, **Partial** means a specific gap remains, **Not done** means not implemented. This is not a declaration of whole-portal accuracy.

| # | Requirement | Status | How it was tested / what remains |
|---|---|---|---|
| 1 | Distinguish award date from scrape/update dates; unknown not ranked newest | Done | `awardInfo` regression rejects publication/update-only dates, validates actual date; `safeTenderParams` test enforces alphabetical sort. Live exact record 2023_PWD_404190_1 showed 1 Mar 2024 award, not its inconsistent 28 Dec 2026 publication field. |
| 2 | Winning bidder, awarded value, separate estimate | Done | Regression uses Accepted-AOC awarded-value field and rejects quoted amount substitution. Live detail and exact-ID list displayed S Kannan, ₹1.217 cr award (₹12,172,827) and ₹1.205 cr estimate (₹12,054,000), distinctly. General search can be unavailable and falls back to labelled partial snapshots; missing values remain explicit. |
| 3 | Repair Gazette parser, 2026 backfill, detect Partial | Partial | Parser tests cover both editions, duplicate issue numbers, and under-count. Official rendered lists verified 530 + 51; UI showed 581 entries, stored report confirmed 581 cached but just 2/581 live parsed (579 missing). Full unattended source feed still unresolved; **Partial** remains accurate. |
| 4 | Label current G.O. coverage and backfill earlier history before comparing governments | Partial | Live displayed 10 May 2026 onwards and 469 current-index records; exported archive contains 172 dated earlier G.O. references, historical department source returns 403. Comparisons disabled in UI/public API. Full historical coverage not complete; no comparison should be published. |
| 5 | Explain 461 vs 469 | Done | Old regex rejected 8 government letters; parser regression covers letter form. Live collector and readback report 461 orders + 8 letters = 469/469, missing 0; public endpoint exported and counts cross-checked. |
| 6 | Corrections contact and public corrections log | Done | Live form submitted a clearly labelled private smoke-test request; received a pending reference. Public log viewed successfully; raw submissions not shown/exported. Human review and log updates remain manual. |
| 7 | Automatic social posting remains off | Done | `GET /api/status` shows `automaticSocialPublishing: false`; no social tokens, posting integration, or social publishing scheduler in exported source. Existing daily refresh only updates public data. |
| 8 | Export full source, schema, sample data to GitHub without secrets | Done | Export contains separate source files, generated Worker, two SQL migrations, lockfile, 581 Gazette + 172 historical refs, 469 current-index G.O./letter rows, seed tenders, tests, maintainer rules and this handover. Git blob hashes compared against local source and fresh-checkout install/build/unit/smoke checks are the release acceptance checks. Final GitHub commit ID and independent clone verification are provided in the handover delivery message. No live DB, private submissions or credentials. |

## 7. Maintainer priorities after handoff

- Diagnose why hosted Gazette fetch returns only one row per edition while rendered source exposes the full list. Implement safe yearly coverage, retain baseline audit and source attribution. No false successful sync.
- Audit all G.O. historical periods and verify dating, department completeness, duplicates and comparable definitions before enabling any government comparisons.
- Improve tender general-query reliability/caching and ensure archive-source field mapping is maintained. Document unknowns and source failures.
- Review operator workflow and the corrections queue securely. Do not export personal information; use a reviewed public log.
- Keep automatic social publishing disabled until the owner sees verified items 1–6. Original daily source refresh remains active.

**Handover boundary:** no deployment or modification of the original Site is part of this GitHub transfer. ChatGPT stops editing after the final handover commit; Claude takes over from that commit.
