# How comparable sites are built, and what we take from them (31 December 2026)

## Already here (do not rebuild)
Incremental collection from saved positions, duplicate checks before every write, revision history, full-text index of record headings, weekly static tender summaries, reading of PDFs on GitHub runners, a private backup, cached answers. See `HANDOVER.md`.

## Baseline
31,327 records in D1, 50.9 MB. Workers plan 5 USD a month. Search, including deep search, uses no AI. Query counts and page speed were not measured today, so no before/after claim is made.

## Taken on today
- The tender archive's own document search (text of about 21 lakh documents): no copy, no storage here.
- Its published bulk files for comparisons on a runner instead of page-by-page reading.
- Downloads of our records as CSV, built in the visitor's browser.

## Worth doing next, in order
1. Precomputed yearly charts on the coverage page from the figures `/api/coverage` already holds. No new database reads.
2. Text of official order PDFs in search, extracted on runners.
3. District identifiers from the Local Government Directory, so that records from different sources join on one code.
4. Project pages in the manner of TNTrack's rules: a stage appears only with its own official evidence and date.

## Not taken
CKAN, Django and micro-services need servers. OCR of the whole tender archive duplicates what the archive already publishes.

## Reclaim Chennai, TN Gazette Archiver, Tamil Nadu Data
See the second appendix. Ideas that fit: a content hash beside the stable record key, the method and file hash stored for every PDF read, checksummed exports rebuilt only on change. Not adopted: solving portal CAPTCHAs by program. The TN Gazette Archiver was compared record by record on 30 December (`data/source-research.md`).

---
## Appendix: Open Budgets India, CivicDataLab, India Data Portal, TNTrack
D = documented, I = inferred, U = unknown. openbudgetsindia.org was not visited. No code was run.

## Open Budgets India (CBGA with CivicDataLab)
- D: 37 public repos, including per-dashboard data-processing scripts. https://github.com/cbgaindia
- D: catalogue built on CKAN. https://civicdatalab.in/work/publicfinance/obi/
- D: Union Budget explorer is a Django app with migrations, MIT. https://www.github.com/cbgaindia/union-budget-board
- D: district dashboard keeps processing in a `transformers` folder. https://www.github.com/cbgaindia/district-dashboard-data-processing
- D: an "automated data pipeline" published Union Budget 2017-18 data within 24 hours. https://creativecommons.org/2017/03/23/open-budgets-india/
- I: batch ETL per budget release, CSV then dashboard.
- U: change detection, duplicates, revision history, maps, running cost.

## CivicDataLab (Himachal and UP fiscal back ends)
- D: Scrapy spiders collect treasury receipts, expenditure and budgets by date or date range; timestamped CSV files; a `scheduler/tasks` folder; AGPL-3.0. https://github.com/CivicDataLab/hp-fiscal-data-explorer-backend
- D (search listing only): UP back end tagged selenium, data-pipeline; MIT. https://github.com/civicdatalab/up-fiscal-data-backend
- I: re-fetching date windows handles late entries; merging must happen downstream.
- U: deduplication, database, query API, schedule, cost.

## India Data Portal (ISB)
- D: Python and pandas map names to Local Government Directory (LGD) codes by fuzzy match plus state-district-block-village hierarchy, about 95% automatic; manual review for delimitation and odd names; rerun on ingest. https://docs.indiadataportal.com/what-is-lgd
- D: micro-service architecture. https://www.isb.edu/content/dam/sites/isb/research-thought-leadership/research-institute/bipp/idp/IDP%202.0%20Brochure.pdf
- D: chart builder over thousands of indicators; computed fields. https://docs.indiadataportal.com/
- D: dataset pages name a source extraction page and last-updated date (search result). https://ckandev.indiadataportal.com/dataset/lgd-codes/resource/9ac39fa8-29b4-41e4-acdb-c81190a8c56f
- U: scheduler, change detection, duplicates, database, chart/map libraries, revisions, cost. No public code found in one search.

## TNTrack
All D from https://tntrack.org/methodology/
- Statuses: Pending; In progress after an official action; Partly fulfilled when some benefit reaches citizens; Fulfilled needs every part, an official instrument, an official delivery record and five accepted outlets, with archived copies; Contested on disagreement; Broken on contrary action or missed deadline.
- Official records rank first; social and party sources are refused.
- Only the editor changes status; citizen submissions are reviewed.
- Published records are not edited: corrections are new versions, earlier ones stay visible; each change has date, source, note.
- D: English and Tamil pages, districts map page (beta), changelog. https://tntrack.org/sitemap.xml
- I: static pre-generated site with manual curation.
- U: GitHub repo (none linked on the home page), storage, collection tooling, duplicates, district identifiers, cost. `/data/` is closed by robots.txt and was not opened.

## Fit for Worker + D1 + static files + GitHub Actions
| Idea | Fit | How (my proposal) |
|---|---|---|
| TNTrack evidence rules | Good | Status derived only from linked evidence rows; editor approval |
| Append-only revisions | Good | `record_versions` table: record key, hash, date, source; insert only when hash changes |
| Zero duplicate imports | Good (not taken from these projects) | Stable source key plus content hash; `ON CONFLICT DO NOTHING` |
| Incremental date windows (HP) | Good | Actions cron with overlapping window, then hash check; obey robots and terms |
| LGD codes | Good | Small static lookup; exact and alias match; send fuzzy matches to review |
| Precomputed dashboards | Good | Actions writes JSON; charts as static SVG or a small library; avoid per-view D1 scans |
| District maps | Good | Simplified static GeoJSON/SVG keyed by LGD code; check boundary licence |
| Scrapy/Selenium | Actions only | Not inside a Worker; prefer plain fetch |
| CKAN, Django, micro-services | Poor | Need servers and a separate database |

Cost (I): static files and precomputed JSON keep D1 reads low; current Cloudflare and Actions limits were not checked.

## Gaps
Several GitHub pages could not be read because the fetch service was rate limited, so source files were not inspected. Findings rest on repository front pages and docs.

---
## Appendix 2: Reclaim Chennai, TN Gazette Archiver, Tamil Nadu Data

[D] documented, [I] inferred, [U] unknown. READMEs and most pages were stored copies; no code was inspected (GitHub folder pages refused by robots).

Sources: R = https://github.com/reclaimchennai/tenders; A = https://api.reclaim.city/docs/; G = https://github.com/DigitalIndiaArchiver/TNGazette; T = https://www.tamilnadudata.org/about/methodology/

## Reclaim Chennai tenders

| Topic | Finding |
|---|---|
| Collect/update | [D] Portal JSON service; continuous loop, open tenders re-read at least every 6 h, newest-first polling, retries 1-60 min (R). CAPTCHAs solved by a local model for documents (R): **do not adopt** |
| Change detection | [D] Re-reads; bulk tables rewritten only when changed (A). Field diff method [U] |
| Duplicates | [D] Keyed by workItemId or Tender ID; document download dedupes and hashes (R) |
| Extract/OCR/index | [D] PDF text layer, OCR fallback (Tesseract), spreadsheets; SQLite FTS5 (R); method recorded per document (A) |
| Store/query | [D] SQLite as store and queue; read-only JSON API; Parquet/CSV.gz with SHA-256 (R, A); files on Cloudflare R2 (A) |
| Display | [D] Dashboard publication chart, ticker, saved searches, alerts (R). Maps [U] |
| Cost/AI | [D] Self-hosted, no external AI API, MCP endpoint (R). Money cost [U] |

## TN Gazette Archiver

| Topic | Finding |
|---|---|
| Collect/update | [D] Scrapes official lists, Wayback fallback; weekly GitHub Action; needs an India-based machine (G) |
| Change detection | [D] Incremental runs fetch new or unchecked rows (G). Edited-row detection [U] |
| Duplicates | [D] SHA-1 of issue, date, numbers and subject; unique indexes (G) |
| Extract/index | [D] Catalogue holds links and metadata, no PDF text; static search-index.json. An embeddings script exists; its use and model [U] (G). https://digitalindiaarchiver.github.io/TNGazette/data.html mentions Markdown transcripts; tool [U] |
| Store | [D] SQLite source of truth; CSVs in git; Parquet generated (G) |
| Display | [D] GitHub Pages dashboard (G). Maps [U] |
| Cost/AI | [I] Near-zero hosting (Actions and Pages). [D] Builds prompts for users' own AI agents (G) |

## Tamil Nadu Data

| Topic | Finding |
|---|---|
| Collect/update | [D] Official sources only; CMCHIS weekly; other cadences in a catalogue not opened (T) |
| Change detection | [D] Weekly dated copies; computed changes are marked (T) |
| Duplicates | [D] Order numbers shown with department, being unique only within it and series (https://www.tamilnadudata.org/government/government-orders/). Import dedup [U] |
| Extract | [D] Some figures read from page images; totals re-added, mismatches logged with permanent IDs (T). Tool [U] |
| Store/build | [I] WordPress with custom theme (https://www.tamilnadudata.org/about/). Data store [U] |
| Display | [D] Filters; maps only where the source gives a readable location (T). Chart library [U] |
| Cost/AI | [U] |

## Fit for Worker + D1 + static files + Actions

Limits: D1 is 500 MB per database free, 10 GB paid; 2 MB per row; FTS5 supported (https://developers.cloudflare.com/d1/platform/limits/, https://developers.cloudflare.com/d1/sql-api/sql-statements/).

**Fits** (judgement [I]):
1. Stable identity hash per record plus a content hash; write only when it changes. This meets the zero-duplicate goal.
2. Actions for scheduled collection, incremental and failure-safe.
3. PDF text first, OCR only as fallback, in Actions; store the method and file hash so a file is never processed twice.
4. FTS5 in D1, chunked by page. Measure size first; full text of large archives may exceed limits.
5. Versioned static exports with checksums, rebuilt only on change (R2 for large files).
6. Arithmetic checks with a permanent data-issue log.
7. Charts precomputed as static JSON.
8. No AI needed for any of these.

**Does not fit:** continuous polling loops, a multi-gigabyte single SQLite, Tesseract inside a Worker [I]. Sources blocking foreign IPs cannot be reached from hosted runners [I]; do not work around blocks.

**Unverified:** whether Tamil OCR is accurate enough; current D1 usage of the portal.
