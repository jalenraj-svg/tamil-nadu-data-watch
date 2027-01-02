# Nightly automation and the image handover

Conventional code does nearly everything. Two assistants do the little that is left, and never each other's work.

| When (IST) | Who | Does | AI |
|---|---|---|---|
| Every minute | Cloudflare | Works through a queue: orders every 3 hours; new tenders, deadlines and cancellations every 2; awards and Gazette every 6; older years weekly or monthly. Writes straight to the database | none |
| Every hour | Cloudflare | Summaries in both languages from texts already extracted, each figure checked against the document | free hosted model, capped below the free daily allowance |
| Every 6 hours | Cloudflare | Makes the work list at `/api/editorial` | none |
| 00:04 | Cloudflare | Opens new jobs, backs up correction reports, checks its own data | none |
| 01:53, 06:23, 10:11, 20:41 | GitHub | Reads PDFs, including scans, and compares records with them | none |
| 06:53; four times a day; Sundays; Mondays | GitHub | Parliament questions; district notices and audit reports; tender counts and award checks; World Bank contracts | none |
| 03:52 | Claude | Looks at `/api/editorial` first and stops when nothing waits. Longer work on Mondays only | economical model |
| daily | ChatGPT | Missing pictures named in `/api/editorial`, and nothing when none is missing | economical model; images only when asked |

## The work list: `/api/editorial`

The only list of work for a model. Nothing else is sent to one. It is short, and each task is complete in itself: stable ID, content hash, subject, the address of the extracted text, verified facts, and the action.

- `attention`: faults that did not put themselves right within a day. Empty is normal.
- `texts.tasks`: `summarise` (economical model) where the free reader could not prove its summary; `settle_conflict` (stronger model) where the document and the list disagree. Read only the named `/read/...` file. Write the result to `public/notes/YYYY-MM.json` under the record's ID with `"rev"` set to the task's `hash`. The task then leaves the list, and comes back only if the record itself changes.
- `pictures.scenes` and `pictures.records`: what to draw, where to save it, and the alt text. At most ten scenes and five records a day.

Use a stronger model only for legal or financial provisions, figures that disagree, a doubtful identity, or a task that failed its checks. If no economical model is available, leave the task: records stay visible with their source, and collection never waits for it. Never switch to a paid service.

## Once a week (Monday, Claude's run)

Look for other public data sources: official sites first, then open archives. Before any use, read the site's licence or terms and its `robots.txt`. A site that refuses is not read.
Record each result, also the rejected ones, in `data/source-research.md`, so that nobody searches twice. Data from a non-official source is shown as waiting for official verification and never replaces an official value.

## When a workflow cannot publish

`main` takes only commits with passed *test* and *browser* checks, and GitHub does not count checks that a workflow started itself. A nightly result is then kept on a branch `auto/<name>-<run>` and the run is shown as failed. Claude's run opens a pull request from the newest such branch of each name, merges it when the checks are green, and deletes the older ones it replaces.

## Files

- `nightly-report.json` – what happened last night. `status` is `complete`, `incomplete` or `in_progress`.
- `image-requests.json` – what to draw. Act only on entries with `"readiness": "ready"`.
- `../public/images/index.json` – which picture belongs to which topic or record. The website reads this file directly.

Claude writes the first two with `node scripts/handover.mjs input.json`. ChatGPT only adds files under `public/images/`.

## Most records need no picture

Every record already gets a bilingual infographic, drawn from its own fields when someone opens it. Nothing is generated or stored per record.
Its art comes from the record's **topic**, so one good topic illustration improves thousands of records. Order of value:

1. Topic illustrations (13 topics: health, water, agriculture, education, transport, road, housing, energy, environment, welfare, finance, works, public).
2. Better reusable templates or icons, offered as SVG.
3. A custom picture for a few priority announcements (at most five a day).

## Adding pictures (ChatGPT)

1. Read `/api/editorial` on the website (`pictures`). If both lists are empty, stop. The two files named above are kept for older instructions.
2. Create a branch named `images/YYYY-MM-DD` from the latest `main`.
3. Add files only under `public/images/topics/` or `public/images/records/`, and update `public/images/index.json`. Keep every existing entry.
4. Push. The *Images* workflow checks the branch, waits for the *Checks* of the same push and, if both pass, moves `main` to it; Cloudflare then deploys it. This needs a branch that contains the latest `main`. If `main` has moved on, merge it into the branch and push again.
5. If the workflow still says that `main` refused the commit, open a pull request from the branch and leave it. Claude's next run merges it once the checks are green.

Index entries:

```json
{"version":1,
 "topics":{"water":{"path":"/images/topics/water.webp","width":1200,"height":675,"alt_en":"A village water tank and tap","alt_ta":"கிராமக் குடிநீர்த் தொட்டி மற்றும் குழாய்"}},
 "records":{"go-example":{"path":"/images/records/go-example.webp","width":1200,"height":675,"rev":"0123456789ab","alt_en":"…","alt_ta":"…"}}}
```

- `rev` must equal the request's `content_hash`. If the record changes later, the site falls back to the topic illustration until a new picture exists.
- 1200 × 675, WebP, PNG or JPEG (needed for link previews) up to 300 KB. SVG up to 100 KB, with no scripts, links or embedded files.

Pictures must not show: real people or leaders; party colours, flags or symbols; government emblems or seals; made-up documents, numbers or statistics; or finished works that a record only proposes. Do not write figures inside a picture. The infographic prints them from the data.

## Rules for both

Politically neutral. Never invent facts. Estimates, awarded amounts and spending are different things. No credentials or private submissions in this repository. No social posting. Only Claude's branches may change code; only `images/` branches may use the automatic image merge.

## AI use

No model runs per record. Summaries are built from fields by fixed templates. Reviewed wording for a few important records go in `public/notes/YYYY-MM.json` (`titleTa`, `summary`, `summaryTa`, and `facts` with page numbers); the site imports only what changed, and pictures for at most five a day.

## Weekly: new sources (Mondays)

Look for public sources that are not yet in `data/source-research.md`, official first. For each, note the date, address, licence or terms, robots rules, limits, what it adds and the overlap. Build a collector only when the terms allow reuse and the real format has been seen. The queue asks the pages listed in `REACH` (`src/server/inbox.js`) once a month and keeps the start of each answer in `source_cache` as `reach:<name>`: read that instead of asking the site again. Hand records in through the inbox (COLLABORATION.md, 12a).

## Proposed scene pictures

See `SCENES-PROPOSED.md`. Draw only the entries marked `generate`.
