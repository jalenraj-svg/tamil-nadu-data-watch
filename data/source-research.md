# Where more records can come from

Checked on 28 December 2026 with a web search, a page reader and a cloud browser outside India. "Not checked" means exactly that.
A page marked *stored copy* was read from the page reader's saved copy of unknown date, because the site itself did not answer from abroad; its raw HTML and links were not seen.

## Main sources

| Source | Holds | Count and years | Format | Terms | Limits | Overlap and use |
|---|---|---|---|---|---|---|
| [Reclaim Chennai tender archive](https://api.reclaim.city/docs/) (in use) | Tenders, bids with status, rank and remark, corrigenda, awards, evaluation papers and their text | 7,70,770 tenders, 13,40,533 bids, 23,030 corrigenda, 41,52,676 documents listed; since 2010 | JSON without a key; [bulk files](https://api.reclaim.city/tenders/v1/bulk) as Parquet, some as CSV | Describes the data as public records reproduced as published; asks to be cited. No formal licence stated for tenders | One privately funded server. Its rules ask users to honour a 5-minute cache and get in touch before heavy use. No tender request limit found | Bidder and evaluation details are now prepared on request (`tenderDetail`), not stored. |
| [Internet Archive, Tamil Nadu Gazette](https://archive.org/advancedsearch.php) | A copy of each Gazette part, with subject and notification numbers | 15,633 items: 7,754 ordinary parts (first seen 7 January 2009, latest 23 December 2026), 7,879 extraordinary; from 1 December 2008 | JSON | Terms of 31 December 2014, read by the project lead in a browser: access is "for scholarship and research purposes only", and users agree not to collect or store personal data. Publishing here is not clearly allowed | robots.txt closes only `/control/` and `/report/` | **Not used.** A collector exists but is switched off. The official issue pages give the same parts, subjects and files. Extraordinary issues mostly overlap: of 9 issues missing on the official list, the archive had one (168 of 2025) |

## Official Gazette: the parts of each ordinary issue

Opened on 28 December 2026: the pages of issues 2 of 2010, 13 of 2016 and 50 of 2026, which our issue records already link to (`gazette_list_details.php`). They answered from abroad, without a login. Each lists the issue's parts (9, 8 and 4) with a PDF and the subjects. Stored until now: one record for a whole issue. The collector `readIssueParts` reads one issue at a time. Reuse terms: the site links to a policy PDF, not read.

## Official lists worth a look from India

None could be opened from abroad, so no collector was built.

| List | Seen in the stored copy | Overlap |
|---|---|---|
| [Tamil Nadu Archives, important orders](https://tamilnaduarchives.tn.gov.in/WEB/EN/RECORDS/IMPGO) | 75 orders with number, department, date and subject, 1892–1987; no file links seen | Probably none: far older than the portal's lists |
| [Town and Country Planning](https://tcp.tn.gov.in/gos) and its [older list](https://tcp.tn.gov.in/governmentorders) | 42 and 16 entries, 1974–2024, with number, date and subject | Some with the Housing department's lists |
| [CMDA](https://cmdachennai.gov.in/GO.html) | 38 orders, 1972–2024, with number, date, department and subject. Its address is not under tn.gov.in, so the link rule in `core.js` would have to allow it | Some with Housing |
| [Urban Habitat Development Board](https://tnuhdb.tn.gov.in/G.O’s) | 17 orders, 2007–2019, some without a date | Some with Housing |
| [Medical Services Recruitment Board, 2025](https://mrb.tn.gov.in/go_2025.html) | 12 orders of 2025 with number, date and subject | Probably high with Health; the department is not a column |
| [TNPSC](https://www.tnpsc.gov.in/Tamil/candidate-gos.html) | Search result only: a short list of orders on recruitment rules | Not checked |

## Not used

| Source | Why |
|---|---|
| [India tenders and awards on Hugging Face](https://huggingface.co/datasets/fireboy21/tenders_aoc) | CC BY 4.0, 49 lakh award listings from central and state portals, 2011–2026, but 13.9 GB, no list of states, unnormalised, may hold duplicates and test entries. Too large for a Worker, and it overlaps the tender archive. Could serve later to cross-check awards |
| [OpenCity](https://data.opencity.in/) | The files found were Chennai Corporation budgets, marked public domain. No state orders or tenders found in one search |
| [data.gov.in for Tamil Nadu](https://tn.data.gov.in/about) | Described as departmental datasets; no list of orders or awards found in one search. Its interface was not tested |
| CivicDataLab, Open Contracting | The Indian entry that the search found covers Himachal Pradesh, not Tamil Nadu |
| Zenodo, Dataverse, Kaggle, GitHub | One search found no dataset of Tamil Nadu orders. Not searched one by one |
| [Horticulture orders](https://tnhorticulture.tn.gov.in/gos) | The search engine knows a list; the site now answers "404" |
| Land Administration, Rural Development | As before: faulty certificate; automated access refused |
| Finance department, tn.gov.in RTI order page | The page reader could not read the sites' robots rules, so the pages were not opened |

Not checked at all: tntenders.gov.in, TNRDC, Highways, Water Resources, TWAD Board and TNIDB sites.

## Notes on the data

- **Dates can disagree.** The Internet Archive dates ordinary issue 48 of 2026 to 12 December; the official list says 2 December. The official date is used.
- **A bid is not an award.** In tender 2024_TWAD_411238_1 the winner quoted ₹129.46 crore and the award is ₹112.80 crore, against an estimate of ₹97.30 crore.
- **Evaluation papers** are often marked "released": the file is no longer offered, but its text can still be read. Papers marked "lost" have neither here.
- **Left out on purpose** from the Gazette parts: name changes and private notices (Part VI, Section 4), appointments of named people (Part I), and parts whose subject says nothing beyond its weekly heading.
