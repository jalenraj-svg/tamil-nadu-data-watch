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
Study pending at the time of writing. The TN Gazette Archiver was compared record by record on 30 December (`data/source-research.md`).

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
